import { ShippingCostCalculator, CarrierPrice } from './shipping-cost-calculator'

export interface CarrierAvailability {
  carrier: string
  available: boolean
  services: string[]
  weightLimits: {
    min: number
    max: number
  }
  restrictions: string[]
  estimatedDays: string
  supportsPOBox: boolean
  // New state-aware properties
  stateSpecific: boolean
  applicableStates: string[]
  generallyAvailable: boolean
}

export interface CarrierAnalysis {
  destination: string
  state?: string
  shippingMethod: 'Standard' | 'Express'
  availableCarriers: CarrierAvailability[]
  totalCarriers: number
  hasExpressOptions: boolean
  hasStandardOptions: boolean
  stateSpecificCarriers: CarrierAvailability[]
  generalCarriers: CarrierAvailability[]
  weightRange: {
    min: number
    max: number
  }
}

export class CarrierAvailabilityEngine {
  private carrierPrices: Map<string, CarrierPrice[]>
  
  constructor(carrierPrices: Map<string, CarrierPrice[]>) {
    this.carrierPrices = carrierPrices
  }

  /**
   * Analyze carrier availability for a destination and shipping method (state-aware)
   */
  analyzeCarrierAvailability(
    destination: string,
    shippingMethod: 'Standard' | 'Express',
    state?: string,
    totalWeight?: number
  ): CarrierAnalysis {
    const availableCarriers: CarrierAvailability[] = []
    
    // Check each carrier dynamically
    for (const [carrierName, prices] of Array.from(this.carrierPrices.entries())) {
      const availability = this.checkCarrierAvailability(
        carrierName,
        destination,
        shippingMethod,
        prices,
        state,
        totalWeight
      )
      
      if (availability) {
        availableCarriers.push(availability)
      }
    }
    
    // Calculate overall analysis
    const analysis: CarrierAnalysis = {
      destination,
      state,
      shippingMethod,
      availableCarriers,
      totalCarriers: availableCarriers.length,
      hasExpressOptions: availableCarriers.some(c => c.carrier === 'DHL'),
      hasStandardOptions: availableCarriers.some(c => c.carrier !== 'DHL'),
      stateSpecificCarriers: availableCarriers.filter(c => c.stateSpecific),
      generalCarriers: availableCarriers.filter(c => !c.stateSpecific),
      weightRange: this.calculateWeightRange(availableCarriers)
    }
    
    return analysis
  }

  /**
   * Check if a specific carrier is available for destination and method (state-aware)
   */
  private checkCarrierAvailability(
    carrierName: string,
    destination: string,
    shippingMethod: 'Standard' | 'Express',
    prices: CarrierPrice[],
    state?: string,
    totalWeight?: number
  ): CarrierAvailability | null {
    // Filter prices for destination
    const destinationPrices = prices.filter(price => price.country === destination)
    
    if (destinationPrices.length === 0) {
      return null // Carrier doesn't serve this destination
    }
    
    // Check shipping method compatibility
    if (shippingMethod === 'Express' && carrierName !== 'DHL') {
      return null // Only DHL for Express
    }
    
    if (shippingMethod === 'Standard' && carrierName === 'DHL') {
      return null // DHL is Express only
    }
    
    // Separate state-specific and general pricing
    const stateSpecificPrices = state 
      ? destinationPrices.filter(p => p.states_province === state)
      : []
    const generalPrices = destinationPrices.filter(p => p.states_province === null)
    
    // Determine availability based on state-aware logic
    const hasStateSpecific = stateSpecificPrices.length > 0
    const hasGeneral = generalPrices.length > 0
    
    if (!hasStateSpecific && !hasGeneral) {
      return null // No pricing available
    }
    
    // Use state-specific pricing if available, otherwise fall back to general
    const relevantPrices = hasStateSpecific ? stateSpecificPrices : generalPrices
    const isStateSpecific = hasStateSpecific && state !== undefined
    
    // Calculate weight limits from relevant pricing
    const minWeight = Math.min(...relevantPrices.map(p => p.min_weight))
    const maxWeight = Math.max(...relevantPrices.map(p => p.max_weight))
    
    // Check if weight is within limits (if provided)
    let weightCompatible = true
    if (totalWeight !== undefined) {
      weightCompatible = totalWeight >= minWeight && totalWeight <= maxWeight
    }
    
    // Get available services dynamically
    const services = this.getCarrierServices(carrierName, relevantPrices)
    
    // Get applicable states for this carrier
    const applicableStates = Array.from(new Set(
      destinationPrices
        .filter(p => p.states_province !== null)
        .map(p => p.states_province)
    )) as string[]
    
    // Get restrictions
    const restrictions = this.getCarrierRestrictions(carrierName, destination, relevantPrices, state)
    
    // Check PO Box support - handle both boolean and string formats
    const supportsPOBox = relevantPrices.some(price => 
      price.po_box === true || price.po_box === 'TRUE' || price.po_box === 'true'
    )
    
    return {
      carrier: carrierName,
      available: weightCompatible,
      services,
      weightLimits: {
        min: minWeight,
        max: maxWeight
      },
      restrictions,
      estimatedDays: this.getEstimatedDeliveryDays(carrierName, destination),
      supportsPOBox,
      stateSpecific: isStateSpecific,
      applicableStates,
      generallyAvailable: hasGeneral
    }
  }

  /**
   * Get available services for a carrier dynamically based on pricing data
   */
  private getCarrierServices(carrierName: string, prices: CarrierPrice[]): string[] {
    // Extract unique shipping methods from pricing data
    const services = Array.from(new Set(prices.map(p => p.shipping_method)))
    
    // Return the actual services found in the data
    return services.length > 0 ? services : ['Standard Service']
  }

  /**
   * Get carrier-specific restrictions (state-aware)
   */
  private getCarrierRestrictions(
    carrierName: string,
    destination: string,
    prices: CarrierPrice[],
    state?: string
  ): string[] {
    const restrictions: string[] = []
    
    // Weight-based restrictions
    const maxWeight = Math.max(...prices.map(p => p.max_weight))
    if (maxWeight < 10) {
      restrictions.push(`Maximum weight: ${maxWeight}kg`)
    }
    
    // State-specific restrictions
    if (state) {
      const stateSpecificMethods = prices
        .filter(p => p.states_province === state)
        .map(p => p.shipping_method)
      
      if (stateSpecificMethods.length > 0) {
        restrictions.push(`State-specific methods: ${stateSpecificMethods.join(', ')}`)
      }
    }
    
    // Dynamic carrier-specific restrictions based on carrier name patterns
    if (carrierName.toLowerCase().includes('dhl')) {
      restrictions.push('Signature required on delivery')
      if (destination === 'CN') {
        restrictions.push('Additional customs documentation required')
      }
    }
    
    if (carrierName.toLowerCase().includes('china') || carrierName.toLowerCase().includes('post')) {
      restrictions.push('Longer delivery times (15-45 days)')
      restrictions.push('Limited tracking availability')
    }
    
    if (carrierName.toLowerCase().includes('yun')) {
      if (['US', 'CA', 'GB'].includes(destination)) {
        restrictions.push('Express clearance available')
      }
    }
    
    return restrictions
  }

  /**
   * Get estimated delivery days for carrier/destination (dynamic)
   */
  private getEstimatedDeliveryDays(carrierName: string, destination: string): string {
    // Dynamic estimation based on carrier name patterns
    const lowerCarrierName = carrierName.toLowerCase()
    
    if (lowerCarrierName.includes('dhl')) {
      const deliveryTimes: Record<string, string> = {
        'US': '2-3 days',
        'GB': '2-3 days',
        'AU': '3-4 days',
        'CA': '3-4 days'
      }
      return deliveryTimes[destination] || '3-5 days'
    }
    
    if (lowerCarrierName.includes('sf')) {
      const deliveryTimes: Record<string, string> = {
        'US': '5-7 days',
        'GB': '7-10 days',
        'AU': '7-10 days'
      }
      return deliveryTimes[destination] || '7-14 days'
    }
    
    if (lowerCarrierName.includes('yun')) {
      const deliveryTimes: Record<string, string> = {
        'US': '7-10 days',
        'GB': '10-14 days',
        'AU': '10-14 days'
      }
      return deliveryTimes[destination] || '10-21 days'
    }
    
    if (lowerCarrierName.includes('china') || lowerCarrierName.includes('post')) {
      return '15-45 days'
    }
    
    // Default estimation
    return '7-14 days'
  }

  /**
   * Calculate overall weight range from available carriers
   */
  private calculateWeightRange(carriers: CarrierAvailability[]): { min: number; max: number } {
    if (carriers.length === 0) {
      return { min: 0, max: 0 }
    }
    
    const minWeights = carriers.map(c => c.weightLimits.min)
    const maxWeights = carriers.map(c => c.weightLimits.max)
    
    return {
      min: Math.min(...minWeights),
      max: Math.max(...maxWeights)
    }
  }

  /**
   * Get optimal carriers for a weight and destination (state-aware)
   */
  getOptimalCarriers(
    destination: string,
    weight: number,
    shippingMethod: 'Standard' | 'Express',
    state?: string
  ): CarrierAvailability[] {
    const analysis = this.analyzeCarrierAvailability(destination, shippingMethod, state, weight)
    
    return analysis.availableCarriers
      .filter(carrier => carrier.available)
      .sort((a, b) => {
        // Prioritize state-specific carriers first
        if (a.stateSpecific && !b.stateSpecific) return -1
        if (!a.stateSpecific && b.stateSpecific) return 1
        
        // Then prioritize by delivery speed for Express
        if (shippingMethod === 'Express') {
          return a.carrier === 'DHL' ? -1 : 1
        }
        
        // For Standard, prioritize by estimated delivery time
        const aDays = parseInt(a.estimatedDays.split('-')[0])
        const bDays = parseInt(b.estimatedDays.split('-')[0])
        return aDays - bDays
      })
  }

  /**
   * Get state-specific insights for a destination
   */
  getStateInsights(destination: string, state?: string): {
    hasStateSpecificPricing: boolean
    affectedCarriers: string[]
    stateSpecificMethods: Array<{ carrier: string; methods: string[] }>
    recommendations: string[]
  } {
    const hasStateSpecificPricing = new Map<string, boolean>()
    const stateSpecificMethods = new Map<string, string[]>()
    
    for (const [carrierName, prices] of Array.from(this.carrierPrices.entries())) {
      const destinationPrices = prices.filter((p: CarrierPrice) => p.country === destination)
      const stateSpecific = destinationPrices.filter((p: CarrierPrice) => p.states_province === state)
      const methods = Array.from(new Set(stateSpecific.map((p: CarrierPrice) => p.shipping_method)))
      
      if (methods.length > 0) {
        hasStateSpecificPricing.set(carrierName, true)
        stateSpecificMethods.set(carrierName, methods)
      } else {
        hasStateSpecificPricing.set(carrierName, false)
      }
    }
    
    const affectedCarriers = Array.from(hasStateSpecificPricing.entries())
      .filter(([_, hasSpecific]: [string, boolean]) => hasSpecific)
      .map(([carrier, _]: [string, boolean]) => carrier)
    
    const recommendations: string[] = []
    if (affectedCarriers.length > 0) {
      recommendations.push(`State-specific pricing available for ${affectedCarriers.join(', ')}`)
    }
    if (state && affectedCarriers.length === 0) {
      recommendations.push(`No state-specific pricing for ${state}, using general ${destination} rates`)
    }
    
    return {
      hasStateSpecificPricing: affectedCarriers.length > 0,
      affectedCarriers,
      stateSpecificMethods: Array.from(stateSpecificMethods.entries()).map(([carrier, methods]: [string, string[]]) => ({
        carrier,
        methods
      })),
      recommendations
    }
  }
}

export default CarrierAvailabilityEngine