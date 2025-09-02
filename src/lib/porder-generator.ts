import { OrderRow } from '@/components/features/orders/CsvUploader'
import { mappingsService } from '@/lib/storage/mappings'

// Seller aliases will be loaded dynamically from storage/data/mappings/seller-aliases.json
let SELLER_ALIASES: Record<string, string> = {}

/**
 * Get the current seller aliases (including newly generated ones)
 * This is used by the post-processing validator to avoid timing issues
 */
export function getCurrentSellerAliases(): Record<string, string> {
  return { ...SELLER_ALIASES }
}

// Color code mapping
const COLOR_CODES: Record<string, string> = {
  'Black': 'B',
  'White': 'W',
  'Black Sole': 'B',
  'White Sole': 'W',
  'Colorful': 'C',
  'Rainbow': 'R',
  'Pink': 'P',
  'Purple': 'PU',
  'Multicolor': 'MC',
  'Cream White Sole': 'CW',
  'Vibing Color': 'V'
}

// Eligible suppliers for P.Order# generation
const ELIGIBLE_SUPPLIERS = ['HFCH', 'PECH', 'HTCH', 'UCH', 'OFS', 'RAW', 'OWS', 'LA', 'SK', 'S']

interface ProcessedOrder {
  originalOrder: OrderRow
  pOrderNumber?: string
  orderCount?: number
  itemCount?: number
  totalItems?: number
  sellerAlias?: string
  colorCode?: string
  dateCode?: string
  eligibleForPOrder: boolean
  skipReason?: string
}

interface OrderGroup {
  originalOrderNumber: string
  seller: string
  sellerAlias: string
  items: OrderRow[]
  nonStickerItems: OrderRow[]
  hfchItems: OrderRow[]  // New: Track HFCH items separately
  totalItems: number
  totalHfchItems: number  // New: Track total HFCH items
  supplier: string
}

interface OrderCategories {
  pechOrders: OrderGroup[]
  hfchRelatedOrders: OrderGroup[]
  otherOrders: OrderGroup[]
}

export interface POrderGenerationResult {
  processedOrders: ProcessedOrder[]
  validOrders: ProcessedOrder[]
  skippedOrders: ProcessedOrder[]
  stats: {
    totalOrders: number
    eligibleOrders: number
    skippedOrders: number
    generatedPOrders: number
  }
  errors: string[]
}

export class POrderGenerator {
  private selectedDate: Date
  private dateCode: string
  private startingCounters: Record<string, number> // Starting counter for each seller
  private sellerAliasesLoaded: boolean = false
  private sessionGeneratedCodes: Set<string> = new Set() // Track codes generated in this session
  private newSellerMappings: Array<{seller: string, code: string}> = [] // Track new mappings for persistence

  constructor(selectedDate: Date, startingCounters: Record<string, number> = {}) {
    this.selectedDate = selectedDate
    this.dateCode = this.formatDateCode(selectedDate)
    this.startingCounters = startingCounters
  }

  /**
   * Load seller aliases from storage or API
   */
  private async loadSellerAliases(): Promise<void> {
    // Always reload to get fresh data (removed cache check)
    // if (this.sellerAliasesLoaded) return
    
    try {
      // Clear cache to ensure we get the latest mappings
      await mappingsService.clearSellerAliasCache()
      
      // Try loading from mappings service first (IndexedDB)
      let aliases = await mappingsService.getSellerAliases()
      
      // If no aliases found, try loading from API
      if (Object.keys(aliases).length === 0) {
        console.log('POrderGenerator: No aliases from mappings service, trying direct API...')
        aliases = await this.loadSellerAliasesFromAPI()
      }
      
      SELLER_ALIASES = Object.fromEntries(
        Object.entries(aliases).map(([key, value]) => [key, value.seller_alias])
      )
      this.sellerAliasesLoaded = true
      console.log('Loaded seller aliases:', Object.keys(SELLER_ALIASES).length, 'mappings')
      console.log('YWV alias:', JSON.stringify(SELLER_ALIASES['YWV'])) // Debug YWV specifically
    } catch (error) {
      console.error('Failed to load seller aliases:', error)
      throw new Error('Unable to load seller mappings. P.Order generation cannot proceed.')
    }
  }

  /**
   * Load seller aliases from API (fallback for when IndexedDB is empty)
   */
  private async loadSellerAliasesFromAPI(): Promise<Record<string, { seller_name: string; seller_alias: string; has_package_insert: boolean }>> {
    try {
      const response = await fetch('/api/data/mappings')
      if (!response.ok) {
        throw new Error(`Failed to fetch mappings: ${response.status}`)
      }
      
      const data = await response.json()
      const aliasArray = data.sellerAliases
      
      if (!Array.isArray(aliasArray)) {
        console.error('Invalid seller aliases data format from API')
        return {}
      }
      
      // Convert array to record
      const aliases: Record<string, { seller_name: string; seller_alias: string; has_package_insert: boolean }> = {}
      aliasArray.forEach((alias: any) => {
        if (alias.seller_name && alias.seller_alias) {
          aliases[alias.seller_name] = alias
        }
      })
      
      console.log('Loaded seller aliases from API:', Object.keys(aliases).length, 'mappings')
      return aliases
    } catch (error) {
      console.error('Failed to load seller aliases from API:', error)
      return {}
    }
  }

  /**
   * Format date to MMDD format in PHT timezone
   */
  private formatDateCode(date: Date): string {
    // Convert to Philippine Time
    const phtDate = new Date(date.toLocaleString("en-US", {timeZone: "Asia/Manila"}))
    const month = String(phtDate.getMonth() + 1).padStart(2, '0')
    const day = String(phtDate.getDate()).padStart(2, '0')
    return `${month}${day}`
  }

  /**
   * Extract original order number by removing split suffixes (-S1, -S2, etc.)
   */
  private extractOriginalOrderNumber(orderNumber: string): string {
    return orderNumber.replace(/(-S\d+$|-Freprint.*$)/g, '')
  }

  /**
   * Validate all sellers in the order list
   */
  private validateSellers(orders: OrderRow[]): string[] {
    const errors: string[] = []
    const invalidSellers = new Set<string>()
    const emptySellers = new Set<string>()
    
    orders.forEach((order, index) => {
      const seller = order.Seller
      
      // Check for empty/missing seller
      if (!seller || seller.trim() === '') {
        emptySellers.add(`Row ${index + 1}: Order ${order['Order #']}`)
        return
      }
      
      // Check if seller has mapping (including sellers with empty aliases like YWV)
      if (!SELLER_ALIASES.hasOwnProperty(seller.trim())) {
        invalidSellers.add(seller.trim())
      }
    })
    
    // Report empty sellers
    if (emptySellers.size > 0) {
      errors.push(`CRITICAL ERROR: Empty or missing Seller field found in the following orders:`)
      emptySellers.forEach(orderInfo => {
        errors.push(`  - ${orderInfo}`)
      })
      errors.push(`All orders must have a valid Seller field. Please fix these entries before processing.`)
    }
    
    // Report invalid sellers
    if (invalidSellers.size > 0) {
      errors.push(`CRITICAL ERROR: Unknown sellers found (no mapping exists):`)
      invalidSellers.forEach(seller => {
        errors.push(`  - "${seller}"`)
      })
      errors.push(`Valid sellers are: ${Object.keys(SELLER_ALIASES).join(', ')}`)
      errors.push(`Please add mappings for these sellers or fix the seller names.`)
    }
    
    return errors
  }

  /**
   * Get seller alias from seller name with dynamic generation for new sellers
   */
  private async getSellerAlias(seller: string): Promise<string> {
    const sellerKey = seller?.trim()
    if (!sellerKey) return 'UNKNOWN'
    
    // Check if seller exists in existing mappings
    if (SELLER_ALIASES.hasOwnProperty(sellerKey)) {
      const existingCode = SELLER_ALIASES[sellerKey]
      // Handle special case where YWV has empty code - generate one if needed
      if (!existingCode || existingCode.trim() === '') {
        if (sellerKey === 'YWV') {
          console.log(`🔧 YWV has empty code, generating new code...`)
          const generatedCode = this.generateUniqueSellerCode(sellerKey)
          await this.saveNewSellerMapping(sellerKey, generatedCode)
          return generatedCode
        }
      }
      return existingCode
    }
    
    // Generate unique code for new seller
    const generatedCode = this.generateUniqueSellerCode(sellerKey)
    
    // Store the generated code for consistency within this processing session
    SELLER_ALIASES[sellerKey] = generatedCode
    
    // Save to persistent storage
    await this.saveNewSellerMapping(sellerKey, generatedCode)
    
    console.log(`🔄 Generated new seller code: ${sellerKey} → ${generatedCode}`)
    return generatedCode
  }

  /**
   * Save new seller mapping to persistent storage
   */
  private async saveNewSellerMapping(sellerName: string, sellerCode: string): Promise<void> {
    try {
      // Track for session summary
      this.newSellerMappings.push({ seller: sellerName, code: sellerCode })
      
      // Save to mappings service (IndexedDB)
      await mappingsService.addSellerAlias({
        seller_name: sellerName,
        seller_alias: sellerCode,
        has_package_insert: false
      })
      
      console.log(`💾 Saved new seller mapping: ${sellerName} → ${sellerCode}`)
      
    } catch (error) {
      console.error(`❌ Failed to save seller mapping ${sellerName} → ${sellerCode}:`, error)
      // Continue processing even if save fails - the mapping is still available in memory for this session
    }
  }

  /**
   * Get all existing codes including session-generated ones to prevent duplicates
   * Special handling for PPR/IFZ which are the same seller and both use "S"
   */
  private getAllExistingCodes(): Set<string> {
    const existingCodes = new Set<string>()
    
    // Add codes from loaded seller aliases (excluding empty codes)
    // Special case: Don't count "S" as duplicate for PPR/IFZ since they're the same seller
    const codeUsage = new Map<string, string[]>()
    
    Object.entries(SELLER_ALIASES).forEach(([seller, code]) => {
      if (code && code.trim() !== '') {
        const upperCode = code.toUpperCase()
        if (!codeUsage.has(upperCode)) {
          codeUsage.set(upperCode, [])
        }
        codeUsage.get(upperCode)!.push(seller)
      }
    })
    
    // Add codes to existing set, but handle PPR/IFZ special case
    codeUsage.forEach((sellers, code) => {
      // Special case: PPR and IFZ are the same seller, so "S" is not truly duplicate
      if (code === 'S' && sellers.includes('PPR') && sellers.includes('IFZ') && sellers.length === 2) {
        existingCodes.add(code) // Still reserve the code, but don't treat as conflict
      } else if (sellers.length === 1 || (code === 'S' && (sellers.includes('PPR') || sellers.includes('IFZ')))) {
        existingCodes.add(code) // Normal case or single PPR/IFZ
      } else {
        // True duplicates - add to existing codes to prevent further conflicts
        existingCodes.add(code)
      }
    })
    
    // Add codes generated in this session
    this.sessionGeneratedCodes.forEach(code => {
      existingCodes.add(code.toUpperCase())
    })
    
    return existingCodes
  }

  /**
   * Generate unique 2-letter seller code using smart hybrid system with comprehensive duplicate prevention
   */
  private generateUniqueSellerCode(seller: string): string {
    if (seller.length < 1) return this.findUniqueCodeWithFallback('XX')
    if (seller.length === 1) return this.findUniqueCodeWithFallback(seller.toUpperCase() + 'X')
    
    const existingCodes = this.getAllExistingCodes()
    const sellerUpper = seller.toUpperCase()
    
    console.log(`🔍 Generating code for seller: ${seller}`)
    console.log(`📋 Existing codes (${existingCodes.size}):`, Array.from(existingCodes).sort().join(', '))
    
    // Generation Rules (in priority order):
    const strategies = [
      // 1. First + Last letter (preferred method)
      { name: 'First+Last', generate: () => sellerUpper[0] + sellerUpper[sellerUpper.length - 1] },
      
      // 2. First + Second letter
      { name: 'First+Second', generate: () => sellerUpper.substring(0, 2) },
      
      // 3. Second + Last letter (if available)
      { name: 'Second+Last', generate: () => sellerUpper.length > 2 ? sellerUpper[1] + sellerUpper[sellerUpper.length - 1] : null },
      
      // 4. First letter + consonants/vowels pattern
      { name: 'Consonant Pattern', generate: () => {
        const consonants = sellerUpper.match(/[BCDFGHJKLMNPQRSTVWXYZ]/g) || []
        const vowels = sellerUpper.match(/[AEIOU]/g) || []
        
        if (consonants.length >= 2) {
          return consonants[0] + consonants[1]
        } else if (consonants.length === 1 && vowels.length >= 1) {
          return consonants[0] + vowels[0]
        }
        return null
      }},
      
      // 5. Try all letter combinations systematically
      { name: 'Systematic Search', generate: () => {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        // Prioritize combinations with seller's first letter
        const firstLetter = sellerUpper[0]
        
        // Try first letter + all other letters
        for (const letter of alphabet) {
          const code = firstLetter + letter
          if (!existingCodes.has(code)) {
            return code
          }
        }
        
        // Try all combinations starting with seller's letters
        for (const char of sellerUpper) {
          for (const letter of alphabet) {
            const code = char + letter
            if (!existingCodes.has(code)) {
              return code
            }
          }
        }
        
        return null
      }},
      
      // 6. Numbered codes (using letters to avoid confusion with numbers in P.Order)
      { name: 'Alphanumeric', generate: () => {
        const firstLetter = sellerUpper[0]
        const numbers = '0123456789'
        
        for (const num of numbers) {
          const code = firstLetter + num
          if (!existingCodes.has(code)) {
            return code
          }
        }
        return null
      }},
      
      // 7. Full letter search (AA-ZZ: 676 combinations)
      { name: 'Full Letter Search', generate: () => {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        
        for (const first of alphabet) {
          for (const second of alphabet) {
            const code = first + second
            if (!existingCodes.has(code)) {
              return code
            }
          }
        }
        return null
      }},
      
      // 8. Full alphanumeric search (A0-Z9, 0A-9Z, 00-99: 620 combinations)
      { name: 'Full Alphanumeric Search', generate: () => {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        const numbers = '0123456789'
        
        // Try letter + number (A0-Z9: 260 combinations)
        for (const letter of letters) {
          for (const num of numbers) {
            const code = letter + num
            if (!existingCodes.has(code)) {
              return code
            }
          }
        }
        
        // Try number + letter (0A-9Z: 260 combinations)
        for (const num of numbers) {
          for (const letter of letters) {
            const code = num + letter
            if (!existingCodes.has(code)) {
              return code
            }
          }
        }
        
        // Try number + number (00-99: 100 combinations)
        for (const first of numbers) {
          for (const second of numbers) {
            const code = first + second
            if (!existingCodes.has(code)) {
              return code
            }
          }
        }
        
        return null
      }},
      
      // 9. System exhaustion handler
      { name: 'Exhaustion Handler', generate: () => {
        const totalCapacity = 1296 // 26² + 26*10 + 10*26 + 10²
        console.error(`🚨 CRITICAL: System approaching exhaustion!`)
        console.error(`📊 Current usage: ${existingCodes.size}/${totalCapacity} possible codes`)
        console.error(`🔍 Seller: ${seller}`)
        
        if (existingCodes.size >= totalCapacity) {
          console.error(`💥 SYSTEM EXHAUSTED: All ${totalCapacity} possible 2-character codes are in use!`)
          throw new Error(`CRITICAL: Seller code system exhausted. Cannot generate unique code for seller '${seller}'. System has reached maximum capacity of ${totalCapacity} unique sellers. Manual intervention required.`)
        }
        
        // This should never be reached if the full search above works correctly
        throw new Error(`CRITICAL: Code generation failed unexpectedly for seller '${seller}'. This indicates a bug in the search algorithm.`)
      }}
    ]
    
    // Try each strategy until we find a unique code
    for (const strategy of strategies) {
      const code = strategy.generate()
      if (code && code.length === 2 && !existingCodes.has(code)) {
        console.log(`✅ Generated code using ${strategy.name}: ${seller} → ${code}`)
        
        // Track this code to prevent future duplicates
        this.sessionGeneratedCodes.add(code)
        this.newSellerMappings.push({ seller, code })
        
        return code
      }
    }
    
    // This should never be reached with the comprehensive search above
    console.error(`❌ CRITICAL: All generation strategies failed for seller: ${seller}`)
    console.error(`📊 System status: ${existingCodes.size} codes in use`)
    return this.findUniqueCodeWithFallback('XX')
  }

  /**
   * Find a unique code with comprehensive safe fallback system
   */
  private findUniqueCodeWithFallback(baseCode: string): string {
    const existingCodes = this.getAllExistingCodes()
    
    console.log(`🔍 Fallback search for base code: ${baseCode}`)
    
    // Try the requested base code first
    if (!existingCodes.has(baseCode)) {
      this.sessionGeneratedCodes.add(baseCode)
      console.log(`✅ Fallback success: Using base code ${baseCode}`)
      return baseCode
    }
    
    // Priority queue of safe fallback codes (in order of preference)
    const letterFallbacks = [
      'XX', 'ZZ', 'XZ', 'ZX', 'YY', 'WW', 'VV', 'UU', 'TT', 'SS', 
      'RR', 'QQ', 'PP', 'OO', 'NN', 'MM', 'LL', 'KK', 'JJ', 'II', 
      'HH', 'GG', 'FF', 'EE', 'DD', 'CC', 'BB', 'AA'
    ]
    
    // Try letter fallbacks first
    for (const candidate of letterFallbacks) {
      if (!existingCodes.has(candidate)) {
        this.sessionGeneratedCodes.add(candidate)
        console.log(`✅ Fallback success: Using letter code ${candidate}`)
        return candidate
      }
    }
    
    // Try alphanumeric fallbacks (letter + number)
    const alphanumericFallbacks = [
      'X0', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X8', 'X9',
      'Z0', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7', 'Z8', 'Z9',
      'Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6', 'Y7', 'Y8', 'Y9'
    ]
    
    for (const candidate of alphanumericFallbacks) {
      if (!existingCodes.has(candidate)) {
        this.sessionGeneratedCodes.add(candidate)
        console.log(`✅ Fallback success: Using alphanumeric code ${candidate}`)
        return candidate
      }
    }
    
    // Try reverse alphanumeric fallbacks (number + letter)
    const reverseAlphanumericFallbacks = [
      '0X', '1X', '2X', '3X', '4X', '5X', '6X', '7X', '8X', '9X',
      '0Z', '1Z', '2Z', '3Z', '4Z', '5Z', '6Z', '7Z', '8Z', '9Z',
      '0Y', '1Y', '2Y', '3Y', '4Y', '5Y', '6Y', '7Y', '8Y', '9Y'
    ]
    
    for (const candidate of reverseAlphanumericFallbacks) {
      if (!existingCodes.has(candidate)) {
        this.sessionGeneratedCodes.add(candidate)
        console.log(`✅ Fallback success: Using reverse alphanumeric code ${candidate}`)
        return candidate
      }
    }
    
    // Try numeric fallbacks as last resort
    const numericFallbacks = [
      '99', '98', '97', '96', '95', '00', '01', '02', '03', '04'
    ]
    
    for (const candidate of numericFallbacks) {
      if (!existingCodes.has(candidate)) {
        this.sessionGeneratedCodes.add(candidate)
        console.log(`✅ Fallback success: Using numeric code ${candidate}`)
        return candidate
      }
    }
    
    // If even all fallbacks are exhausted, the system is at capacity
    const totalCapacity = 1296
    console.error(`🚨 CRITICAL: All fallback codes exhausted!`)
    console.error(`📊 System usage: ${existingCodes.size}/${totalCapacity} codes`)
    
    throw new Error(`CRITICAL: Cannot generate any unique seller code. System may be at maximum capacity. Total existing codes: ${existingCodes.size}. This requires manual intervention to resolve.`)
  }

  /**
   * Get color code from color name
   */
  private getColorCode(color: string): string {
    return COLOR_CODES[color] || color.charAt(0).toUpperCase()
  }

  /**
   * Check if order is eligible for P.Order# generation
   */
  private isEligibleForPOrder(order: OrderRow): { eligible: boolean; reason?: string } {
    // Check if it's a sticker order
    if (order['Product Type'] === 'Stickers') {
      return {
        eligible: false,
        reason: 'Stickers are excluded from P.Order# generation'
      }
    }

    // Check if it already has a P.Order# (from previous processing)
    if (order['P. Order #'] && order['P. Order #'].trim() !== '') {
      return {
        eligible: false,
        reason: 'Order already has P.Order# assigned'
      }
    }

    return { eligible: true }
  }

  /**
   * Group orders by original order number and seller
   */
  private async groupOrders(orders: OrderRow[]): Promise<OrderGroup[]> {
    const groups: Map<string, OrderGroup> = new Map()

    for (const order of orders) {
      const originalOrderNumber = this.extractOriginalOrderNumber(order['Order #'])
      const groupKey = `${order.Seller}-${originalOrderNumber}`
      
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          originalOrderNumber,
          seller: order.Seller,
          sellerAlias: await this.getSellerAlias(order.Seller),
          items: [],
          nonStickerItems: [],
          hfchItems: [],  // Initialize HFCH items array
          totalItems: 0,
          totalHfchItems: 0,  // Initialize HFCH items count
          supplier: order.Supplier
        })
      }

      const group = groups.get(groupKey)!
      group.items.push(order)
      
      // Filter out stickers for item counting
      if (order['Product Type'] !== 'Stickers') {
        group.nonStickerItems.push(order)
        
        // Track HFCH items separately
        if (order.Supplier === 'HFCH') {
          group.hfchItems.push(order)
        }
      }
    }

    // Calculate total items (excluding stickers)
    for (const group of groups.values()) {
      group.totalItems = group.nonStickerItems.length
      group.totalHfchItems = group.hfchItems.length
    }

    return Array.from(groups.values())
  }

  /**
   * Sort groups for global order counting
   */
  private sortGroupsForCounting(groups: OrderGroup[]): OrderGroup[] {
    return groups.sort((a, b) => {
      // Extract seller codes (numbers before first dash)
      const aSellerCode = parseInt(a.originalOrderNumber.split('-')[0])
      const bSellerCode = parseInt(b.originalOrderNumber.split('-')[0])

      // First sort by seller code numerically
      if (aSellerCode !== bSellerCode) {
        return aSellerCode - bSellerCode
      }

      // If seller codes are same, compare the full order numbers as strings
      // This will naturally handle -S1, -S2 suffixes in correct order
      return a.originalOrderNumber.localeCompare(b.originalOrderNumber, undefined, { numeric: true })
    })
  }

  /**
   * Generate P.Order# for a single item
   */
  private generatePOrderNumber(
    sellerAlias: string,
    orderCount: number,
    itemCount: number,
    totalItems: number,
    euSize: string,
    colorCode: string,
    supplier: string
  ): string {
    // PECH supplier logic
    if (supplier === 'PECH') {
      // Special handling for YWV seller (empty code) with PECH - format: P0821-32-1-2-37B
      if (!sellerAlias || sellerAlias.trim() === '') {
        return `P${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
      }
      // PECH with normal seller - format: PGB-0821-2-1-2-40.5W
      return `P${sellerAlias}-${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
    }
    
    // Non-PECH suppliers (original logic)
    // Special handling for YWV seller (empty code) - format: 0821-32-1-2-37B
    if (!sellerAlias || sellerAlias.trim() === '') {
      return `${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
    }
    return `${sellerAlias}-${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
  }

  /**
   * Categorize orders into PECH, HFCH-related, and others
   */
   private async categorizeOrders(orders: OrderRow[]): Promise<OrderCategories> {
    const orderGroups = await this.groupOrders(orders)
    const categories: OrderCategories = {
      pechOrders: [],
      hfchRelatedOrders: [],
      otherOrders: []
    }

    orderGroups.forEach(group => {
      // Check if any item in the group has PECH supplier
      const hasPech = group.items.some(item => item.Supplier === 'PECH')
      // Check if any item in the group has HFCH supplier
      const hasHfch = group.items.some(item => item.Supplier === 'HFCH')

      if (hasPech) {
        categories.pechOrders.push(group)
      } else if (hasHfch) {
        categories.hfchRelatedOrders.push(group)
      } else {
        categories.otherOrders.push(group)
      }
    })

    return categories
  }

  /**
   * Sort orders within each category
   */
  private sortOrdersInCategory(groups: OrderGroup[], bySupplier: boolean = false): OrderGroup[] {
    return groups.sort((a, b) => {
      if (bySupplier) {
        // For other orders, sort alphabetically by supplier
        if (a.supplier !== b.supplier) {
          return a.supplier.localeCompare(b.supplier)
        }
      }

      // Extract seller codes (numbers before first dash)
      const aSellerCode = parseInt(a.originalOrderNumber.split('-')[0])
      const bSellerCode = parseInt(b.originalOrderNumber.split('-')[0])

      // First sort by seller code numerically
      if (aSellerCode !== bSellerCode) {
        return aSellerCode - bSellerCode
      }

      // If seller codes are same, compare the full order numbers as strings
      return a.originalOrderNumber.localeCompare(b.originalOrderNumber, undefined, { numeric: true })
    })
  }

  /**
   * Process a single order item and generate its P.Order#
   */
  private async processOrderItem(
    order: OrderRow,
    group: OrderGroup,
    currentOrderCount: number,
    hfchItemIndex: number  // Track HFCH item index separately
  ): Promise<ProcessedOrder> {
    // For PECH orders, use total non-sticker items
    if (order.Supplier === 'PECH') {
      const itemCount = group.nonStickerItems.indexOf(order) + 1
      const totalItems = group.totalItems
      const colorCode = this.getColorCode(order.Color)
      
      return {
        originalOrder: order,
        pOrderNumber: this.generatePOrderNumber(
          group.sellerAlias,
          currentOrderCount,
          itemCount,
          totalItems,
          order['Eu SIZE'],
          colorCode,
          order.Supplier
        ),
        orderCount: currentOrderCount,
        itemCount,
        totalItems,
        sellerAlias: group.sellerAlias,
        colorCode,
        dateCode: this.dateCode,
        eligibleForPOrder: true
      }
    }
    
    // For HFCH items, use HFCH-only counts
    if (order.Supplier === 'HFCH') {
      const itemCount = hfchItemIndex + 1
      const totalItems = group.totalHfchItems
      const colorCode = this.getColorCode(order.Color)
      
      return {
        originalOrder: order,
                pOrderNumber: this.generatePOrderNumber(
          group.sellerAlias,
          currentOrderCount,
          itemCount,
          totalItems,
          order['Eu SIZE'],
          colorCode,
          order.Supplier
        ),
        orderCount: currentOrderCount,
        itemCount,
        totalItems,
        sellerAlias: group.sellerAlias,
        colorCode,
        dateCode: this.dateCode,
        eligibleForPOrder: true
      }
    }

    // For non-PECH/HFCH items, use original order number
    return {
      originalOrder: order,
      pOrderNumber: order['Order #'],
      eligibleForPOrder: true,
      sellerAlias: await this.getSellerAlias(order.Seller),
      colorCode: this.getColorCode(order.Color),
      dateCode: this.dateCode
    }
  }

  /**
   * Analyze seller codes and report what will be generated
   */
  private analyzeSellerCodes(orders: OrderRow[]): { 
    existing: Array<{seller: string, code: string}>,
    newGenerations: Array<{seller: string, code: string, strategy: string}>
  } {
    const uniqueSellers = Array.from(new Set(orders.map(order => order.Seller?.trim()).filter(Boolean)))
    const existing: Array<{seller: string, code: string}> = []
    const newGenerations: Array<{seller: string, code: string, strategy: string}> = []
    
    const existingCodes = this.getAllExistingCodes()
    
    uniqueSellers.forEach(seller => {
      if (SELLER_ALIASES.hasOwnProperty(seller)) {
        existing.push({ seller, code: SELLER_ALIASES[seller] || '(empty)' })
      } else {
        // Simulate code generation to report what will be generated
        const sellerUpper = seller.toUpperCase()
        const strategies = [
          { name: 'First+Last', code: () => sellerUpper[0] + sellerUpper[sellerUpper.length - 1] },
          { name: 'First+Second', code: () => sellerUpper.substring(0, 2) },
          { name: 'Second+Last', code: () => sellerUpper.length > 2 ? sellerUpper[1] + sellerUpper[sellerUpper.length - 1] : null },
          { name: 'Consonant Pattern', code: () => {
            const consonants = sellerUpper.match(/[BCDFGHJKLMNPQRSTVWXYZ]/g) || []
            const vowels = sellerUpper.match(/[AEIOU]/g) || []
            if (consonants.length >= 2) return consonants[0] + consonants[1]
            if (consonants.length === 1 && vowels.length >= 1) return consonants[0] + vowels[0]
            return null
          }},
          { name: 'Numbered', code: () => {
            const firstLetter = sellerUpper[0]
            for (let i = 1; i <= 99; i++) {
              const code = firstLetter + i.toString()
              if (!existingCodes.has(code)) return code
            }
            return null
          }},
          { name: 'Double Letter', code: () => sellerUpper[0] + sellerUpper[0] }
        ]
        
        for (const strategy of strategies) {
          const code = strategy.code()
          if (code && code.length === 2 && !existingCodes.has(code)) {
            newGenerations.push({ seller, code, strategy: strategy.name })
            existingCodes.add(code) // Prevent conflicts within this analysis
            break
          }
        }
      }
    })
    
    return { existing, newGenerations }
  }

  /**
   * Persist newly generated seller codes to storage
   */
  private async persistNewSellerCodes(): Promise<void> {
    if (this.newSellerMappings.length === 0) {
      return
    }

    try {
      console.log(`💾 Persisting ${this.newSellerMappings.length} new seller codes...`)
      
      // Add each new seller mapping to the mappings service
      for (const mapping of this.newSellerMappings) {
        await mappingsService.addSellerAlias(mapping.seller, mapping.code, false)
        console.log(`✅ Persisted: ${mapping.seller} → ${mapping.code}`)
      }
      
      // Update the local SELLER_ALIASES cache
      this.newSellerMappings.forEach(mapping => {
        SELLER_ALIASES[mapping.seller] = mapping.code
      })
      
      console.log('💾 All new seller codes persisted successfully')
    } catch (error) {
      console.error('❌ Error persisting new seller codes:', error)
      // Continue processing even if persistence fails
    }
  }

  /**
   * Get system capacity status and warnings
   */
  public getSystemCapacityStatus(): {
    totalCapacity: number
    usedCodes: number
    availableCodes: number
    usagePercentage: number
    warningLevel: 'safe' | 'caution' | 'warning' | 'critical'
    message: string
  } {
    const existingCodes = this.getAllExistingCodes()
    const totalCapacity = 1296 // 26² + 26*10 + 10*26 + 10²
    const usedCodes = existingCodes.size
    const availableCodes = totalCapacity - usedCodes
    const usagePercentage = (usedCodes / totalCapacity) * 100
    
    let warningLevel: 'safe' | 'caution' | 'warning' | 'critical'
    let message: string
    
    if (usagePercentage < 50) {
      warningLevel = 'safe'
      message = 'System capacity is healthy'
    } else if (usagePercentage < 75) {
      warningLevel = 'caution'
      message = 'System usage is moderate - monitor growth'
    } else if (usagePercentage < 90) {
      warningLevel = 'warning'
      message = 'System usage is high - consider cleanup or expansion planning'
    } else {
      warningLevel = 'critical'
      message = 'System usage is critical - immediate attention required'
    }
    
    return {
      totalCapacity,
      usedCodes,
      availableCodes,
      usagePercentage: Math.round(usagePercentage * 100) / 100,
      warningLevel,
      message
    }
  }

  /**
   * Get summary of newly generated codes for reporting
   */
  public getNewSellerCodesSummary(): string {
    const capacityStatus = this.getSystemCapacityStatus()
    
    const summary = []
    
    if (this.newSellerMappings.length > 0) {
      summary.push(`🔄 Generated ${this.newSellerMappings.length} new seller code(s):`)
      summary.push(...this.newSellerMappings.map(mapping => `  • ${mapping.seller} → ${mapping.code}`))
      summary.push('')
      summary.push('These codes have been saved and will be used consistently for future orders.')
      summary.push('')
    }
    
    // Add capacity status
    summary.push(`📊 System Capacity Status:`)
    summary.push(`  • Used: ${capacityStatus.usedCodes}/${capacityStatus.totalCapacity} codes (${capacityStatus.usagePercentage}%)`)
    summary.push(`  • Available: ${capacityStatus.availableCodes} codes remaining`)
    summary.push(`  • Status: ${capacityStatus.message}`)
    
    if (capacityStatus.warningLevel !== 'safe') {
      summary.push('')
      summary.push(`⚠️ Warning Level: ${capacityStatus.warningLevel.toUpperCase()}`)
    }
    
    return summary.join('\n')
  }

  /**
   * Main processing method
   */
  public async processOrders(orders: OrderRow[]): Promise<POrderGenerationResult> {
    const processedOrders: ProcessedOrder[] = []
    const validOrders: ProcessedOrder[] = []
    const skippedOrders: ProcessedOrder[] = []
    const errors: string[] = []

    try {
      // Load seller aliases first
      await this.loadSellerAliases()
      
      // Analyze seller codes and report what will be generated
      const analysis = this.analyzeSellerCodes(orders)
      
      if (analysis.existing.length > 0) {
        console.log('📋 Existing seller mappings:')
        analysis.existing.forEach(({ seller, code }) => 
          console.log(`  ${seller} → ${code === '(empty)' ? '(no prefix)' : code}`)
        )
      }
      
      if (analysis.newGenerations.length > 0) {
        console.log('🔄 New seller codes to be generated:')
        analysis.newGenerations.forEach(({ seller, code, strategy }) => 
          console.log(`  ${seller} → ${code} (${strategy})`)
        )
      }
      
      // Check and warn about system capacity
      const capacityStatus = this.getSystemCapacityStatus()
      if (capacityStatus.warningLevel !== 'safe') {
        console.warn(`⚠️ System Capacity ${capacityStatus.warningLevel.toUpperCase()}: ${capacityStatus.usagePercentage}% used (${capacityStatus.usedCodes}/${capacityStatus.totalCapacity})`)
        console.warn(`📊 ${capacityStatus.message}`)
      }
      
      // Note: We no longer validate all sellers upfront and stop processing
      // Instead, we let individual orders fail validation during processing
      // This allows the validation system to show specific issues per order
      // Step 1: Categorize orders
      const categories = await this.categorizeOrders(orders)
      
      // Step 2: Sort each category
      const sortedPechOrders = this.sortOrdersInCategory(categories.pechOrders)
      const sortedHfchOrders = this.sortOrdersInCategory(categories.hfchRelatedOrders)
      const sortedOtherOrders = this.sortOrdersInCategory(categories.otherOrders, true)

      // Step 3: Combine all sorted orders in the correct sequence
      const sortedGroups = [
        ...sortedPechOrders,
        ...sortedHfchOrders,
        ...sortedOtherOrders
      ]

      // Step 4: Assign global order counts and generate P.Order#s
      let globalOrderCount = 1

      for (const group of sortedGroups) {
        const currentOrderCount = globalOrderCount++
        let hfchItemIndex = 0  // Track HFCH items separately
        
        // Process each non-sticker item in the group
        for (const order of group.nonStickerItems) {
          const processedOrder = await this.processOrderItem(
            order, 
            group, 
            currentOrderCount,
            order.Supplier === 'HFCH' ? hfchItemIndex++ : 0
          )
          processedOrders.push(processedOrder)
          validOrders.push(processedOrder)
        }

        // Process sticker items (no P.Order# but still track them)
        const stickerItems = group.items.filter(item => item['Product Type'] === 'Stickers')
        for (const order of stickerItems) {
          const processedOrder: ProcessedOrder = {
            originalOrder: order,
            eligibleForPOrder: false,
            skipReason: 'Sticker items are not counted in P.Order# generation'
          }
          processedOrders.push(processedOrder)
          skippedOrders.push(processedOrder)
        }
      }

      // Step 5: Process any remaining orders that were not eligible
      const processedOrderSet = new Set(processedOrders.map(p => p.originalOrder))
      
      for (const order of orders) {
        if (!processedOrderSet.has(order)) {
          const eligibility = this.isEligibleForPOrder(order)
          const processedOrder: ProcessedOrder = {
            originalOrder: order,
            eligibleForPOrder: false,
            skipReason: eligibility.reason || 'Order not processed'
          }
          processedOrders.push(processedOrder)
          skippedOrders.push(processedOrder)
        }
      }

    } catch (error) {
      errors.push(`P.Order# generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }

    // Persist any newly generated seller codes
    try {
      await this.persistNewSellerCodes()
    } catch (persistError) {
      console.error('Warning: Failed to persist new seller codes:', persistError)
      // Don't add to errors array as this doesn't affect P.Order generation
    }

    return {
      processedOrders,
      validOrders,
      skippedOrders,
      stats: {
        totalOrders: orders.length,
        eligibleOrders: validOrders.length,
        skippedOrders: skippedOrders.length,
        generatedPOrders: validOrders.length
      },
      errors
    }
  }

  /**
   * Export results to CSV format
   */
  public exportToCsv(result: POrderGenerationResult): string {
    const headers = [
      'Original Order #',
      'Supplier',
      'Seller',
      'Product Type',
      'EU SIZE',
      'Color',
      'P.Order#',
      'Order Count',
      'Item Count',
      'Total Items',
      'Eligible',
      'Skip Reason'
    ]

    const rows = result.processedOrders.map(order => [
      order.originalOrder['Order #'],
      order.originalOrder.Supplier,
      order.originalOrder.Seller,
      order.originalOrder['Product Type'],
      order.originalOrder['Eu SIZE'],
      order.originalOrder.Color,
      order.pOrderNumber || '',
      order.orderCount?.toString() || '',
      order.itemCount?.toString() || '',
      order.totalItems?.toString() || '',
      order.eligibleForPOrder ? 'Yes' : 'No',
      order.skipReason || ''
    ])

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
  }

  /**
   * Get statistics summary with capacity monitoring
   */
  public getStatsSummary(result: POrderGenerationResult): string {
    const { stats } = result
    const capacityStatus = this.getSystemCapacityStatus()
    const newCodesInfo = this.newSellerMappings.length > 0 
      ? `\n- New Seller Codes Generated: ${this.newSellerMappings.length}` 
      : ''
    
    return `
P.Order# Generation Summary:
- Total Orders: ${stats.totalOrders}
- Eligible Orders: ${stats.eligibleOrders}
- Generated P.Order#s: ${stats.generatedPOrders}
- Skipped Orders: ${stats.skippedOrders}
- Success Rate: ${((stats.generatedPOrders / stats.totalOrders) * 100).toFixed(1)}%${newCodesInfo}
- Processing Date: ${this.selectedDate.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    timeZone: 'Asia/Manila'
  })}
- Date Code: ${this.dateCode}

System Capacity Status:
- Seller Codes Used: ${capacityStatus.usedCodes}/${capacityStatus.totalCapacity} (${capacityStatus.usagePercentage}%)
- Available Codes: ${capacityStatus.availableCodes}
- Status: ${capacityStatus.message}${capacityStatus.warningLevel !== 'safe' ? ` ⚠️ ${capacityStatus.warningLevel.toUpperCase()}` : ' ✅'}
    `.trim()
  }
} 