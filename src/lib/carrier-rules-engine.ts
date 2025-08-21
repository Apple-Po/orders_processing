import { CarrierRule } from '@/stores/carrier-settings-store'
import { ShippingQuote } from './shipping-cost-calculator'

export interface RuleExecutionContext {
  destination: string
  state?: string
  weight: number
  shippingMethod?: 'Standard' | 'Express'
  packages?: any[]
  productType?: string
}

export interface RuleExecutionResult {
  filteredOptions: ShippingQuote[]
  appliedRules: string[]
  blockedCarriers: Array<{
    carrier: string
    method: string
    reason: string
    ruleId: string
  }>
  surcharges: Array<{
    carrier: string
    method: string
    originalCost: number
    surchargeAmount: number
    surchargePercentage: number
    ruleId: string
  }>
  redirections: Array<{
    originalCarrier: string
    originalMethod: string
    newCarrier: string
    reason: string
    ruleId: string
  }>
  warnings: string[]
  errors: string[]
}

/**
 * Core engine for processing carrier rules against shipping options
 * Integrates seamlessly with the existing state-aware shipping cost calculator
 */
export class CarrierRulesEngine {
  private rules: CarrierRule[] = []
  private debugMode: boolean = false
  
  constructor(rules: CarrierRule[] = [], options: { debug?: boolean } = {}) {
    this.rules = rules.filter(rule => rule.active).sort((a, b) => a.priority - b.priority)
    this.debugMode = options.debug || false
    
    console.log(`[DEBUG] CarrierRulesEngine initialized with ${this.rules.length} active rules:`)
    this.rules.forEach(rule => {
      console.log(`[DEBUG] - Rule: "${rule.name}" (Type: ${rule.type}, Priority: ${rule.priority})`)
      if (rule.conditions.productTypes?.length) {
        console.log(`[DEBUG]   Product Types: ${rule.conditions.productTypes.join(', ')}`)
      }
      if (rule.conditions.carriers?.length) {
        console.log(`[DEBUG]   Carriers: ${rule.conditions.carriers.join(', ')}`)
      }
    })
  }

  /**
   * Update the rules used by this engine
   */
  updateRules(rules: CarrierRule[]) {
    this.rules = rules.filter(rule => rule.active).sort((a, b) => a.priority - b.priority)
  }

  /**
   * Main entry point: Process shipping options through all active rules
   */
  async processShippingOptions(
    options: ShippingQuote[],
    context: RuleExecutionContext
  ): Promise<RuleExecutionResult> {
    const result: RuleExecutionResult = {
      filteredOptions: [...options],
      appliedRules: [],
      blockedCarriers: [],
      surcharges: [],
      redirections: [],
      warnings: [],
      errors: []
    }

    if (this.debugMode) {
      console.log(`[CarrierRules] Processing ${options.length} shipping options with ${this.rules.length} active rules`)
    }

    // Process each rule in priority order
    for (const rule of this.rules) {
      try {
        if (this.shouldApplyRule(rule, context)) {
          await this.applyRule(rule, result, context)
          result.appliedRules.push(rule.id)
          
          if (this.debugMode) {
            console.log(`[CarrierRules] Applied rule: ${rule.name}`)
          }
        }
      } catch (error) {
        result.errors.push(`Error applying rule ${rule.name}: ${error instanceof Error ? error.message : 'Unknown error'}`)
        console.error(`[CarrierRules] Rule execution error:`, error)
      }
    }

    // Final cleanup and validation
    result.filteredOptions = result.filteredOptions.filter(option => option.canShip)

    if (this.debugMode) {
      console.log(`[CarrierRules] Final result: ${result.filteredOptions.length} options, ${result.appliedRules.length} rules applied`)
    }

    return result
  }

  /**
   * Check if a rule should be applied based on its conditions
   */
  private shouldApplyRule(rule: CarrierRule, context: RuleExecutionContext): boolean {
    const { conditions } = rule
    
    console.log(`[DEBUG] Evaluating rule "${rule.name}" - Conditions:`, conditions)
    console.log(`[DEBUG] Context - ProductType: ${context.productType}, Destination: ${context.destination}, State: ${context.state}`)
    
    // Check carrier conditions
    if (conditions.carriers?.length) {
      // Will be checked per-option during rule application
    }
    
    // Check state conditions
    if (conditions.states?.length && context.state) {
      if (!conditions.states.includes(context.state)) {
        return false
      }
    }
    
    // Check country conditions
    if (conditions.countries?.length) {
      if (!conditions.countries.includes(context.destination)) {
        return false
      }
    }
    
    // Check product type conditions
    if (conditions.productTypes?.length) {
      if (!context.productType) {
        // Rule has product type conditions but context has no product type
        console.log(`[DEBUG] Rule "${rule.name}" requires product types but context has none - SKIPPING`)
        return false
      }
      if (!conditions.productTypes.includes(context.productType)) {
        console.log(`[DEBUG] Rule "${rule.name}" product type mismatch: needs ${conditions.productTypes}, got ${context.productType} - SKIPPING`)
        return false
      }
      console.log(`[DEBUG] Rule "${rule.name}" product type matches: ${context.productType} - APPLYING`)
    }
    
    console.log(`[DEBUG] Rule "${rule.name}" should apply: true`)
    return true
  }

  /**
   * Apply a specific rule to the shipping options
   */
  private async applyRule(
    rule: CarrierRule,
    result: RuleExecutionResult,
    context: RuleExecutionContext
  ): Promise<void> {
    const { conditions, action } = rule

    switch (action.type) {
      case 'block':
        this.applyBlockRule(rule, result, context)
        break
        
      case 'surcharge':
        this.applySurchargeRule(rule, result, context)
        break
        
      case 'redirect':
        this.applyRedirectRule(rule, result, context)
        break
        
      case 'prioritize':
        this.applyPriorityRule(rule, result, context)
        break
        
      default:
        result.warnings.push(`Unknown action type: ${action.type} in rule ${rule.name}`)
    }
  }

  /**
   * Block specific carriers/methods
   */
  private applyBlockRule(
    rule: CarrierRule,
    result: RuleExecutionResult,
    context: RuleExecutionContext
  ): void {
    const { conditions, action } = rule

    result.filteredOptions.forEach(option => {
      const carrierMatches = !conditions.carriers?.length || conditions.carriers.includes(option.carrier)
      const methodMatches = !conditions.shippingMethods?.length || conditions.shippingMethods.includes(option.service)
      
      if (carrierMatches && methodMatches) {
        option.canShip = false
        
        result.blockedCarriers.push({
          carrier: option.carrier,
          method: option.service,
          reason: action.reason || 'Blocked by carrier rule',
          ruleId: rule.id
        })
      }
    })
  }

  /**
   * Apply surcharge to specific carriers/methods
   */
  private applySurchargeRule(
    rule: CarrierRule,
    result: RuleExecutionResult,
    context: RuleExecutionContext
  ): void {
    const { conditions, action } = rule
    const surchargePercentage = action.value || 0

    result.filteredOptions.forEach(option => {
      if (!option.canShip) return
      
      const carrierMatches = !conditions.carriers?.length || conditions.carriers.includes(option.carrier)
      const methodMatches = !conditions.shippingMethods?.length || conditions.shippingMethods.includes(option.service)
      
      if (carrierMatches && methodMatches) {
        const originalCost = option.totalCost
        const surchargeAmount = originalCost * (surchargePercentage / 100)
        
        option.surcharge += surchargeAmount
        option.totalCost += surchargeAmount
        
        result.surcharges.push({
          carrier: option.carrier,
          method: option.service,
          originalCost,
          surchargeAmount,
          surchargePercentage,
          ruleId: rule.id
        })
      }
    })
  }

  /**
   * Redirect from one carrier to another
   */
  private applyRedirectRule(
    rule: CarrierRule,
    result: RuleExecutionResult,
    context: RuleExecutionContext
  ): void {
    const { conditions, action } = rule
    
    if (!action.alternativeCarrier) {
      result.warnings.push(`Redirect rule ${rule.name} missing alternative carrier`)
      return
    }

    // Find options that should be redirected
    const optionsToRedirect = result.filteredOptions.filter(option => {
      const carrierMatches = !conditions.carriers?.length || conditions.carriers.includes(option.carrier)
      const methodMatches = !conditions.shippingMethods?.length || conditions.shippingMethods.includes(option.service)
      return carrierMatches && methodMatches && option.canShip
    })

    // Find alternative carrier options
    const alternativeOptions = result.filteredOptions.filter(option => 
      option.carrier === action.alternativeCarrier && option.canShip
    )

    if (alternativeOptions.length === 0) {
      result.warnings.push(`No available alternative carrier ${action.alternativeCarrier} for redirect rule ${rule.name}`)
      return
    }

    // Process redirections
    optionsToRedirect.forEach(option => {
      option.canShip = false
      
      result.redirections.push({
        originalCarrier: option.carrier,
        originalMethod: option.service,
        newCarrier: action.alternativeCarrier!,
        reason: action.reason || 'Redirected by carrier rule',
        ruleId: rule.id
      })
    })
  }

  /**
   * Prioritize specific carriers/methods
   */
  private applyPriorityRule(
    rule: CarrierRule,
    result: RuleExecutionResult,
    context: RuleExecutionContext
  ): void {
    const { conditions } = rule

    // Add priority boost to matching options
    result.filteredOptions.forEach(option => {
      const carrierMatches = !conditions.carriers?.length || conditions.carriers.includes(option.carrier)
      const methodMatches = !conditions.shippingMethods?.length || conditions.shippingMethods.includes(option.service)
      
      if (carrierMatches && methodMatches && option.canShip) {
        // Reduce cost slightly to prioritize (invisible to user, affects sorting)
        option.totalCost *= 0.99
        
        // Add metadata for tracking
        ;(option as any)._priorityRuleApplied = rule.id
      }
    })
  }

  /**
   * Get summary statistics for rule execution
   */
  getExecutionStats(result: RuleExecutionResult): {
    totalRulesApplied: number
    optionsBlocked: number
    optionsSurcharged: number
    optionsRedirected: number
    optionsPrioritized: number
    totalSurchargeAmount: number
  } {
    return {
      totalRulesApplied: result.appliedRules.length,
      optionsBlocked: result.blockedCarriers.length,
      optionsSurcharged: result.surcharges.length,
      optionsRedirected: result.redirections.length,
      optionsPrioritized: result.filteredOptions.filter(o => (o as any)._priorityRuleApplied).length,
      totalSurchargeAmount: result.surcharges.reduce((sum, s) => sum + s.surchargeAmount, 0)
    }
  }

  /**
   * Validate rules for conflicts and issues
   */
  validateRules(): Array<{
    severity: 'error' | 'warning' | 'info'
    message: string
    ruleIds: string[]
  }> {
    const issues: Array<{
      severity: 'error' | 'warning' | 'info'
      message: string
      ruleIds: string[]
    }> = []

    // Check for conflicting block rules
    const blockRules = this.rules.filter(r => r.action.type === 'block')
    blockRules.forEach((rule1, i) => {
      blockRules.slice(i + 1).forEach(rule2 => {
        if (this.rulesHaveOverlap(rule1, rule2)) {
          issues.push({
            severity: 'info',
            message: `Overlapping block rules detected`,
            ruleIds: [rule1.id, rule2.id]
          })
        }
      })
    })

    // Check for redirect rules with missing targets
    const redirectRules = this.rules.filter(r => r.action.type === 'redirect')
    redirectRules.forEach(rule => {
      if (!rule.action.alternativeCarrier) {
        issues.push({
          severity: 'error',
          message: `Redirect rule missing alternative carrier`,
          ruleIds: [rule.id]
        })
      }
    })

    // Check for rules that could block all carriers
    const stateBlockRules = this.rules.filter(r => 
      r.action.type === 'block' && 
      r.conditions.states?.length &&
      !r.conditions.carriers?.length
    )
    
    stateBlockRules.forEach(rule => {
      issues.push({
        severity: 'warning',
        message: `Rule blocks all carriers for specific states`,
        ruleIds: [rule.id]
      })
    })

    return issues
  }

  /**
   * Check if two rules have overlapping conditions
   */
  private rulesHaveOverlap(rule1: CarrierRule, rule2: CarrierRule): boolean {
    const carriersOverlap = !rule1.conditions.carriers?.length || 
                          !rule2.conditions.carriers?.length ||
                          rule1.conditions.carriers.some(c => rule2.conditions.carriers?.includes(c))
    
    const statesOverlap = !rule1.conditions.states?.length || 
                         !rule2.conditions.states?.length ||
                         rule1.conditions.states.some(s => rule2.conditions.states?.includes(s))
    
    return carriersOverlap && statesOverlap
  }
}

/**
 * Factory function to create a carrier rules engine with current rules
 */
export async function createCarrierRulesEngine(options: { debug?: boolean } = {}): Promise<CarrierRulesEngine> {
  try {
    console.log('[DEBUG] Loading carrier rules from /api/carrier-rules...')
    // Load rules from API
    const response = await fetch('/api/carrier-rules')
    let rules: CarrierRule[] = []
    
    if (response.ok) {
      rules = await response.json()
      console.log(`[DEBUG] Successfully loaded ${rules.length} rules from API`)
      rules.forEach(rule => {
        console.log(`[DEBUG] - Loaded rule: "${rule.name}" (Active: ${rule.active})`)
      })
    } else {
      console.log('[DEBUG] No carrier rules found, creating engine with empty rules')
    }
    
    return new CarrierRulesEngine(rules, options)
  } catch (error) {
    console.error('[DEBUG] Error loading carrier rules:', error)
    return new CarrierRulesEngine([], options)
  }
}

/**
 * Integration helper for existing shipping cost calculator
 * Wraps the original shipping calculation with rules processing
 */
export async function calculateShippingWithRules(
  originalCalculation: () => Promise<ShippingQuote[]>,
  context: RuleExecutionContext,
  rulesEngine?: CarrierRulesEngine
): Promise<{
  shippingOptions: ShippingQuote[]
  ruleResults: RuleExecutionResult
}> {
  // Get original shipping options
  const originalOptions = await originalCalculation()
  
  // Apply rules if engine provided
  if (rulesEngine) {
    const ruleResults = await rulesEngine.processShippingOptions(originalOptions, context)
    return {
      shippingOptions: ruleResults.filteredOptions,
      ruleResults
    }
  }
  
  // No rules - return original options
  return {
    shippingOptions: originalOptions,
    ruleResults: {
      filteredOptions: originalOptions,
      appliedRules: [],
      blockedCarriers: [],
      surcharges: [],
      redirections: [],
      warnings: [],
      errors: []
    }
  }
} 