import { OrderRow } from '@/components/features/orders/CsvUploader'
import { mappingsService } from '@/lib/storage/mappings'

// Seller aliases will be loaded dynamically from storage/data/mappings/seller-aliases.json
let SELLER_ALIASES: Record<string, string> = {}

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
const ELIGIBLE_SUPPLIERS = ['HFCH', 'PECH']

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
      
      // Check if seller has mapping
      if (!SELLER_ALIASES[seller.trim()]) {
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
  private getSellerAlias(seller: string): string {
    const sellerKey = seller?.trim()
    if (!sellerKey) return 'UNKNOWN'
    
    // Check if seller exists in existing mappings
    if (SELLER_ALIASES.hasOwnProperty(sellerKey)) {
      return SELLER_ALIASES[sellerKey] // This can be empty string for YWV
    }
    
    // Generate unique code for new seller
    const generatedCode = this.generateUniqueSellerCode(sellerKey)
    
    // Store the generated code for consistency within this processing session
    SELLER_ALIASES[sellerKey] = generatedCode
    
    console.log(`🔄 Generated new seller code: ${sellerKey} → ${generatedCode}`)
    return generatedCode
  }

  /**
   * Generate unique 2-letter seller code using smart hybrid system
   */
  private generateUniqueSellerCode(seller: string): string {
    if (seller.length < 2) return seller.toUpperCase().padEnd(2, 'X')
    
    const existingCodes = new Set(Object.values(SELLER_ALIASES).filter(code => code !== ''))
    const sellerUpper = seller.toUpperCase()
    
    // Generation Rules (in priority order):
    const strategies = [
      // 1. First + Last letter (YWV→YV, RAU→RU, IAW→IW)
      () => sellerUpper[0] + sellerUpper[sellerUpper.length - 1],
      
      // 2. First + Second letter
      () => sellerUpper.substring(0, 2),
      
      // 3. Second + Last letter
      () => sellerUpper[1] + sellerUpper[sellerUpper.length - 1],
      
      // 4. First letter + numbers as last resort
      () => {
        const firstLetter = sellerUpper[0]
        for (let i = 1; i <= 99; i++) {
          const code = firstLetter + i.toString().padStart(1, '0')
          if (!existingCodes.has(code)) return code
        }
        return 'XX' // Ultimate fallback
      }
    ]
    
    // Try each strategy until we find a unique code
    for (const strategy of strategies) {
      const code = strategy()
      if (!existingCodes.has(code)) {
        return code
      }
    }
    
    // Ultimate fallback (should never reach here)
    return 'XX'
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
  private groupOrders(orders: OrderRow[]): OrderGroup[] {
    const groups: Map<string, OrderGroup> = new Map()

    orders.forEach(order => {
      const originalOrderNumber = this.extractOriginalOrderNumber(order['Order #'])
      const groupKey = `${order.Seller}-${originalOrderNumber}`
      
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          originalOrderNumber,
          seller: order.Seller,
          sellerAlias: this.getSellerAlias(order.Seller),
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
    })

    // Calculate total items (excluding stickers)
    groups.forEach(group => {
      group.totalItems = group.nonStickerItems.length
      group.totalHfchItems = group.hfchItems.length
    })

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
    colorCode: string
  ): string {
    // If seller alias is empty, skip the seller prefix and dash
    if (!sellerAlias || sellerAlias.trim() === '') {
      return `${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
    }
    return `${sellerAlias}-${this.dateCode}-${orderCount}-${itemCount}-${totalItems}-${euSize}${colorCode}`
  }

  /**
   * Categorize orders into PECH, HFCH-related, and others
   */
  private categorizeOrders(orders: OrderRow[]): OrderCategories {
    const orderGroups = this.groupOrders(orders)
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
  private processOrderItem(
    order: OrderRow,
    group: OrderGroup,
    currentOrderCount: number,
    hfchItemIndex: number  // Track HFCH item index separately
  ): ProcessedOrder {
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
          colorCode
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
          colorCode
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
      sellerAlias: this.getSellerAlias(order.Seller),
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
    const uniqueSellers = [...new Set(orders.map(order => order.Seller?.trim()).filter(Boolean))]
    const existing: Array<{seller: string, code: string}> = []
    const newGenerations: Array<{seller: string, code: string, strategy: string}> = []
    
    const existingCodes = new Set(Object.values(SELLER_ALIASES).filter(code => code !== ''))
    
    uniqueSellers.forEach(seller => {
      if (SELLER_ALIASES.hasOwnProperty(seller)) {
        existing.push({ seller, code: SELLER_ALIASES[seller] || '(empty)' })
      } else {
        // Simulate code generation to report what will be generated
        const sellerUpper = seller.toUpperCase()
        const strategies = [
          { name: 'First+Last', code: () => sellerUpper[0] + sellerUpper[sellerUpper.length - 1] },
          { name: 'First+Second', code: () => sellerUpper.substring(0, 2) },
          { name: 'Second+Last', code: () => sellerUpper[1] + sellerUpper[sellerUpper.length - 1] },
          { name: 'Numbered', code: () => {
            const firstLetter = sellerUpper[0]
            for (let i = 1; i <= 99; i++) {
              const code = firstLetter + i.toString()
              if (!existingCodes.has(code)) return code
            }
            return 'XX'
          }}
        ]
        
        for (const strategy of strategies) {
          const code = strategy.code()
          if (!existingCodes.has(code)) {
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
      
      // Note: We no longer validate all sellers upfront and stop processing
      // Instead, we let individual orders fail validation during processing
      // This allows the validation system to show specific issues per order
      // Step 1: Categorize orders
      const categories = this.categorizeOrders(orders)
      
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

      sortedGroups.forEach(group => {
        const currentOrderCount = globalOrderCount++
        let hfchItemIndex = 0  // Track HFCH items separately
        
        // Process each non-sticker item in the group
        group.nonStickerItems.forEach(order => {
          const processedOrder = this.processOrderItem(
            order, 
            group, 
            currentOrderCount,
            order.Supplier === 'HFCH' ? hfchItemIndex++ : 0
          )
          processedOrders.push(processedOrder)
          validOrders.push(processedOrder)
        })

        // Process sticker items (no P.Order# but still track them)
        group.items
          .filter(item => item['Product Type'] === 'Stickers')
          .forEach(order => {
            const processedOrder: ProcessedOrder = {
              originalOrder: order,
              eligibleForPOrder: false,
              skipReason: 'Sticker items are not counted in P.Order# generation'
            }
            processedOrders.push(processedOrder)
            skippedOrders.push(processedOrder)
          })
      })

      // Step 5: Process any remaining orders that were not eligible
      const processedOrderSet = new Set(processedOrders.map(p => p.originalOrder))
      
      orders.forEach(order => {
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
      })

    } catch (error) {
      errors.push(`P.Order# generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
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
   * Get statistics summary
   */
  public getStatsSummary(result: POrderGenerationResult): string {
    const { stats } = result
    
    return `
P.Order# Generation Summary:
- Total Orders: ${stats.totalOrders}
- Eligible Orders: ${stats.eligibleOrders}
- Generated P.Order#s: ${stats.generatedPOrders}
- Skipped Orders: ${stats.skippedOrders}
- Success Rate: ${((stats.generatedPOrders / stats.totalOrders) * 100).toFixed(1)}%
- Processing Date: ${this.selectedDate.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric',
    timeZone: 'Asia/Manila'
  })}
- Date Code: ${this.dateCode}
    `.trim()
  }
} 