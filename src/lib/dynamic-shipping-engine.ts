interface CarrierPricing {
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

interface WeightRange {
  min: number
  max: number
  cost: number
  dealingFee: number
  extraFee: number
  totalCost: number
  // Add state-aware properties
  isStateSpecific?: boolean
  applicableState?: string | null
}

interface CarrierMethod {
  name: string
  methodName: string
  weightRanges: Map<string, WeightRange[]>
  supportedCountries: Set<string>
  // Add state support
  stateSpecificRanges?: Map<string, Map<string, WeightRange[]>> // state -> country -> ranges
}

export interface ShippingResult {
  carrier: string
  method: string
  cost: number
  dealingFee: number
  extraFee: number
  totalCost: number
  weight: number
  country: string
  isEligible: boolean
  estimatedDays?: string
  // Weight bracket information
  minWeight: number
  maxWeight: number
  weightBracket: string // Human-readable format like "0.5kg - 2.0kg"
  // New state-aware properties
  isStateSpecific?: boolean
  applicableState?: string | null
  // Shipment number (added during optimization)
  shipmentNumber?: string
}

export interface PackageShippingOptions {
  packageId: string
  weight: number
  country: string
  state?: string
  allOptions: ShippingResult[]
  cheapestOption: ShippingResult | null
  stateSpecificOptions: ShippingResult[]
  generalOptions: ShippingResult[]
}

// Add state-aware package interface
interface StateAwarePackage {
  id: string
  weight: number
  country: string
  state?: string
  shippingMethod?: 'Standard' | 'Express'
  shippingAddress?: string
  productType?: string
}

interface CarrierAPIResponse {
  success: boolean
  carriers: Array<{
    name: string
    data: CarrierPricing[]
  }>
  loadedAt: string
  count: number
}


/**
 * Performance-optimized dynamic shipping engine with state-aware support
 * Loads all carriers from API and processes packages efficiently
 */
export class DynamicShippingEngine {
  private carrierMethods: CarrierMethod[] = []
  private resultCache: Map<string, ShippingResult[]> = new Map()
  private isInitialized = false
  
  // Add shipping cost calculator
  private shippingCalculator: any = null
  
  // Weight tolerance for floating point precision issues
  private static readonly WEIGHT_TOLERANCE = 0.0001

  /**
   * Initialize the engine - loads all carriers from API and builds indexes
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return

    console.log('🚀 Initializing State-Aware Dynamic Shipping Engine...')
    const startTime = Date.now()

    try {
      // Initialize the state-aware shipping cost calculator
      const { createShippingCostCalculator } = await import('./shipping-cost-calculator')
      this.shippingCalculator = await createShippingCostCalculator({}, true) // Force reload for now

      // Fetch carrier data from API
      const response = await fetch('/api/carriers')
      if (!response.ok) {
        throw new Error(`Failed to fetch carriers: ${response.status} ${response.statusText}`)
      }
      
      const carrierResponse: CarrierAPIResponse = await response.json()
      
      if (!carrierResponse.success) {
        throw new Error(`API returned error: ${carrierResponse}`)
      }

      console.log(`📂 Loaded ${carrierResponse.count} carriers from API:`, carrierResponse.carriers.map(c => c.name))

      // Process and index all carriers with state support
      this.processCarrierData(carrierResponse.carriers)

      this.isInitialized = true
      const loadTime = Date.now() - startTime
      console.log(`✅ Dynamic Shipping Engine initialized in ${loadTime}ms with state-aware support`)
    } catch (error) {
      console.error('❌ Failed to initialize Dynamic Shipping Engine:', error)
      throw error
    }
  }

  /**
   * Process and index carrier data
   */
  private loadCarrierData(carrierName: string, data: CarrierPricing[]): void {
    try {
      // Group by shipping method
      const methodGroups = new Map<string, CarrierPricing[]>()
      
      data.forEach(pricing => {
        if (!methodGroups.has(pricing.shipping_method)) {
          methodGroups.set(pricing.shipping_method, [])
        }
        methodGroups.get(pricing.shipping_method)!.push(pricing)
      })

      // Create carrier methods
      methodGroups.forEach((pricings, methodName) => {
        const carrierMethod: CarrierMethod = {
          name: carrierName,
          methodName,
          weightRanges: new Map(),
          supportedCountries: new Set()
        }

        // Index by country
        const countryGroups = new Map<string, CarrierPricing[]>()
        pricings.forEach(pricing => {
          if (!countryGroups.has(pricing.country)) {
            countryGroups.set(pricing.country, [])
          }
          countryGroups.get(pricing.country)!.push(pricing)
        })

        // Build weight ranges per country
        countryGroups.forEach((countryPricings, country) => {
          const ranges: WeightRange[] = countryPricings
            .map(p => ({
              min: p.min_weight,
              max: p.max_weight,
              cost: p.shipping_cost,
              dealingFee: p.dealing_fee || 0,
              extraFee: p.extra_fee || 0,
              totalCost: p.shipping_cost + (p.dealing_fee || 0) + (p.extra_fee || 0)
            }))
            .sort((a, b) => a.min - b.min) // Sort by weight ascending

          carrierMethod.weightRanges.set(country, ranges)
          carrierMethod.supportedCountries.add(country)
        })

        this.carrierMethods.push(carrierMethod)
        console.log(`📦 ${carrierName} - ${methodName}: ${carrierMethod.supportedCountries.size} countries`)
      })

    } catch (error) {
      console.error(`❌ Failed to process ${carrierName}:`, error)
    }
  }

  /**
   * Process and index carrier data with state support
   */
  private processCarrierData(carriers: Array<{ name: string; data: CarrierPricing[] }>): void {
    carriers.forEach(carrier => {
      this.loadCarrierData(carrier.name, carrier.data)
    })
  }

  /**
   * Calculate shipping for a single package with state-aware pricing
   */
  async calculateShipping(
    packageId: string, 
    weight: number, 
    country: string,
    state?: string,
    shippingMethod: 'Standard' | 'Express' = 'Standard',
    shippingAddress?: string,
    productType?: string
  ): Promise<PackageShippingOptions> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    // Use the new state-aware shipping calculator if available
    if (this.shippingCalculator) {
      return this.calculateShippingStateAware(packageId, weight, country, state, shippingMethod, shippingAddress, productType)
    }

    // Fallback to legacy method for backward compatibility
    return this.calculateShippingLegacy(packageId, weight, country)
  }

  /**
   * State-aware shipping calculation using the new shipping cost calculator
   */
  private async calculateShippingStateAware(
    packageId: string, 
    weight: number, 
    country: string,
    state?: string,
    shippingMethod: 'Standard' | 'Express' = 'Standard',
    shippingAddress?: string,
    productType?: string
  ): Promise<PackageShippingOptions> {
    try {
      // Create a mock package for the shipping calculator
      // If we have a productType, create a mock item with product type information
      const mockItems = productType ? [{
        order: {} as any, // Mock order - not used for carrier rules
        product: { product_type: productType } as any, // Only product_type is needed for carrier rules
        quantity: 1
      }] : []
      
      const mockPackage = {
        id: packageId,
        items: mockItems,
        weight: {
          totalWeight: weight,
          breakdown: {}
        }
      }
      
      console.log(`[DEBUG] Dynamic Shipping Engine - Creating package ${packageId} with ${mockItems.length} mock items, productType: ${productType}`)
      console.log(`[DEBUG] Package details: weight=${weight}kg, country=${country}, state=${state}, shippingMethod=${shippingMethod}`)

      // Calculate shipping using state-aware calculator
      const result = await this.shippingCalculator.calculatePackageShippingCost(
        mockPackage,
        country,
        shippingMethod,
        state,
        shippingAddress
      )

      // Convert shipping quotes to ShippingResult format
      const allOptions: ShippingResult[] = result.quotes.map((quote: any) => ({
        carrier: quote.carrier,
        method: quote.service,
        cost: quote.baseCost,
        dealingFee: quote.dealingFee,
        extraFee: quote.extraFee,
        totalCost: quote.totalCost,
        weight: quote.weight,
        country: result.destination,
        isEligible: quote.isEligible,
        estimatedDays: this.getEstimatedDays(quote.carrier, country),
        minWeight: 0, // Would need to be extracted from price data
        maxWeight: 100, // Would need to be extracted from price data
        weightBracket: `${weight.toFixed(1)}kg`,
        isStateSpecific: quote.isStateSpecific,
        applicableState: quote.applicableState
      }))

      // Find cheapest eligible option
      const eligibleOptions = allOptions.filter(option => option.isEligible)
      const cheapestOption = eligibleOptions.length > 0 
        ? eligibleOptions.reduce((min, option) => 
            option.totalCost < min.totalCost ? option : min
          )
        : null

      // Separate state-specific and general options
      const stateSpecificOptions = allOptions.filter(option => option.isStateSpecific)
      const generalOptions = allOptions.filter(option => !option.isStateSpecific)

      return {
        packageId,
        weight,
        country,
        state,
        allOptions,
        cheapestOption,
        stateSpecificOptions,
        generalOptions
      }

    } catch (error) {
      console.error(`Failed to calculate state-aware shipping for package ${packageId}:`, error)
      
      // Try fallback to legacy calculation method
      console.log(`🔄 [SHIPPING DEBUG] Trying fallback legacy calculation for package ${packageId}`)
      try {
        const fallbackResult = await this.calculateShippingLegacy(packageId, weight, country)
        console.log(`✅ [SHIPPING DEBUG] Fallback successful: ${fallbackResult.allOptions.length} options found`)
        return fallbackResult
      } catch (fallbackError) {
        console.error(`❌ [SHIPPING DEBUG] Fallback also failed for package ${packageId}:`, fallbackError)
        
        // Return error result with detailed debugging info
        return {
          packageId,
          weight,
          country,
          state,
          allOptions: [],
          cheapestOption: null,
          stateSpecificOptions: [],
          generalOptions: []
        }
      }
    }
  }

  /**
   * Legacy shipping calculation for backward compatibility
   */
  private async calculateShippingLegacy(
    packageId: string, 
    weight: number, 
    country: string
  ): Promise<PackageShippingOptions> {
    // Generate cache key
    const cacheKey = `${packageId}-${weight}-${country}`
    if (this.resultCache.has(cacheKey)) {
      const cachedOptions = this.resultCache.get(cacheKey)!
      return {
        packageId,
        weight,
        country,
        allOptions: cachedOptions,
        cheapestOption: cachedOptions.length > 0 ? cachedOptions[0] : null,
        stateSpecificOptions: [],
        generalOptions: cachedOptions
      }
    }

    const results: ShippingResult[] = []

    // Check each carrier method
    for (const carrierMethod of this.carrierMethods) {
      if (!carrierMethod.supportedCountries.has(country)) {
        continue // Skip carriers that don't serve this country
      }

      const countryRanges = carrierMethod.weightRanges.get(country) || []
      
      // Find applicable weight range with floating point tolerance
      const applicableRange = countryRanges.find(range => {
        const minCheck = weight >= (range.min - DynamicShippingEngine.WEIGHT_TOLERANCE)
        const maxCheck = weight <= (range.max + DynamicShippingEngine.WEIGHT_TOLERANCE)
        const matches = minCheck && maxCheck
        
        // Enhanced debug logging for weight bracket matching in legacy method
        if (weight >= 0.6 && weight <= 0.7) {
          console.log(`[DEBUG] Legacy weight bracket check for ${carrierMethod.name}:`)
          console.log(`[DEBUG]   Weight: ${weight}kg`)
          console.log(`[DEBUG]   Range: ${range.min}kg - ${range.max}kg`)
          console.log(`[DEBUG]   Min check: ${weight} >= ${range.min - DynamicShippingEngine.WEIGHT_TOLERANCE} = ${minCheck}`)
          console.log(`[DEBUG]   Max check: ${weight} <= ${range.max + DynamicShippingEngine.WEIGHT_TOLERANCE} = ${maxCheck}`)
          console.log(`[DEBUG]   Matches: ${matches}`)
        }
        
        return matches
      })

      if (applicableRange) {
        results.push({
          carrier: carrierMethod.name,
          method: carrierMethod.methodName,
          cost: applicableRange.cost,
          dealingFee: applicableRange.dealingFee,
          extraFee: applicableRange.extraFee,
          totalCost: applicableRange.totalCost,
          weight,
          country,
          isEligible: true,
          estimatedDays: this.getEstimatedDays(carrierMethod.name, country),
          minWeight: applicableRange.min,
          maxWeight: applicableRange.max,
          weightBracket: `${applicableRange.min}kg - ${applicableRange.max}kg`
        })
      }
    }

    // Sort by total cost
    results.sort((a, b) => a.totalCost - b.totalCost)
    
    // Cache results
    this.resultCache.set(cacheKey, results)

    return {
      packageId,
      weight,
      country,
      allOptions: results,
      cheapestOption: results.length > 0 ? results[0] : null,
      stateSpecificOptions: [],
      generalOptions: results
    }
  }

  /**
   * Batch calculate shipping for multiple packages with state-aware support
   */
  async batchCalculateShipping(packages: StateAwarePackage[]): Promise<PackageShippingOptions[]> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    console.log(`📦 Calculating shipping for ${packages.length} packages (state-aware)`)
    
    const results = await Promise.all(
      packages.map(pkg => 
        this.calculateShipping(
          pkg.id, 
          pkg.weight, 
          pkg.country, 
          pkg.state,
          pkg.shippingMethod,
          pkg.shippingAddress,
          pkg.productType
        )
      )
    )

    console.log(`✅ Completed batch shipping calculations`)
    return results
  }

  /**
   * Find all shipping options for a given weight and country
   */
  private findAllShippingOptions(weight: number, country: string): ShippingResult[] {
    const results: ShippingResult[] = []
    const seenOptions = new Set<string>()

    this.carrierMethods.forEach(method => {
      if (method.supportedCountries.has(country)) {
        const ranges = method.weightRanges.get(country)
        if (ranges) {
          const matchingRange = ranges.find(range => {
            const minCheck = weight >= (range.min - DynamicShippingEngine.WEIGHT_TOLERANCE)
            const maxCheck = weight <= (range.max + DynamicShippingEngine.WEIGHT_TOLERANCE)
            const matches = minCheck && maxCheck
            
            // Enhanced debug logging for weight bracket matching
            if (weight >= 0.6 && weight <= 0.7) {
              console.log(`[DEBUG] Weight bracket check for ${method.name}:`)
              console.log(`[DEBUG]   Weight: ${weight}kg`)
              console.log(`[DEBUG]   Range: ${range.min}kg - ${range.max}kg`)
              console.log(`[DEBUG]   Min check: ${weight} >= ${range.min - DynamicShippingEngine.WEIGHT_TOLERANCE} = ${minCheck}`)
              console.log(`[DEBUG]   Max check: ${weight} <= ${range.max + DynamicShippingEngine.WEIGHT_TOLERANCE} = ${maxCheck}`)
              console.log(`[DEBUG]   Matches: ${matches}`)
            }
            
            return matches
          })
          
          if (matchingRange) {
            // Create unique key to prevent duplicates
            const optionKey = `${method.name}-${method.methodName}-${matchingRange.totalCost}-${matchingRange.min}-${matchingRange.max}`
            
            if (!seenOptions.has(optionKey)) {
              seenOptions.add(optionKey)
              results.push({
                carrier: method.name,
                method: method.methodName,
                cost: matchingRange.cost,
                dealingFee: matchingRange.dealingFee,
                extraFee: matchingRange.extraFee,
                totalCost: matchingRange.totalCost,
                weight,
                country,
                isEligible: true,
                minWeight: matchingRange.min,
                maxWeight: matchingRange.max,
                weightBracket: `${matchingRange.min}kg - ${matchingRange.max}kg`
              })
            }
          }
        }
      }
    })

    return results.sort((a, b) => a.totalCost - b.totalCost) // Sort by cost ascending
  }

  /**
   * Get estimated days for a carrier and country
   */
  private getEstimatedDays(carrierName: string, country: string): string | undefined {
    // This is a placeholder. In a real application, you'd fetch this from a database or API.
    // For now, we'll return a generic value.
    // Example:
    // const response = await fetch(`/api/estimated-days?carrier=${carrierName}&country=${country}`)
    // const data = await response.json()
    // return data.estimatedDays
    return '3-5 business days' // Placeholder
  }

  /**
   * Check if address is a P.O. Box
   */
  private isPOBoxAddress(address: string): boolean {
    if (!address) return false
    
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
   * Get statistics about loaded carriers
   */
  getStats(): {
    carriersLoaded: number
    totalMethods: number
    supportedCountries: number
    cacheSize: number
  } {
    const allCountries = new Set<string>()
    this.carrierMethods.forEach(method => {
      method.supportedCountries.forEach(country => allCountries.add(country))
    })

    const carrierNames = new Set(this.carrierMethods.map(m => m.name))

    return {
      carriersLoaded: carrierNames.size,
      totalMethods: this.carrierMethods.length,
      supportedCountries: allCountries.size,
      cacheSize: this.resultCache.size
    }
  }

  /**
   * Clear cache (useful for memory management)
   */
  clearCache(): void {
    this.resultCache.clear()
  }
}

// Export singleton instance
export const dynamicShippingEngine = new DynamicShippingEngine()

// Types are already exported above as interfaces 