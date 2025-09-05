import { PackageConfiguration, Package } from './package-configuration-generator'
import { CarrierRulesEngine, createCarrierRulesEngine, RuleExecutionContext, RuleExecutionResult } from './carrier-rules-engine'
import { isCarrierEnabled } from './utils/carrier-preferences'
import { UserSettings } from './validations/schemas'

/**
 * Custom error class for shipping calculation errors
 */
export class ShippingCalculationError extends Error {
  constructor(
    message: string,
    public code: string,
    public carrier?: string,
    public weight?: number,
    public destination?: string,
    public state?: string
  ) {
    super(message)
    this.name = 'ShippingCalculationError'
  }
}

export interface CarrierPrice {
  country: string
  states_province: string | null
  shipping_method: string
  min_weight: number
  max_weight: number
  shipping_cost: number
  dealing_fee: number | null
  extra_fee: number | null
  po_box: string | null
  district: string | null
  postal_code: string | null
  note_json: string | null
}

interface ShippingQuote {
  carrier: string
  service: string
  baseCost: number
  dealingFee: number
  extraFee: number
  surcharge: number
  totalCost: number
  weight: number
  canShip: boolean
  errors: string[]
  isEligible: boolean
  // New state-aware properties
  isStateSpecific: boolean
  applicableState?: string | null
  methodAvailability: 'state-specific' | 'general' | 'unavailable'
}

export interface ShippingCalculationResult {
  packageId: string
  weight: number
  destination: string
  state?: string
  quotes: ShippingQuote[]
  cheapestQuote: ShippingQuote | null
  expressQuote: ShippingQuote | null
  standardQuotes: ShippingQuote[]
  stateSpecificQuotes: ShippingQuote[]
  generalQuotes: ShippingQuote[]
  // Carrier rules integration
  ruleResults?: RuleExecutionResult
  appliedRules: string[]
  blockedCarriers: string[]
  warnings: string[]
}

interface ShippingCalculatorOptions {
  dhlSurchargePercentage: number
  enablePOBoxCheck: boolean
  enableWeightValidation: boolean
  enableCountryValidation: boolean
  carrierPreferences?: UserSettings['carrier_preferences']
}

export class ShippingCostCalculator {
  private carrierPrices: Map<string, CarrierPrice[]>
  private options: ShippingCalculatorOptions
  private rulesEngine?: CarrierRulesEngine
  private dhlBracketPricingCache?: { enabled: boolean; timestamp: number }

  constructor(carrierPrices: Map<string, CarrierPrice[]>, options: ShippingCalculatorOptions = {
    dhlSurchargePercentage: 0,
    enablePOBoxCheck: true,
    enableWeightValidation: true,
    enableCountryValidation: true,
    carrierPreferences: undefined
  }) {
    this.carrierPrices = carrierPrices
    this.options = options
  }

  /**
   * Set the carrier rules engine for this calculator
   */
  setRulesEngine(rulesEngine: CarrierRulesEngine) {
    this.rulesEngine = rulesEngine
  }

  /**
   * Initialize the carrier rules engine from storage
   */
  async initializeRulesEngine(options: { debug?: boolean } = {}) {
    console.log('[DEBUG] Initializing rules engine for shipping calculator...')
    this.rulesEngine = await createCarrierRulesEngine({ debug: true, ...options })
  }

  /**
   * Calculate shipping costs for a package configuration
   */
  async calculateShippingCosts(
    configuration: PackageConfiguration,
    destination: string,
    shippingMethod: 'Standard' | 'Express',
    state?: string,
    shippingAddress?: string
  ): Promise<ShippingCalculationResult[]> {
    const results: ShippingCalculationResult[] = []

    for (const packageData of configuration.packages) {
      const result = await this.calculatePackageShippingCost(
        packageData,
        destination,
        shippingMethod,
        state,
        shippingAddress
      )
      results.push(result)
    }

    return results
  }

  /**
   * Calculate shipping cost for a single package with state-aware pricing
   */
  async calculatePackageShippingCost(
    packageData: Package,
    destination: string,
    shippingMethod: 'Standard' | 'Express',
    state?: string,
    shippingAddress?: string
  ): Promise<ShippingCalculationResult> {
    const weight = packageData.weight.totalWeight
    const quotes: ShippingQuote[] = []

    // Handle Express shipping - DHL only
    if (shippingMethod === 'Express') {
      // Check if DHL is enabled before calculating
      if (isCarrierEnabled('DHL', this.options.carrierPreferences)) {
        const dhlQuotes = await this.calculateCarrierCosts('DHL', weight, destination, state, shippingAddress)
        quotes.push(...dhlQuotes)
      }
    } else {
      // Handle Standard shipping - compare enabled carriers only
      const allStandardCarriers = Array.from(this.carrierPrices.keys()).filter(name => name !== 'DHL')
      const enabledStandardCarriers = allStandardCarriers.filter(carrierName => 
        isCarrierEnabled(carrierName, this.options.carrierPreferences)
      )
      
      for (const carrierName of enabledStandardCarriers) {
        const carrierQuotes = await this.calculateCarrierCosts(carrierName, weight, destination, state, shippingAddress)
        quotes.push(...carrierQuotes)
      }
      
      // IMPORTANT: Also include DHL for standard shipping if no other carriers can handle the weight
      // This ensures heavy packages always have at least one shipping option
      if (quotes.filter(q => q.isEligible && q.canShip).length === 0) {
        console.log(`[DEBUG] No standard carriers can handle ${weight}kg for ${destination}, trying DHL as fallback`)
        if (isCarrierEnabled('DHL', this.options.carrierPreferences)) {
          const dhlQuotes = await this.calculateCarrierCosts('DHL', weight, destination, state, shippingAddress)
          quotes.push(...dhlQuotes)
        }
      }
    }

    // Filter eligible quotes
    const eligibleQuotes = quotes.filter(quote => quote.isEligible && quote.canShip)
    
    // Find cheapest quote
    let cheapestQuote = eligibleQuotes.length > 0 
      ? eligibleQuotes.reduce((min, quote) => 
          quote.totalCost < min.totalCost ? quote : min
        )
      : null

    // Find express quote (DHL)
    const expressQuote = quotes.find(quote => quote.carrier === 'DHL') || null

    // Filter quotes by type
    const standardQuotes = quotes.filter(quote => quote.carrier !== 'DHL')
    const stateSpecificQuotes = quotes.filter(quote => quote.isStateSpecific)
    const generalQuotes = quotes.filter(quote => !quote.isStateSpecific)

    // Apply carrier rules if rules engine is available
    let ruleResults: RuleExecutionResult | undefined
    let finalQuotes = quotes
    
    if (this.rulesEngine) {
      // Extract product type from the first item in the package
      // Most packages contain items of the same product type
      const primaryProductType = packageData.items.length > 0 
        ? packageData.items[0].product?.product_type 
        : undefined

      const context: RuleExecutionContext = {
        destination,
        state,
        weight,
        shippingMethod: shippingMethod,
        packages: [packageData],
        productType: primaryProductType
      }
      
      console.log(`[DEBUG] Applying carrier rules - ProductType: ${primaryProductType}, Destination: ${destination}, State: ${state}`)
      
      ruleResults = await this.rulesEngine.processShippingOptions(quotes, context)
      finalQuotes = ruleResults.filteredOptions
      
      console.log(`[DEBUG] Rules applied - Before: ${quotes.length} options, After: ${finalQuotes.length} options, Blocked: ${ruleResults.blockedCarriers.length}`)
      
      // Update cheapest quote after rule filtering
      const cheapestFiltered = finalQuotes
        .filter(quote => quote.canShip)
        .sort((a, b) => a.totalCost - b.totalCost)[0] || null
      
      if (cheapestFiltered) cheapestQuote = cheapestFiltered
    }

    return {
      packageId: packageData.id,
      weight,
      destination,
      state,
      quotes: finalQuotes,
      cheapestQuote,
      expressQuote,
      standardQuotes: finalQuotes.filter(quote => quote.carrier !== 'DHL'),
      stateSpecificQuotes: finalQuotes.filter(quote => quote.isStateSpecific),
      generalQuotes: finalQuotes.filter(quote => !quote.isStateSpecific),
      // Carrier rules integration
      ruleResults,
      appliedRules: ruleResults?.appliedRules || [],
      blockedCarriers: ruleResults?.blockedCarriers.map(b => `${b.carrier}-${b.method}`) || [],
      warnings: ruleResults?.warnings || []
    }
  }

  /**
   * Calculate costs for all shipping methods of a specific carrier (state-aware)
   */
  private async calculateCarrierCosts(
    carrierName: string,
    weight: number,
    destination: string,
    state?: string,
    shippingAddress?: string
  ): Promise<ShippingQuote[]> {
    const carrierPrices = this.carrierPrices.get(carrierName) || []
    const quotes: ShippingQuote[] = []

    // Get unique shipping methods for this carrier
    const uniqueMethods = Array.from(new Set(carrierPrices.map(p => p.shipping_method)))

    for (const method of uniqueMethods) {
      const methodPrices = carrierPrices.filter(p => p.shipping_method === method)
      const quote = await this.calculateMethodCost(
        carrierName,
        method,
        methodPrices,
        weight,
        destination,
        state,
        shippingAddress
      )
      
      if (quote) {
        quotes.push(quote)
      }
    }

    return quotes
  }

  /**
   * Calculate cost for a specific shipping method with state-aware matching
   */
  private async calculateMethodCost(
    carrierName: string,
    method: string,
    methodPrices: CarrierPrice[],
    weight: number,
    destination: string,
    state?: string,
    shippingAddress?: string
  ): Promise<ShippingQuote | null> {
    const errors: string[] = []
    let priceEntry: CarrierPrice | undefined
    let isStateSpecific = false
    let methodAvailability: 'state-specific' | 'general' | 'unavailable' = 'unavailable'

    // Priority 1: Try state-specific pricing first (if state is provided)
    if (state) {
      priceEntry = methodPrices.find(price => 
        price.country === destination &&
        price.states_province === state &&
        weight >= price.min_weight &&
        weight <= price.max_weight
      )

      if (priceEntry) {
        isStateSpecific = true
        methodAvailability = 'state-specific'
      }
    }

    // Priority 2: Fallback to general pricing (states_province = null)
    if (!priceEntry) {
      priceEntry = methodPrices.find(price => 
        price.country === destination &&
        price.states_province === null &&
        weight >= price.min_weight &&
        weight <= price.max_weight
      )

      if (priceEntry) {
        methodAvailability = 'general'
      }
    }

    // No pricing found for this method
    if (!priceEntry) {
      const availableStates = Array.from(new Set(
        methodPrices
          .filter(p => p.country === destination && p.states_province !== null)
          .map(p => p.states_province)
      )).slice(0, 5)

      const weightRanges = methodPrices
        .filter(p => p.country === destination)
        .map(p => `${p.min_weight}kg-${p.max_weight}kg`)
        .slice(0, 3)

      let errorMessage = `${carrierName} ${method} not available for ${destination}`
      
      if (state && availableStates.length > 0) {
        errorMessage += ` (state: ${state}). Available states: ${availableStates.join(', ')}`
      } else if (weightRanges.length > 0) {
        errorMessage += `. Weight ${weight}kg outside limits. Available ranges: ${weightRanges.join(', ')}`
      }

      // Enhanced debug logging for weight/bracket matching issues
      if (weightRanges.length > 0) {
        console.log(`[DEBUG] ${carrierName} ${method}: Weight ${weight}kg outside available ranges for ${destination}`)
        console.log(`[DEBUG] Available weight ranges: ${weightRanges.join(', ')}`)
        
        // Special logging for the problematic weight range around 0.67kg
        if (weight >= 0.6 && weight <= 0.7) {
          console.log(`[DEBUG] *** CRITICAL: Order weight ${weight}kg should match 0.45kg-0.7kg bracket ***`)
          const matchingEntries = methodPrices.filter(p => 
            p.country === destination && 
            p.min_weight <= 0.67 && 
            p.max_weight >= 0.67
          )
          console.log(`[DEBUG] Found ${matchingEntries.length} entries that should match 0.67kg:`)
          matchingEntries.forEach((entry, idx) => {
            console.log(`[DEBUG]   ${idx + 1}. Range: ${entry.min_weight}kg-${entry.max_weight}kg, State: ${entry.states_province || 'General'}, PO Box: ${entry.po_box}`)
          })
        }
      }

      errors.push(errorMessage)
      return null
    }

    // Calculate costs dynamically based on available fee fields
    let baseCost: number
    
    // Check if DHL bracket pricing applies
    if (carrierName === 'DHL' && await this.isDHLBracketPricingEnabled()) {
      // DHL Bracket Pricing: Use bracket cost as flat rate (no weight multiplication)
      baseCost = priceEntry.shipping_cost
      console.log(`DHL Bracket Pricing: ${weight}kg → $${baseCost.toFixed(2)} flat rate`)
    } else {
      // Standard per-kg pricing for other carriers
      baseCost = priceEntry.shipping_cost * weight
    }
    const dealingFee = priceEntry.dealing_fee || 0
    const extraFee = priceEntry.extra_fee || 0
    
    // Apply carrier-specific surcharges
    let surchargeAmount = 0
    if (carrierName === 'DHL') {
      const dynamicSurchargePercent = await this.getDHLSurchargePercentage()
      surchargeAmount = baseCost * (dynamicSurchargePercent / 100)
      console.log(`DHL Surcharge: $${baseCost.toFixed(2)} * ${dynamicSurchargePercent}% = $${surchargeAmount.toFixed(2)}`)
    }

    const totalCost = baseCost + dealingFee + extraFee + surchargeAmount
    
    // Log complete DHL bracket pricing calculation
    if (carrierName === 'DHL' && await this.isDHLBracketPricingEnabled()) {
      console.log(`DHL Bracket Total: $${baseCost.toFixed(2)} (bracket) + $${surchargeAmount.toFixed(2)} (${(surchargeAmount/baseCost*100).toFixed(1)}% surcharge) + $${(dealingFee + extraFee).toFixed(2)} (fees) = $${totalCost.toFixed(2)}`)
    }

    // Check PO Box compatibility with enhanced debugging
    let canShip = true
    if (this.options.enablePOBoxCheck && shippingAddress) {
      const isPOBox = this.isPOBoxAddress(shippingAddress)
      
      // Enhanced PO Box debugging
      if (shippingAddress.includes('P.O.BOX') || shippingAddress.includes('PO BOX')) {
        console.log(`[DEBUG] PO Box address detected: "${shippingAddress}"`)
        console.log(`[DEBUG] isPOBox result: ${isPOBox}`)
        console.log(`[DEBUG] ${carrierName} ${method} PO Box support: ${priceEntry.po_box}`)
      }
      
              if (isPOBox) {
          // Handle both boolean and string formats for po_box field with type safety
          const poBoxValue = priceEntry.po_box as boolean | string | null
          const supportsPOBox = poBoxValue === true ||
                                poBoxValue === 'TRUE' ||
                                poBoxValue === 'true' ||
                                poBoxValue === 'True' ||
                                poBoxValue === '1'
        
        console.log(`[DEBUG] ${carrierName} ${method}: PO Box address, supports PO Box: ${supportsPOBox}`)
        
        if (!supportsPOBox) {
          canShip = false
          errors.push(`${carrierName} ${method} does not deliver to PO Box addresses`)
          console.log(`[DEBUG] *** BLOCKED: ${carrierName} ${method} blocked due to PO Box restriction ***`)
        }
      }
    }

    // Success logging for shipping calculation
    if (!canShip) {
      console.log(`[DEBUG] ${carrierName} ${method} weight valid but restricted for ${destination}: ${weight}kg`)
    }

    return {
      carrier: carrierName,
      service: method,
      baseCost,
      dealingFee,
      extraFee,
      surcharge: surchargeAmount,
      totalCost,
      weight,
      canShip,
      errors,
      isEligible: canShip,
      isStateSpecific,
      applicableState: isStateSpecific ? state : null,
      methodAvailability
    }
  }

  /**
   * Check if address is a PO Box
   */
  private isPOBoxAddress(address: string): boolean {
    const poBoxPatterns = [
      /p\.?o\.?\s*box/i,
      /post\s*office\s*box/i,
      /postal\s*box/i,
      /po\s*box/i,
      /p\s*o\s*box/i
    ]

    return poBoxPatterns.some(pattern => pattern.test(address))
  }

  /**
   * Get available carriers for a destination (respects carrier preferences)
   */
  getAvailableCarriers(destination: string): string[] {
    const availableCarriers: string[] = []

    for (const carrierName of Array.from(this.carrierPrices.keys())) {
      // Skip disabled carriers
      if (!isCarrierEnabled(carrierName, this.options.carrierPreferences)) {
        continue
      }

      const prices = this.carrierPrices.get(carrierName)!
      const hasDestination = prices.some((price: CarrierPrice) => price.country === destination)
      if (hasDestination) {
        availableCarriers.push(carrierName)
      }
    }

    return availableCarriers
  }

  /**
   * Get weight limits for a carrier and destination
   */
  getWeightLimits(carrierName: string, destination: string): { min: number; max: number } | null {
    const prices = this.carrierPrices.get(carrierName) || []
    const destinationPrices = prices.filter(price => price.country === destination)

    if (destinationPrices.length === 0) {
      return null
    }

    const minWeight = Math.min(...destinationPrices.map(p => p.min_weight))
    const maxWeight = Math.max(...destinationPrices.map(p => p.max_weight))

    return { min: minWeight, max: maxWeight }
  }

  /**
   * Validate shipping requirements
   */
  validateShippingRequirements(
    weight: number,
    destination: string,
    shippingMethod: 'Standard' | 'Express',
    shippingAddress?: string
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = []

    // Check if destination is supported
    const availableCarriers = this.getAvailableCarriers(destination)
    if (availableCarriers.length === 0) {
      errors.push(`No carriers available for destination: ${destination}`)
    }

    // Check Express shipping requirements
    if (shippingMethod === 'Express') {
      const dhlLimits = this.getWeightLimits('DHL', destination)
      if (!dhlLimits) {
        errors.push(`DHL Express not available for ${destination}`)
      } else if (weight < dhlLimits.min || weight >= dhlLimits.max) {
        errors.push(`Weight ${weight}kg outside DHL limits (${dhlLimits.min}-${dhlLimits.max}kg)`)
      }
    }

    // Check Standard shipping requirements
    if (shippingMethod === 'Standard') {
      const standardCarriers = availableCarriers.filter(carrier => carrier !== 'DHL')
      if (standardCarriers.length === 0) {
        errors.push(`No standard shipping carriers available for ${destination}`)
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  }

  /**
   * Calculate total configuration cost
   */
  calculateTotalConfigurationCost(results: ShippingCalculationResult[]): number {
    return results.reduce((total, result) => {
      return total + (result.cheapestQuote?.totalCost || 0)
    }, 0)
  }

  /**
   * Compare configurations by total cost
   */
  compareConfigurations(
    configA: ShippingCalculationResult[],
    configB: ShippingCalculationResult[]
  ): { cheaper: 'A' | 'B' | 'equal'; savings: number; percentage: number } {
    const costA = this.calculateTotalConfigurationCost(configA)
    const costB = this.calculateTotalConfigurationCost(configB)
    
    if (costA < costB) {
      return {
        cheaper: 'A',
        savings: costB - costA,
        percentage: ((costB - costA) / costB) * 100
      }
    } else if (costB < costA) {
      return {
        cheaper: 'B',
        savings: costA - costB,
        percentage: ((costA - costB) / costA) * 100
      }
    } else {
      return {
        cheaper: 'equal',
        savings: 0,
        percentage: 0
      }
    }
  }

  /**
   * Get shipping cost breakdown
   */
  getShippingBreakdown(quote: ShippingQuote): string {
    const lines = [
      `${quote.carrier} ${quote.service}:`,
      `  Base Cost: $${quote.baseCost.toFixed(2)}`,
      `  Dealing Fee: $${quote.dealingFee.toFixed(2)}`,
      `  Extra Fee: $${quote.extraFee.toFixed(2)}`,
      `  Surcharge: $${quote.surcharge.toFixed(2)}`,
      `  Total: $${quote.totalCost.toFixed(2)}`
    ]

    if (quote.errors.length > 0) {
      lines.push(`  Errors: ${quote.errors.join(', ')}`)
    }

    return lines.join('\n')
  }

  /**
   * Update DHL surcharge percentage
   */
  updateDHLSurcharge(percentage: number): void {
    this.options.dhlSurchargePercentage = percentage
  }

  /**
   * Update carrier preferences
   */
  updateCarrierPreferences(carrierPreferences: UserSettings['carrier_preferences']): void {
    this.options.carrierPreferences = carrierPreferences
  }

  /**
   * Check if DHL bracket pricing is enabled from configurable rules (with caching)
   */
  private async isDHLBracketPricingEnabled(): Promise<boolean> {
    const now = Date.now()
    const cacheExpiry = 5 * 60 * 1000 // 5 minutes
    
    // Return cached value if still valid
    if (this.dhlBracketPricingCache && (now - this.dhlBracketPricingCache.timestamp) < cacheExpiry) {
      return this.dhlBracketPricingCache.enabled
    }
    
    try {
      const response = await fetch('/api/configurable-rules')
      if (response.ok) {
        const rules = await response.json()
        const dhlBracketRule = rules.find((rule: any) => rule.id === 'dhl_bracket_pricing')
        const enabled = dhlBracketRule?.active && dhlBracketRule?.value === 1
        
        // Cache the result
        this.dhlBracketPricingCache = { enabled, timestamp: now }
        return enabled
      }
    } catch (error) {
      console.warn('Failed to load DHL bracket pricing rule:', error)
    }
    
    // Cache false result as well
    this.dhlBracketPricingCache = { enabled: false, timestamp: now }
    return false
  }

  /**
   * Get DHL surcharge percentage dynamically from configurable rules
   */
  private async getDHLSurchargePercentage(): Promise<number> {
    try {
      const response = await fetch('/api/configurable-rules')
      if (response.ok) {
        const rules = await response.json()
        const dhlSurchargeRule = rules.find((rule: any) => rule.id === 'dhl_fuel_surcharge')
        if (dhlSurchargeRule?.active) {
          return dhlSurchargeRule.value || 0
        }
      }
    } catch (error) {
      console.warn('Failed to load DHL surcharge rule:', error)
    }
    
    // Fallback to static option if API fails
    return this.options.dhlSurchargePercentage || 0
  }

  /**
   * Get supported countries for all carriers
   */
  getSupportedCountries(): string[] {
    const countries = new Set<string>()
    
    for (const carrierName of Array.from(this.carrierPrices.keys())) {
      const prices = this.carrierPrices.get(carrierName)!
      prices.forEach((price: CarrierPrice) => {
        countries.add(price.country)
      })
    }

    return Array.from(countries).sort()
  }

  /**
   * Get carrier statistics
   */
  getCarrierStats(): Record<string, { countries: number; weightRanges: number; services: number }> {
    const stats: Record<string, { countries: number; weightRanges: number; services: number }> = {}

    for (const carrierName of Array.from(this.carrierPrices.keys())) {
      const prices = this.carrierPrices.get(carrierName)!
      const countries = new Set(prices.map((p: CarrierPrice) => p.country))
      const services = new Set(prices.map((p: CarrierPrice) => p.shipping_method))
      
      stats[carrierName] = {
        countries: countries.size,
        weightRanges: prices.length,
        services: services.size
      }
    }

    return stats
  }
}

// Load carrier data and create calculator instance
let cachedCalculator: ShippingCostCalculator | null = null

/**
 * Clear the cached shipping calculator instance
 * Call this when carrier rules change to ensure fresh rules are loaded
 */
export function clearShippingCalculatorCache(): void {
  cachedCalculator = null
  console.log('Shipping calculator cache cleared')
}

export async function createShippingCostCalculator(
  options?: Partial<ShippingCalculatorOptions>,
  forceReload: boolean = false
): Promise<ShippingCostCalculator> {
  if (cachedCalculator && !forceReload) {
    // Update carrier preferences if provided in options
    if (options?.carrierPreferences) {
      cachedCalculator.updateCarrierPreferences(options.carrierPreferences)
    }
    return cachedCalculator
  }

  try {
    const carrierPrices = new Map<string, CarrierPrice[]>()
    const carriers = ['DHL', 'YUN', 'SF Express', 'China Post', '4PX']

    // Load all carrier price data
    try {
      const response = await fetch(`/api/data/carriers`)
      if (!response.ok) {
        throw new Error(`Failed to fetch carrier data: ${response.status}`)
      }
      
      const data = await response.json()
      
      // The API returns an object with separate arrays for each carrier
      const carrierDataMapping = {
        'DHL': data.dhlPrices || [],
        'YUN': data.yunPrices || [],
        'SF Express': data.sfExpressPrices || [],
        'China Post': data.chinaPostPrices || [],
        '4PX': data['4pxPrices'] || []
      }
      
      // Set carrier data with proper error handling
      for (const carrierName of carriers) {
        const carrierData = carrierDataMapping[carrierName as keyof typeof carrierDataMapping] || []
        carrierPrices.set(carrierName, carrierData)
        
        if (carrierData.length === 0) {
          console.warn(`No pricing data available for ${carrierName}`)
        }
      }
    } catch (error) {
      console.error('Failed to load carrier pricing data:', error)
      // Initialize with empty arrays to prevent crashes
      for (const carrierName of carriers) {
        carrierPrices.set(carrierName, [])
      }
      throw new ShippingCalculationError(
        'Failed to load carrier pricing data',
        'CARRIER_DATA_LOAD_FAILED',
        undefined,
        undefined,
        undefined
      )
    }

    // Load carrier preferences from settings if not provided in options
    let carrierPreferences = options?.carrierPreferences
    if (!carrierPreferences) {
      try {
        // Try to load from localStorage (fallback for settings store)
        const storedSettings = localStorage.getItem('settings-store')
        if (storedSettings) {
          const parsedSettings = JSON.parse(storedSettings)
          carrierPreferences = parsedSettings.state?.carrier_preferences
        }
      } catch (error) {
        console.warn('Failed to load carrier preferences from storage:', error)
      }
    }

    const defaultOptions: ShippingCalculatorOptions = {
      dhlSurchargePercentage: 0,
      enablePOBoxCheck: true,
      enableWeightValidation: true,
      enableCountryValidation: true,
      carrierPreferences,
      ...options
    }

    cachedCalculator = new ShippingCostCalculator(carrierPrices, defaultOptions)
    
    // Initialize the carrier rules engine
    try {
      await cachedCalculator.initializeRulesEngine({ debug: true })
      console.log('[DEBUG] Carrier rules engine initialized successfully')
    } catch (error) {
      console.warn('[DEBUG] Failed to initialize carrier rules engine:', error)
      // Continue without rules engine - calculator will still work for basic calculations
    }
    
    return cachedCalculator
  } catch (error) {
    console.error('Failed to create shipping cost calculator:', error)
    throw new Error('Failed to initialize shipping cost calculator')
  }
}

export type { 
  ShippingQuote, 
  ShippingCalculatorOptions
} 