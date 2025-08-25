import { ProcessedOrder } from '@/types'
import * as XLSX from 'xlsx'

export interface ShippingCostSummaryData {
  carrier: string
  ywvHfch: number
  ywvPech: number
  ywvOthers: number
  sellersHfch: number
  sellersPech: number
  sellersOthers: number
}

export class ShippingCostSummaryExporter {
  private static instance: ShippingCostSummaryExporter

  public static getInstance(): ShippingCostSummaryExporter {
    if (!ShippingCostSummaryExporter.instance) {
      ShippingCostSummaryExporter.instance = new ShippingCostSummaryExporter()
    }
    return ShippingCostSummaryExporter.instance
  }

  /**
   * Generate shipping cost summary from processed orders
   */
  public generateShippingCostSummary(processedOrders: ProcessedOrder[], exchangeRate: number = 0.139271): ShippingCostSummaryData[] {
    // Initialize summary data for each carrier
    const carriers = ['SF', 'Yun', 'CP', '4PX', 'DHL']
    const summaryData: ShippingCostSummaryData[] = carriers.map(carrier => ({
      carrier,
      ywvHfch: 0,
      ywvPech: 0,
      ywvOthers: 0,
      sellersHfch: 0,
      sellersPech: 0,
      sellersOthers: 0
    }))

    console.log(`📊 Processing ${processedOrders.length} orders for shipping cost summary`)
    console.log(`💱 Using exchange rate: ${exchangeRate} (RMB to USD)`)

    // Process each order and accumulate costs (convert RMB to USD)
    processedOrders.forEach(order => {
      const originalData = order.originalData
      const seller = originalData.Seller || ''
      const supplier = originalData.Supplier || ''
      
      // Get shipping cost in RMB and convert to USD
      const shippingCostRMB = order.optimizedShipping?.totalCost || 0
      const shippingCostUSD = shippingCostRMB * exchangeRate
      
      // Determine carrier from optimized shipping or original shipping method
      let carrier = this.determineCarrier(order)
      
      // Find the carrier in our summary data
      const carrierData = summaryData.find(c => c.carrier === carrier)
      if (!carrierData) {
        console.warn(`⚠️ Unknown carrier: ${carrier} for order ${order.pOrderNumber}`)
        return
      }

      if (shippingCostUSD === 0) {
        console.warn(`⚠️ No shipping cost for order ${order.pOrderNumber}`)
        return
      }

      // Categorize the order and add cost to appropriate category
      const category = this.categorizeOrder(seller, supplier)
      carrierData[category] += shippingCostUSD
      
      console.log(`💰 Order ${order.pOrderNumber}: ${seller}/${supplier} → ${carrier} → ${category} → ¥${shippingCostRMB.toFixed(2)} → $${shippingCostUSD.toFixed(2)} USD`)
    })

    // Log summary
    console.log('📈 Shipping Cost Summary (USD):')
    summaryData.forEach(data => {
      const total = data.ywvHfch + data.ywvPech + data.ywvOthers + data.sellersHfch + data.sellersPech + data.sellersOthers
      if (total > 0) {
        console.log(`  ${data.carrier}: ${total.toFixed(2)} USD`)
      }
    })

    return summaryData
  }

  /**
   * Determine carrier from processed order
   */
  private determineCarrier(order: ProcessedOrder): string {
    // First try to get carrier from optimized shipping
    if (order.optimizedShipping?.selectedCarrier) {
      const carrier = order.optimizedShipping.selectedCarrier
      // Map carrier names to match our summary format
      if (carrier.includes('SF') || carrier.includes('SF Express')) return 'SF'
      if (carrier.includes('YUN') || carrier.includes('Yun')) return 'Yun'
      if (carrier.includes('CP') || carrier.includes('China Post')) return 'CP'
      if (carrier.includes('4PX')) return '4PX'
      if (carrier.includes('DHL')) return 'DHL'
    }

    // Fallback to original shipping method
    const shippingMethod = order.originalData['shipping method'] || ''
    if (shippingMethod.includes('SF')) return 'SF'
    if (shippingMethod.includes('Yun')) return 'Yun'
    if (shippingMethod.includes('CP') || shippingMethod.includes('e-packet')) return 'CP'
    if (shippingMethod.includes('DHL')) return 'DHL'

    // Default to SF if unknown
    console.warn(`⚠️ Unknown shipping method: ${shippingMethod}, defaulting to SF`)
    return 'SF'
  }

  /**
   * Categorize order into the appropriate seller/supplier category
   */
  private categorizeOrder(seller: string, supplier: string): keyof Omit<ShippingCostSummaryData, 'carrier'> {
    const isYWV = seller === 'YWV' || seller.toLowerCase().includes('ywv')
    
    if (isYWV) {
      if (supplier === 'HFCH') return 'ywvHfch'
      if (supplier === 'PECH') return 'ywvPech'
      return 'ywvOthers'
    } else {
      if (supplier === 'HFCH') return 'sellersHfch'
      if (supplier === 'PECH') return 'sellersPech'
      return 'sellersOthers'
    }
  }

  /**
   * Export shipping cost summary to CSV format
   */
  public exportToCSV(summaryData: ShippingCostSummaryData[]): string {
    const headers = [
      'Carrier',
      'YWV HFCH',
      'YWV PECH', 
      'YWV Others',
      'Sellers HFCH',
      'Sellers PECH',
      'Sellers Others'
    ]

    const rows = summaryData.map(data => [
      data.carrier,
      data.ywvHfch.toFixed(2),
      data.ywvPech.toFixed(2),
      data.ywvOthers.toFixed(2),
      data.sellersHfch.toFixed(2),
      data.sellersPech.toFixed(2),
      data.sellersOthers.toFixed(2)
    ])

    // Combine headers and rows
    const allRows = [headers, ...rows]
    
    // Convert to CSV format
    return allRows.map(row => row.join(',')).join('\n')
  }

  /**
   * Export shipping cost summary to Excel format
   */
  public exportToXLSX(summaryData: ShippingCostSummaryData[]): ArrayBuffer {
    const headers = [
      '',
      'YWV HFCH',
      'YWV PECH', 
      'YWV Others',
      'Sellers HFCH',
      'Sellers PECH',
      'Sellers Others'
    ]

    const rows = summaryData.map(data => [
      data.carrier,
      parseFloat(data.ywvHfch.toFixed(2)),
      parseFloat(data.ywvPech.toFixed(2)),
      parseFloat(data.ywvOthers.toFixed(2)),
      parseFloat(data.sellersHfch.toFixed(2)),
      parseFloat(data.sellersPech.toFixed(2)),
      parseFloat(data.sellersOthers.toFixed(2))
    ])

    // Combine headers and rows
    const worksheetData = [headers, ...rows]
    
    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

    // Set column widths
    const columnWidths = [
      { wch: 8 },  // Carrier name
      { wch: 12 }, // YWV HFCH
      { wch: 12 }, // YWV PECH
      { wch: 12 }, // YWV Others
      { wch: 15 }, // Sellers HFCH
      { wch: 15 }, // Sellers PECH
      { wch: 15 }  // Sellers Others
    ]
    worksheet['!cols'] = columnWidths

    // Format numeric cells with 2 decimal places (no currency symbol)
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
    for (let row = 1; row <= range.e.r; row++) { // Start from row 1 (skip headers)
      for (let col = 1; col <= range.e.c; col++) { // Start from col 1 (skip carrier name)
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].z = '0.00' // Numeric format with 2 decimal places
        }
      }
    }

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Shipping Cost Summary')

    // Generate Excel file as ArrayBuffer
    return XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
      compression: true
    })
  }

  /**
   * Generate filename for shipping cost summary export
   */
  public generateExportFilename(format: 'csv' | 'xlsx' = 'xlsx'): string {
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return `shipping_cost_summary_${timestamp}.${format}`
  }
}

export default ShippingCostSummaryExporter
