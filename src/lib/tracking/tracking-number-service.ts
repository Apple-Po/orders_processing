import * as XLSX from 'xlsx'

export interface TrackingNumberData {
  shipmentNumber: string
  trackingNumber: string
}

export interface TrackingNumberExportItem {
  date: string
  orderNumber: string
  trackingNumber: string
  trackingUrl: string
  carrierCode: string
  shippingMethod: string
}

export class TrackingNumberService {
  private static instance: TrackingNumberService
  
  public static getInstance(): TrackingNumberService {
    if (!TrackingNumberService.instance) {
      TrackingNumberService.instance = new TrackingNumberService()
    }
    return TrackingNumberService.instance
  }

  /**
   * Parse XLSX file from Dianxiaomi portal
   * Column B: Tracking Number, Column D: Shipment Number
   */
  public async parseTrackingNumberFile(file: File): Promise<TrackingNumberData[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer)
          const workbook = XLSX.read(data, { type: 'array' })
          
          // Get the first worksheet
          const worksheetName = workbook.SheetNames[0]
          const worksheet = workbook.Sheets[worksheetName]
          
          // Convert to JSON
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 })
          

          
          const trackingData: TrackingNumberData[] = []
          
          // Skip header row and process data
          for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i] as any[]
            
            // Column B (index 1): Tracking Number
            // Column D (index 3): Shipment Number
            const trackingNumber = row[1]?.toString()?.trim()
            const shipmentNumber = row[3]?.toString()?.trim()
            
            if (trackingNumber && shipmentNumber) {
              trackingData.push({
                shipmentNumber,
                trackingNumber
              })
            }
          }
          

          resolve(trackingData)
        } catch (error) {
          reject(new Error('Failed to parse tracking number file'))
        }
      }
      
      reader.onerror = () => {
        reject(new Error('Failed to read file'))
      }
      
      reader.readAsArrayBuffer(file)
    })
  }

  /**
   * Generate tracking URL based on carrier type
   */
  public generateTrackingUrl(trackingNumber: string, carrierCode: string): string {
    const carrier = carrierCode.toUpperCase()
    
    // For DHL
    if (carrier === 'DHL' || carrier === 'D') {
      return `https://www.dhl.com/en/express/tracking.html?AWB=${trackingNumber}`
    }
    
    // For SF, YUN, 4PX, China Post (and all others)
    return `https://t.17track.net/en#nums=${trackingNumber}`
  }

  /**
   * Get carrier code from tracking number pattern
   */
  public getCarrierCodeFromTrackingNumber(trackingNumber: string): string {
    if (!trackingNumber) return 'YUN'
    
    const tracking = trackingNumber.toUpperCase().trim()
    
    // DHL tracking numbers: 10-12 digits, often start with numbers
    if (/^\d{10,12}$/.test(tracking)) {
      return 'DHL'
    }
    
    // 4PX tracking numbers: start with 4PX or end with CN
    if (tracking.startsWith('4PX') || tracking.endsWith('CN')) {
      return '4PX'
    }
    
    // YUN tracking numbers: often start with YT
    if (tracking.startsWith('YT')) {
      return 'YUN'
    }
    
    // SF Express: often start with SF
    if (tracking.startsWith('SF')) {
      return 'SF'
    }
    
    // China Post: various patterns, often contain CP or start with specific letters
    if (tracking.includes('CP') || /^[CLRSE][A-Z]\d+/.test(tracking)) {
      return 'CP'
    }
    
    return 'YUN' // Default fallback
  }

  /**
   * Get carrier code from shipment number or carrier name (legacy method)
   */
  public getCarrierCodeFromShipment(shipmentNumber: string): string {
    // Extract carrier code from shipment number pattern
    // Examples: YWV-24-08-22-d-001, YWV-24-08-22-e-002, etc.
    const parts = shipmentNumber.split('-')
    if (parts.length >= 5) {
      const carrierPart = parts[4].toLowerCase()
      
      switch (carrierPart) {
        case 'd': return 'DHL'
        case 'e': return 'CP' // China Post e-packet
        case 'sd': return 'SF' // SF Express
        case 'y': return 'YUN'
        case 'px': return '4PX'
        default: return 'YUN' // Default fallback
      }
    }
    
    return 'YUN' // Default fallback
  }

  /**
   * Get shipping method description from carrier code
   */
  public getShippingMethod(carrierCode: string): string {
    switch (carrierCode.toUpperCase()) {
      case 'DHL':
      case 'D':
        return 'DHL Express'
      case 'SF':
      case 'SD':
        return 'SF Express'
      case 'YUN':
      case 'Y':
        return 'YUN Express'
      case '4PX':
      case 'PX':
        return '4PX'
      case 'CP':
      case 'E':
        return 'China Post e-Packet'
      default:
        return 'Standard Shipping'
    }
  }

  /**
   * Match tracking numbers with order data and generate export
   */
  public async generateTrackingExport(
    trackingData: TrackingNumberData[],
    processedOrders: any[] // ProcessedOrder array from your main system
  ): Promise<TrackingNumberExportItem[]> {
    const exportItems: TrackingNumberExportItem[] = []
    const currentDate = new Date().toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric'
    })



    for (const tracking of trackingData) {
      // Find matching order(s) by shipment number
      const matchingOrders = processedOrders.filter(order => {
        // Check main shipment number
        if (order.optimizedShipping?.shipmentNumber === tracking.shipmentNumber) {
          return true
        }
        
        // Check split package shipment numbers
        if (order.optimizationResult?.optimalConfiguration?.packages) {
          return order.optimizationResult.optimalConfiguration.packages.some((pkg: any) =>
            pkg.selectedShipping?.shipmentNumber === tracking.shipmentNumber
          )
        }
        
        return false
      })

      if (matchingOrders.length === 0) {

        continue
      }

      // Process each matching order
      for (const order of matchingOrders) {
        const carrierCode = this.getCarrierCodeFromTrackingNumber(tracking.trackingNumber)
        const trackingUrl = this.generateTrackingUrl(tracking.trackingNumber, carrierCode)
        const shippingMethod = this.getShippingMethod(carrierCode)

        exportItems.push({
          date: currentDate,
          orderNumber: order.originalData?.['Order #'] || order.pOrderNumber || '', // Use original Order # from CSV
          trackingNumber: tracking.trackingNumber,
          trackingUrl,
          carrierCode,
          shippingMethod
        })


      }
    }


    return exportItems
  }

  /**
   * Export tracking data to Excel format
   */
  public exportToXLSX(trackingItems: TrackingNumberExportItem[]): ArrayBuffer {
    // Headers matching the Excel screenshot format
    const headers = [
      'Date',           // Column A
      'Order Number',   // Column B (original order #)
      'Tracking Number', // Column C
      'Tracking URL',   // Column D
      'Carrier Code',   // Column E
      'Shipping Method' // Column F
    ]

    // Convert data to Excel-compatible rows
    const rows = trackingItems.map(item => [
      item.date,
      item.orderNumber,
      item.trackingNumber,
      item.trackingUrl,
      item.carrierCode,
      item.shippingMethod
    ])

    // Combine headers and rows
    const worksheetData = [headers, ...rows]

    // Create a new workbook and worksheet
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

    // Set column widths for better readability
    const columnWidths = [
      { wch: 12 }, // Date
      { wch: 25 }, // Order Number
      { wch: 20 }, // Tracking Number
      { wch: 60 }, // Tracking URL
      { wch: 12 }, // Carrier Code
      { wch: 20 }  // Shipping Method
    ]

    worksheet['!cols'] = columnWidths

    // Add the worksheet to the workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Tracking Numbers')

    // Generate Excel file as ArrayBuffer
    return XLSX.write(workbook, { 
      bookType: 'xlsx', 
      type: 'array',
      compression: true 
    })
  }

  /**
   * Generate export filename with timestamp
   */
  public generateExportFilename(): string {
    const now = new Date()
    const timestamp = now.toISOString().slice(0, 10) // YYYY-MM-DD format
    return `tracking_numbers_${timestamp}.xlsx`
  }
}

export default TrackingNumberService