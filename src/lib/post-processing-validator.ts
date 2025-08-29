/**
 * Post-Processing Data Validator
 * 
 * Validates order data after P.Order# generation to identify issues
 * that need to be addressed before proceeding to optimization.
 */

import { OrderRow } from '@/types'
import { SpecialRulesEngine } from './special-rules-engine'
import { mappingsService } from './storage/mappings'
import { getCurrentSellerAliases } from './porder-generator'

export interface ValidationIssue {
  orderId: string
  pOrderNumber?: string
  type: 'error' | 'warning' | 'info'
  category: 'contact' | 'address' | 'product' | 'shipping' | 'general' | 'seller' | 'porder_format'
  field: string
  message: string
  suggestion?: string
  canAutoFix?: boolean
}

export interface ValidationResult {
  orderId: string
  pOrderNumber?: string
  issues: ValidationIssue[]
  hasErrors: boolean
  hasWarnings: boolean
  canProceed: boolean
}

export interface ValidationSummary {
  totalOrders: number
  ordersWithIssues: number
  totalIssues: number
  errorCount: number
  warningCount: number
  canProceedToOptimization: boolean
  results: ValidationResult[]
}

export class PostProcessingValidator {
  private specialRulesEngine: SpecialRulesEngine

  constructor() {
    this.specialRulesEngine = new SpecialRulesEngine()
  }

  /**
   * Validate all orders after P.Order# generation
   */
  async validateOrders(orders: OrderRow[]): Promise<ValidationSummary> {
    const results: ValidationResult[] = []
    let totalIssues = 0
    let errorCount = 0
    let warningCount = 0

    for (const order of orders) {
      const result = await this.validateSingleOrder(order)
      results.push(result)
      
      totalIssues += result.issues.length
      errorCount += result.issues.filter(issue => issue.type === 'error').length
      warningCount += result.issues.filter(issue => issue.type === 'warning').length
    }

    const ordersWithIssues = results.filter(result => result.issues.length > 0).length
    const canProceedToOptimization = errorCount === 0 // Can proceed if no errors, warnings are okay

    return {
      totalOrders: orders.length,
      ordersWithIssues,
      totalIssues,
      errorCount,
      warningCount,
      canProceedToOptimization,
      results
    }
  }

  /**
   * Validate a single order
   */
  private async validateSingleOrder(order: OrderRow): Promise<ValidationResult> {
    const issues: ValidationIssue[] = []
    const orderId = order['Order #']
    const pOrderNumber = order['P. Order #']

    // Check for missing or empty contact number
    this.validateContactNumber(order, issues)

    // Check for address completeness
    this.validateAddress(order, issues)

    // Check for advanced address issues (PO Box, non-English characters)
    this.validateAdvancedAddressIssues(order, issues)

    // Check for product data completeness
    this.validateProductData(order, issues)

    // Check for shipping data
    this.validateShippingData(order, issues)

    // Check for general data completeness (same validation as optimization engine)
    this.validateGeneralData(order, issues)
    
    // Check for seller validation issues
    await this.validateSellerData(order, issues)

    const hasErrors = issues.some(issue => issue.type === 'error')
    const hasWarnings = issues.some(issue => issue.type === 'warning')
    const canProceed = !hasErrors

    return {
      orderId,
      pOrderNumber,
      issues,
      hasErrors,
      hasWarnings,
      canProceed
    }
  }

  /**
   * Validate contact number
   */
  private validateContactNumber(order: OrderRow, issues: ValidationIssue[]): void {
    const phone = order['Shipping Phone']
    
    if (!phone || phone.trim() === '') {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'warning',
        category: 'contact',
        field: 'Shipping Phone',
        message: 'Original contact number was missing',
        suggestion: 'Contact number will be automatically substituted with default number during optimization',
        canAutoFix: true
      })
    } else if (phone && phone.length < 8) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'warning',
        category: 'contact',
        field: 'Shipping Phone',
        message: 'Contact number appears to be too short',
        suggestion: 'Please verify the contact number is complete'
      })
    }
  }

  /**
   * Validate address completeness
   */
  private validateAddress(order: OrderRow, issues: ValidationIssue[]): void {
    const requiredFields = [
      'Shipping Full Name',
      'Shipping Address 1',
      'Shipping City',
      'Shipping Postal Code',
      'Shipping Country'
    ]

    for (const field of requiredFields) {
      const value = order[field as keyof OrderRow]
      if (!value || (typeof value === 'string' && value.trim() === '')) {
        issues.push({
          orderId: order['Order #'],
          pOrderNumber: order['P. Order #'],
          type: 'error',
          category: 'address',
          field,
          message: `${field} is required but missing or empty`,
          suggestion: 'Please provide complete shipping address information'
        })
      }
    }

    // Check for address length limits (common shipping restrictions)
    const address1 = order['Shipping Address 1']
    if (address1 && address1.length > 100) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'warning',
        category: 'address',
        field: 'Shipping Address 1',
        message: 'Address line 1 is very long and may be truncated by some carriers',
        suggestion: 'Consider shortening the address or splitting into Address 2'
      })
    }
  }

  /**
   * Validate advanced address issues (PO Box, non-English characters)
   */
  private validateAdvancedAddressIssues(order: OrderRow, issues: ValidationIssue[]): void {
    // Check for PO Box addresses
    const address1 = order['Shipping Address 1'] || ''
    const address2 = order['Shipping Address 2'] || ''
    const fullAddress = `${address1} ${address2}`.trim()

    if (this.isPOBoxAddress(fullAddress)) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'warning',
        category: 'address',
        field: 'Shipping Address 1',
        message: 'PO Box address detected - may have carrier restrictions',
        suggestion: 'Some carriers may not deliver to PO Box addresses. Consider providing a physical address if possible.'
      })
    }

    // Check for non-English characters in address fields
    const addressFields = [
      { field: 'Shipping Full Name', value: order['Shipping Full Name'] },
      { field: 'Shipping Address 1', value: order['Shipping Address 1'] },
      { field: 'Shipping City', value: order['Shipping City'] }
    ]

    for (const { field, value } of addressFields) {
      if (value && this.hasNonEnglishCharacters(value)) {
        issues.push({
          orderId: order['Order #'],
          pOrderNumber: order['P. Order #'],
          type: 'warning',
          category: 'address',
          field,
          message: `${field} contains non-English characters`,
          suggestion: 'Some carriers prefer English-only addresses. Consider transliterating special characters.'
        })
      }
    }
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
   * Check if text contains non-English characters
   */
  private hasNonEnglishCharacters(text: string): boolean {
    if (!text) return false
    
    // Check for characters outside basic Latin, numbers, and common punctuation
    const englishOnlyPattern = /^[a-zA-Z0-9\s\-\.\,\'\"\(\)\&\#\/\@\:]*$/
    return !englishOnlyPattern.test(text)
  }

  /**
   * Validate product data
   */
  private validateProductData(order: OrderRow, issues: ValidationIssue[]): void {
    const requiredFields = [
      'Product Type',
      'Color',
      'Eu SIZE',
      'Weight Kg'
    ]

    for (const field of requiredFields) {
      const value = order[field as keyof OrderRow]
      if (!value || (typeof value === 'string' && value.trim() === '')) {
        issues.push({
          orderId: order['Order #'],
          pOrderNumber: order['P. Order #'],
          type: 'error',
          category: 'product',
          field,
          message: `${field} is required but missing or empty`,
          suggestion: 'Please provide complete product information'
        })
      }
    }

    // Enhanced weight validation - handle both string and number types
    const weight = order['Weight Kg']
    const orderId = order['Order #']
    
    // Check if weight is missing or empty (critical for cost calculations)
    if (weight === undefined || weight === null || weight === '' || 
        (typeof weight === 'string' && weight.trim() === '')) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'product',
        field: 'Weight Kg',
        message: 'Weight is required for carrier cost calculations',
        suggestion: 'Enter the product weight in kilograms (e.g., "1.5")'
      })
    } else {
      // Validate weight format and value
      let weightValue: number
      let isValidFormat = true

      // Handle both string and number types
      if (typeof weight === 'string') {
        const trimmedWeight = weight.trim()
        // Check if it's a valid number format
        if (!/^\d*\.?\d+$/.test(trimmedWeight)) {
          isValidFormat = false
        } else {
          weightValue = parseFloat(trimmedWeight)
        }
      } else if (typeof weight === 'number') {
        weightValue = weight
      } else {
        isValidFormat = false
      }

      if (!isValidFormat) {
        issues.push({
          orderId: order['Order #'],
          pOrderNumber: order['P. Order #'],
          type: 'error',
          category: 'product',
          field: 'Weight Kg',
          message: 'Weight must be a valid number',
          suggestion: 'Use format like "1.5" or "2" for weight in kilograms'
        })
      } else if (isNaN(weightValue!) || weightValue! <= 0) {
        issues.push({
          orderId: order['Order #'],
          pOrderNumber: order['P. Order #'],
          type: 'error',
          category: 'product',
          field: 'Weight Kg',
          message: 'Weight must be greater than 0',
          suggestion: 'Enter a positive weight value in kilograms'
        })
      }
    }
  }

  /**
   * Validate shipping data
   */
  private validateShippingData(order: OrderRow, issues: ValidationIssue[]): void {
    const shippingMethod = order['shipping method']
    const country = order['Shipping Country']

    if (!shippingMethod) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'shipping',
        field: 'shipping method',
        message: 'Shipping method is required',
        suggestion: 'Select either "Standard" or "Express" shipping'
      })
    }

    if (!country) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'shipping',
        field: 'Shipping Country',
        message: 'Shipping country is required',
        suggestion: 'Provide 2-letter country code (e.g., "US", "CA", "GB")'
      })
    } else if (country.length !== 2) {
      issues.push({
        orderId: order['Order #'],
        pOrderNumber: order['P. Order #'],
        type: 'warning',
        category: 'shipping',
        field: 'Shipping Country',
        message: 'Country code should be 2 letters',
        suggestion: 'Use ISO 2-letter country codes (e.g., "US", "CA", "GB")'
      })
    }
  }

  /**
   * Validate general order data completeness (same validation as optimization engine)
   */
  private validateGeneralData(order: OrderRow, issues: ValidationIssue[]): void {
    const orderId = order['Order #']

    // Check for missing Order #
    if (!order['Order #'] || order['Order #'].trim() === '') {
      issues.push({
        orderId: orderId || 'Unknown',
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'general',
        field: 'Order #',
        message: 'Order number is required',
        suggestion: 'Provide a valid order number'
      })
    }

    // Check for missing P. Order # (same validation as optimization engine)
    if (!order['P. Order #'] || order['P. Order #'].trim() === '') {
      issues.push({
        orderId: orderId,
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'general',
        field: 'P. Order #',
        message: 'P. Order # is required for processing',
        suggestion: 'Ensure P. Order # generation completed successfully'
      })
    }

    // Check for missing Seller (same validation as optimization engine)
    if (!order.Seller || order.Seller.trim() === '') {
      issues.push({
        orderId: orderId,
        pOrderNumber: order['P. Order #'],
        type: 'error',
        category: 'general',
        field: 'Seller',
        message: 'Seller is required for processing',
        suggestion: 'Provide a valid seller code'
      })
    }
  }

  /**
   * Validate seller data
   */
  private async validateSellerData(order: OrderRow, issues: ValidationIssue[]): Promise<void> {
    const orderId = order['Order #']
    const seller = order.Seller
    const pOrderNumber = order['P. Order #']
    const supplier = order.Supplier
    
    // Check for missing seller
    if (!seller || seller.trim() === '') {
      issues.push({
        orderId: orderId,
        pOrderNumber: pOrderNumber,
        type: 'error',
        category: 'seller',
        field: 'Seller',
        message: 'Seller field is required for P.Order# generation',
        suggestion: 'Please provide a valid seller code from the approved list',
        canAutoFix: false
      })
      return
    }
    
    // Check if seller exists in mapping (including YWV with empty alias)
    try {
      // First try to get current seller aliases (includes newly generated ones)
      const currentAliases = getCurrentSellerAliases()
      
      console.log(`🔍 Validating seller: ${seller.trim()}`);
      console.log(`📊 Current aliases count: ${Object.keys(currentAliases).length}`);
      
      if (Object.keys(currentAliases).length > 0) {
        // Use current aliases if available (from P.Order generation session)
        const sellerExists = currentAliases.hasOwnProperty(seller.trim())
        console.log(`✅ Using current aliases. Seller ${seller.trim()} exists: ${sellerExists}`);
        
        if (!sellerExists && ['HFCH', 'PECH'].includes(supplier) && order['Product Type'] !== 'Stickers') {
          issues.push({
            orderId: orderId,
            pOrderNumber: pOrderNumber,
            type: 'error',
            category: 'seller',
            field: 'Seller',
            message: `Unknown seller "${seller.trim()}" - no mapping exists for P.Order# generation`,
            suggestion: 'Please use a valid seller code or contact admin to add mapping for this seller',
            canAutoFix: false
          })
          return // Skip P.Order format validation if seller is unknown
        }
      } else {
        // Fallback to API call if current aliases not available
        console.log(`⚠️ No current aliases available, falling back to API`);
        const sellerAliases = await mappingsService.getSellerAliases()
        const sellerExists = sellerAliases.hasOwnProperty(seller.trim())
        console.log(`📡 API aliases count: ${Object.keys(sellerAliases).length}. Seller ${seller.trim()} exists: ${sellerExists}`);
        
        if (!sellerExists && ['HFCH', 'PECH'].includes(supplier) && order['Product Type'] !== 'Stickers') {
          issues.push({
            orderId: orderId,
            pOrderNumber: pOrderNumber,
            type: 'error',
            category: 'seller',
            field: 'Seller',
            message: `Unknown seller "${seller.trim()}" - no mapping exists for P.Order# generation`,
            suggestion: 'Please use a valid seller code or contact admin to add mapping for this seller',
            canAutoFix: false
          })
          return // Skip P.Order format validation if seller is unknown
        }
      }
    } catch (error) {
      console.warn('Could not validate seller mapping:', error)
    }
    
    // Only validate seller mappings for orders that should have P.Order#s (HFCH/PECH suppliers)
    if (['HFCH', 'PECH'].includes(supplier) && order['Product Type'] !== 'Stickers') {
      // Check if P.Order# follows the expected format
      // Can be either ALIAS-MMDD-... or just MMDD-... (for empty seller aliases like YWV)
      const pOrderWithPrefix = /^P?[A-Z0-9]{1,4}-\d{4}-\d+-\d+-\d+-.+$/  // Handles both normal (GB-0821-...) and PECH (PGB-0821-...) formats
      const pOrderWithoutPrefix = /^P?\d{4}-\d+-\d+-\d+-[A-Z0-9.]+$/  // For YWV: MMDD-... or P+MMDD-... (PECH supplier)
      
      if (!pOrderNumber || (!pOrderWithPrefix.test(pOrderNumber) && !pOrderWithoutPrefix.test(pOrderNumber))) {
        // P.Order# wasn't generated properly - need to check if it's due to unknown seller or format issue
        // Only flag as unknown seller if we can't find the seller in our mappings at all
        // Note: YWV has empty alias but is a valid seller
        issues.push({
          orderId: orderId,
          pOrderNumber: pOrderNumber,
          type: 'error',
          category: 'porder_format',
          field: 'P. Order #',
          message: `P.Order# format is invalid: "${pOrderNumber || 'missing'}" - expected format: [P]ALIAS-MMDD-X-Y-Z-SizeColor or [P]MMDD-X-Y-Z-SizeColor (P prefix for PECH supplier)`,
          suggestion: 'Regenerate P.Order# or check seller mapping configuration',
          canAutoFix: false
        })
      }
    }
  }

  /**
   * Auto-fix issues where possible
   */
  async autoFixIssues(orders: OrderRow[], validationResults: ValidationSummary): Promise<{
    fixedOrders: OrderRow[]
    fixedIssuesCount: number
    remainingIssues: ValidationSummary
  }> {
    const fixedOrders = [...orders]
    let fixedIssuesCount = 0

    console.log('AutoFix: Starting with', validationResults.results.length, 'order results')

    for (const result of validationResults.results) {
      const orderIndex = fixedOrders.findIndex(order => order['Order #'] === result.orderId)
      if (orderIndex === -1) {
        console.log('AutoFix: Order not found:', result.orderId)
        continue
      }

      const order = fixedOrders[orderIndex]
      console.log('AutoFix: Processing order', result.orderId, 'with', result.issues.length, 'issues')
      
      for (const issue of result.issues) {
        console.log('AutoFix: Checking issue:', issue.field, issue.canAutoFix, issue.category)
        
        if (issue.canAutoFix && issue.category === 'contact' && issue.field === 'Shipping Phone') {
          console.log('AutoFix: Attempting to fix contact issue for order', result.orderId)
          console.log('AutoFix: Original phone:', order['Shipping Phone'])
          
          // Apply contact substitution using special rules engine
          const processedResult = this.specialRulesEngine.processOrder(order as any)
          console.log('AutoFix: SpecialRulesEngine result:', processedResult)
          
          if (processedResult.appliedRules.includes('contact_substitution')) {
            // Update the order with the processed version
            Object.assign(order, processedResult.processedOrder)
            console.log('AutoFix: Fixed phone number for order', result.orderId, 'to:', order['Shipping Phone'])
            fixedIssuesCount++
          } else {
            console.log('AutoFix: Contact substitution rule was not applied')
          }
        }
      }
    }

    console.log('AutoFix: Fixed', fixedIssuesCount, 'issues, re-validating...')

    // Re-validate after fixes
    const remainingIssues = await this.validateOrders(fixedOrders)

    console.log('AutoFix: Remaining issues after fix:', remainingIssues.totalIssues)

    return {
      fixedOrders,
      fixedIssuesCount,
      remainingIssues
    }
  }
}