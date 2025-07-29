import { OrderRow } from '@/components/features/orders/CsvUploader'

// Seller alias mapping as per documentation
const SELLER_ALIASES: Record<string, string> = {
  'OFS': 'OF',
  'RAW': 'RW', 
  'LLA': 'LA',
  'SKT': 'SK',
  'ROB': 'PGB',
  'PPR': 'S'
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

const SUPPLIER_PRIORITY = ['HUCH', 'LICH', 'MCCH']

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

  constructor(selectedDate: Date, startingCounters: Record<string, number> = {}) {
    this.selectedDate = selectedDate
    this.dateCode = this.formatDateCode(selectedDate)
    this.startingCounters = startingCounters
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
   * Get seller alias from seller name
   */
  private getSellerAlias(seller: string): string {
    return SELLER_ALIASES[seller] || seller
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
        // For other orders, first sort by supplier priority
        const aSupplierIndex = SUPPLIER_PRIORITY.indexOf(a.supplier)
        const bSupplierIndex = SUPPLIER_PRIORITY.indexOf(b.supplier)
        
        if (aSupplierIndex !== bSupplierIndex) {
          return aSupplierIndex - bSupplierIndex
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
   * Main processing method
   */
  public processOrders(orders: OrderRow[]): POrderGenerationResult {
    const processedOrders: ProcessedOrder[] = []
    const validOrders: ProcessedOrder[] = []
    const skippedOrders: ProcessedOrder[] = []
    const errors: string[] = []

    try {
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