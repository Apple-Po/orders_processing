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
  totalItems: number
  supplier: string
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
    // Check supplier
    if (!ELIGIBLE_SUPPLIERS.includes(order.Supplier)) {
      return {
        eligible: false,
        reason: `Supplier "${order.Supplier}" not eligible (only HFCH and PECH)`
      }
    }

    // Check if seller has alias mapping
    if (!SELLER_ALIASES[order.Seller]) {
      return {
        eligible: false,
        reason: `Seller "${order.Seller}" not found in alias mapping`
      }
    }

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
          totalItems: 0,
          supplier: order.Supplier
        })
      }

      const group = groups.get(groupKey)!
      group.items.push(order)
      
      // Filter out stickers for item counting
      if (order['Product Type'] !== 'Stickers') {
        group.nonStickerItems.push(order)
      }
    })

    // Calculate total items (excluding stickers)
    groups.forEach(group => {
      group.totalItems = group.nonStickerItems.length
    })

    return Array.from(groups.values())
  }

  /**
   * Sort groups for global order counting
   */
  private sortGroupsForCounting(groups: OrderGroup[]): OrderGroup[] {
    return groups.sort((a, b) => {
      // First sort by seller alias
      if (a.sellerAlias !== b.sellerAlias) {
        return a.sellerAlias.localeCompare(b.sellerAlias)
      }
      
      // Then sort by original order number (numerically)
      const aOrderNum = parseInt(a.originalOrderNumber.split('-').pop() || '0')
      const bOrderNum = parseInt(b.originalOrderNumber.split('-').pop() || '0')
      return aOrderNum - bOrderNum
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
   * Main processing method
   */
  public processOrders(orders: OrderRow[]): POrderGenerationResult {
    const processedOrders: ProcessedOrder[] = []
    const validOrders: ProcessedOrder[] = []
    const skippedOrders: ProcessedOrder[] = []
    const errors: string[] = []

    try {
      // Step 1: Filter eligible orders and group them
      const eligibleOrders = orders.filter(order => {
        const eligibility = this.isEligibleForPOrder(order)
        if (!eligibility.eligible) {
          const skippedOrder = {
            originalOrder: order,
            eligibleForPOrder: false,
            skipReason: eligibility.reason
          }
          skippedOrders.push(skippedOrder)
          processedOrders.push(skippedOrder)
          return false
        }
        return true
      })

      // Step 2: Group orders by seller and original order number
      const orderGroups = this.groupOrders(eligibleOrders)

      // Step 3: Sort groups for global counting
      const sortedGroups = this.sortGroupsForCounting(orderGroups)

      // Step 4: Assign global order counts and generate P.Order#s
      let globalOrderCount = 1

      sortedGroups.forEach(group => {
        const currentOrderCount = globalOrderCount++
        
        // Process each non-sticker item in the group
        group.nonStickerItems.forEach((order, itemIndex) => {
          const itemCount = itemIndex + 1
          const sellerAlias = group.sellerAlias
          const colorCode = this.getColorCode(order.Color)
          
          const pOrderNumber = this.generatePOrderNumber(
            sellerAlias,
            currentOrderCount,
            itemCount,
            group.totalItems,
            order['Eu SIZE'],
            colorCode
          )

          const processedOrder: ProcessedOrder = {
            originalOrder: order,
            pOrderNumber,
            orderCount: currentOrderCount,
            itemCount,
            totalItems: group.totalItems,
            sellerAlias,
            colorCode,
            dateCode: this.dateCode,
            eligibleForPOrder: true
          }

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

      // Step 5: Process any remaining orders that were not eligible (this should be empty now)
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