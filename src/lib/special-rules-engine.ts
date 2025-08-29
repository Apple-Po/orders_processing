import { OrderRow } from '@/components/features/orders/CsvUploader'
import { ShippingQuote } from './shipping-cost-calculator'

// Constants from documentation
const DERRICK_CONTACT_NUMBER = '18305944019'
const MAX_ADDRESS_LENGTH = 30
const MIN_ADDRESS_LENGTH = 5

interface SpecialRule {
  id: string
  name: string
  description: string
  active: boolean
  type: 'address_formatting' | 'contact_handling' | 'pricing' | 'carrier_priority' | 'country_override' | 'validation' | 'shipping_validation'
  priority: number
}

interface RuleExecutionResult {
  applied: boolean
  changes: string[]
  warnings: string[]
  errors: string[]
}

interface ProcessedOrderData {
  originalOrder: OrderRow
  processedOrder: OrderRow
  appliedRules: string[]
  warnings: string[]
  errors: string[]
  transformations: Record<string, any>
}

interface CountryValueOverride {
  country: string
  productType: string
  overrideValue: number
  requiresValueOverride: boolean
}

export class SpecialRulesEngine {
  private rules: Map<string, SpecialRule>
  private countryOverrides: Map<string, CountryValueOverride[]>
  private executionLog: Array<{ ruleId: string; timestamp: Date; result: RuleExecutionResult }>

  constructor(rules: SpecialRule[] = [], countryOverrides: CountryValueOverride[] = []) {
    this.rules = new Map()
    this.countryOverrides = new Map()
    this.executionLog = []

    // Initialize rules
    rules.forEach(rule => {
      this.rules.set(rule.id, rule)
    })

    // Initialize country overrides
    countryOverrides.forEach(override => {
      const key = override.country
      if (!this.countryOverrides.has(key)) {
        this.countryOverrides.set(key, [])
      }
      this.countryOverrides.get(key)!.push(override)
    })

    // Load default rules if none provided
    if (rules.length === 0) {
      this.loadDefaultRules()
    }
  }

  /**
   * Process an order through all active rules
   */
  processOrder(order: OrderRow, shippingQuotes?: ShippingQuote[]): ProcessedOrderData {
    const processedOrder = { ...order }
    const appliedRules: string[] = []
    const warnings: string[] = []
    const errors: string[] = []
    const transformations: Record<string, any> = {}

    // Get active rules sorted by priority
    const activeRules = Array.from(this.rules.values())
      .filter(rule => rule.active)
      .sort((a, b) => a.priority - b.priority)

    // Apply each rule
    activeRules.forEach(rule => {
      const result = this.executeRule(rule, processedOrder, shippingQuotes)
      
      if (result.applied) {
        appliedRules.push(rule.id)
        transformations[rule.id] = result.changes
      }
      
      warnings.push(...result.warnings)
      errors.push(...result.errors)
      
      // Log execution
      this.executionLog.push({
        ruleId: rule.id,
        timestamp: new Date(),
        result
      })
    })

    return {
      originalOrder: order,
      processedOrder,
      appliedRules,
      warnings,
      errors,
      transformations
    }
  }

  /**
   * Execute a specific rule
   */
  private executeRule(rule: SpecialRule, order: OrderRow, shippingQuotes?: ShippingQuote[]): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    try {
      switch (rule.id) {
        case 'address_char_limit':
          return this.applyAddressCharacterLimit(order)
        
        case 'contact_substitution':
          return this.applyContactSubstitution(order)
        
        case 'dhl_surcharge':
          return this.applyDHLSurcharge(order, shippingQuotes)
        
        case 'address_validation':
          return this.applyAddressValidation(order)
        
        case 'english_only_address':
          return this.applyEnglishOnlyAddress(order)
        
        case 'remove_plus_from_phone':
          return this.removePlusFromPhone(order)
        
        case 'po_box_handling':
          return this.applyPOBoxHandling(order)
        
        case 'country_value_override':
          return this.applyCountryValueOverride(order)
        
        case 'shipping_method_validation':
          return this.applyShippingMethodValidation(order)
        
        default:
          result.warnings.push(`Unknown rule: ${rule.id}`)
          return result
      }
    } catch (error) {
      result.errors.push(`Rule execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
      return result
    }
  }

  /**
   * Apply address character limit rule
   */
  private applyAddressCharacterLimit(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    let hasChanges = false

    // Check and truncate address lines
    if (order['Shipping Address 1'] && order['Shipping Address 1'].length > MAX_ADDRESS_LENGTH) {
      const original = order['Shipping Address 1']
      order['Shipping Address 1'] = original.substring(0, MAX_ADDRESS_LENGTH)
      result.changes.push(`Address 1 truncated from ${original.length} to ${MAX_ADDRESS_LENGTH} characters`)
      hasChanges = true
    }

    if (order['Shipping Address 2'] && order['Shipping Address 2'].length > MAX_ADDRESS_LENGTH) {
      const original = order['Shipping Address 2']
      order['Shipping Address 2'] = original.substring(0, MAX_ADDRESS_LENGTH)
      result.changes.push(`Address 2 truncated from ${original.length} to ${MAX_ADDRESS_LENGTH} characters`)
      hasChanges = true
    }

    // Check city and state
    if (order['Shipping City'] && order['Shipping City'].length > MAX_ADDRESS_LENGTH) {
      const original = order['Shipping City']
      order['Shipping City'] = original.substring(0, MAX_ADDRESS_LENGTH)
      result.changes.push(`City truncated from ${original.length} to ${MAX_ADDRESS_LENGTH} characters`)
      hasChanges = true
    }

    if (order['Shipping State/Province'] && order['Shipping State/Province'].length > MAX_ADDRESS_LENGTH) {
      const original = order['Shipping State/Province']
      order['Shipping State/Province'] = original.substring(0, MAX_ADDRESS_LENGTH)
      result.changes.push(`State/Province truncated from ${original.length} to ${MAX_ADDRESS_LENGTH} characters`)
      hasChanges = true
    }

    result.applied = hasChanges
    return result
  }

  /**
   * Apply contact substitution rule
   */
  private applyContactSubstitution(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    if (!order['Shipping Phone'] || order['Shipping Phone'].trim() === '') {
      order['Shipping Phone'] = DERRICK_CONTACT_NUMBER
      result.changes.push(`Contact number substituted with Derrick's number`)
      result.applied = true
      result.warnings.push('Original contact number was missing')
    }

    return result
  }

  /**
   * Apply DHL surcharge rule
   */
  private applyDHLSurcharge(order: OrderRow, shippingQuotes?: ShippingQuote[]): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    if (!shippingQuotes) {
      return result
    }

    // This rule is applied in the shipping calculator, so we just log it here
    const dhlQuote = shippingQuotes.find(quote => quote.carrier === 'DHL')
    if (dhlQuote && dhlQuote.surcharge > 0) {
      result.changes.push(`DHL surcharge of $${dhlQuote.surcharge.toFixed(2)} applied`)
      result.applied = true
    }

    return result
  }

  /**
   * Apply address validation rule
   */
  private applyAddressValidation(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    // Check minimum address length
    if (order['Shipping Address 1'] && order['Shipping Address 1'].length < MIN_ADDRESS_LENGTH) {
      result.errors.push(`Address 1 too short (minimum ${MIN_ADDRESS_LENGTH} characters)`)
    }

    // Check for pure numeric addresses
    if (order['Shipping Address 1'] && /^\d+$/.test(order['Shipping Address 1'].trim())) {
      result.errors.push('Address cannot be pure numbers')
    }

    // Check for required fields
    if (!order['Shipping Full Name'] || order['Shipping Full Name'].trim() === '') {
      result.errors.push('Shipping name is required')
    }

    if (!order['Shipping Address 1'] || order['Shipping Address 1'].trim() === '') {
      result.errors.push('Shipping address is required')
    }

    if (!order['Shipping City'] || order['Shipping City'].trim() === '') {
      result.errors.push('Shipping city is required')
    }

    if (!order['Shipping Postal Code'] || order['Shipping Postal Code'].trim() === '') {
      result.errors.push('Postal code is required')
    }

    if (!order['Shipping Country'] || order['Shipping Country'].trim() === '') {
      result.errors.push('Country is required')
    }

    result.applied = result.errors.length > 0
    return result
  }

  /**
   * Apply English-only address rule
   */
  private applyEnglishOnlyAddress(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    // Check for non-English characters
    const englishOnlyRegex = /^[a-zA-Z0-9\s\-\.,#\/\(\)]*$/
    let hasChanges = false

    const addressFields = [
      'Shipping Full Name',
      'Shipping Address 1',
      'Shipping Address 2',
      'Shipping City',
      'Shipping State/Province'
    ] as const

    addressFields.forEach(field => {
      if (order[field] && !englishOnlyRegex.test(order[field])) {
        result.warnings.push(`${field} contains non-English characters`)
        // In a real implementation, you might want to transliterate or reject
        hasChanges = true
      }
    })

    result.applied = hasChanges
    return result
  }

  /**
   * Remove plus sign from phone numbers
   */
  private removePlusFromPhone(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    if (order['Shipping Phone'] && order['Shipping Phone'].includes('+')) {
      const original = order['Shipping Phone']
      order['Shipping Phone'] = original.replace(/\+/g, '')
      result.changes.push(`Plus sign removed from phone number`)
      result.applied = true
    }

    return result
  }

  /**
   * Apply PO Box handling rule
   */
  private applyPOBoxHandling(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    const isPOBox = this.isPOBoxAddress(order['Shipping Address 1'])
    if (isPOBox) {
      result.warnings.push('PO Box address detected - may have carrier restrictions')
      result.applied = true
    }

    return result
  }

  /**
   * Apply country-specific value override rule
   */
  private applyCountryValueOverride(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      changes: [],
      warnings: [],
      errors: []
    }

    const country = order['Shipping Country']
    const productType = order['Product Type']
    
    // Check for country-specific overrides
    const overrides = this.countryOverrides.get(country) || []
    const matchingOverride = overrides.find(override => 
      override.productType === productType || override.productType === 'all'
    )

    if (matchingOverride && matchingOverride.requiresValueOverride) {
      result.changes.push(`Country value override applied: $${matchingOverride.overrideValue}`)
      result.applied = true
    }

    return result
  }

  /**
   * Check if address is a PO Box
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
   * Load default rules
   */
  private loadDefaultRules(): void {
    const defaultRules: SpecialRule[] = [
      {
        id: 'address_char_limit',
        name: 'Address Character Limit',
        description: '30 character limit for each address line',
        active: true,
        type: 'address_formatting',
        priority: 1
      },
      {
        id: 'contact_substitution',
        name: 'Contact Number Substitution',
        description: 'Use Derrick\'s number (18305944019) if contact missing',
        active: true,
        type: 'contact_handling',
        priority: 2
      },
      {
        id: 'dhl_surcharge',
        name: 'DHL Surcharge',
        description: 'Apply surcharge percentage to DHL shipments',
        active: true,
        type: 'pricing',
        priority: 3
      },
      {
        id: 'address_validation',
        name: 'Address Validation',
        description: 'Validate address format and requirements',
        active: true,
        type: 'validation',
        priority: 4
      },
      {
        id: 'english_only_address',
        name: 'English Only Address',
        description: 'Ensure addresses contain only English characters',
        active: false, // Disabled - handled by PostProcessingValidator
        type: 'address_formatting',
        priority: 5
      },
      {
        id: 'remove_plus_from_phone',
        name: 'Remove Plus From Phone',
        description: 'Remove + signs from contact numbers',
        active: true,
        type: 'contact_handling',
        priority: 6
      },
      {
        id: 'po_box_handling',
        name: 'PO Box Handling',
        description: 'Handle PO Box addresses with carrier restrictions',
        active: false, // Disabled - handled by PostProcessingValidator
        type: 'carrier_priority',
        priority: 7
      },
      {
        id: 'country_value_override',
        name: 'Country Value Override',
        description: 'Apply country-specific value overrides',
        active: true,
        type: 'country_override',
        priority: 8
      },
      {
        id: 'shipping_method_validation',
        name: 'Shipping Method Country Validation',
        description: 'Validate shipping method compatibility with destination country',
        active: true,
        type: 'shipping_validation',
        priority: 9
      }
    ]

    defaultRules.forEach(rule => {
      this.rules.set(rule.id, rule)
    })
  }

  /**
   * Get all rules
   */
  getAllRules(): SpecialRule[] {
    return Array.from(this.rules.values())
  }

  /**
   * Get active rules
   */
  getActiveRules(): SpecialRule[] {
    return Array.from(this.rules.values()).filter(rule => rule.active)
  }

  /**
   * Enable/disable a rule
   */
  setRuleActive(ruleId: string, active: boolean): void {
    const rule = this.rules.get(ruleId)
    if (rule) {
      rule.active = active
    }
  }

  /**
   * Add a new rule
   */
  addRule(rule: SpecialRule): void {
    this.rules.set(rule.id, rule)
  }

  /**
   * Remove a rule
   */
  removeRule(ruleId: string): void {
    this.rules.delete(ruleId)
  }

  /**
   * Get execution log
   */
  getExecutionLog(): Array<{ ruleId: string; timestamp: Date; result: RuleExecutionResult }> {
    return [...this.executionLog]
  }

  /**
   * Clear execution log
   */
  clearExecutionLog(): void {
    this.executionLog = []
  }

  /**
   * Get rule statistics
   */
  getRuleStats(): Record<string, { executions: number; successes: number; errors: number; warnings: number }> {
    const stats: Record<string, { executions: number; successes: number; errors: number; warnings: number }> = {}

    this.executionLog.forEach(log => {
      if (!stats[log.ruleId]) {
        stats[log.ruleId] = { executions: 0, successes: 0, errors: 0, warnings: 0 }
      }
      
      stats[log.ruleId].executions++
      if (log.result.applied) stats[log.ruleId].successes++
      stats[log.ruleId].errors += log.result.errors.length
      stats[log.ruleId].warnings += log.result.warnings.length
    })

    return stats
  }

  /**
   * Apply shipping method validation
   */
  private applyShippingMethodValidation(order: OrderRow): RuleExecutionResult {
    const result: RuleExecutionResult = {
      applied: false,
      errors: [],
      warnings: [],
      changes: []
    }

    try {
      const shippingMethod = order['shipping method'] as 'Standard' | 'Express'
      const country = order['Shipping Country']

      if (!shippingMethod || !country) {
        // Skip validation if required fields are missing (will be caught by other validation)
        return result
      }

      // Import shipping validation functions
      const { isCountryValidForShippingMethod, getShippingValidationError } = require('@/config/shipping-countries')
      
      if (!isCountryValidForShippingMethod(shippingMethod, country)) {
        result.errors.push(getShippingValidationError(shippingMethod, country))
        result.applied = true
      }
    } catch (error) {
      result.errors.push(`Shipping validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }

    return result
  }
}

// Create default instance
export const defaultSpecialRulesEngine = new SpecialRulesEngine()

export type { 
  SpecialRule, 
  RuleExecutionResult, 
  ProcessedOrderData, 
  CountryValueOverride 
} 