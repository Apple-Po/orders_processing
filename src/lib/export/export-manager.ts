import { ProcessedOrder, ExportHistory, ExportOptions } from '@/types'
import { DianxiaomiExporter } from './dianxiaomi-exporter'
import { ShippingCostSummaryExporter } from './shipping-cost-summary-exporter'
import { indexedDBStorage } from '@/lib/indexeddb-storage'

interface ExportProgress {
  stage: string
  progress: number
  total: number
  message: string
}

interface ExportValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
  recordCount: number
}

export class ExportManager {
  private static instance: ExportManager
  private dianxiaomiExporter: DianxiaomiExporter
  private shippingCostSummaryExporter: ShippingCostSummaryExporter
  private storage = indexedDBStorage
  private exportHistory: ExportHistory[] = []
  private progressCallback?: (progress: ExportProgress) => void

  private constructor() {
    this.dianxiaomiExporter = DianxiaomiExporter.getInstance()
    this.shippingCostSummaryExporter = ShippingCostSummaryExporter.getInstance()
    this.loadExportHistory()
  }

  public static getInstance(): ExportManager {
    if (!ExportManager.instance) {
      ExportManager.instance = new ExportManager()
    }
    return ExportManager.instance
  }

  /**
   * Set progress callback for export operations
   */
  public setProgressCallback(callback: (progress: ExportProgress) => void): void {
    this.progressCallback = callback
  }

  /**
   * Export processed orders to Dianxiaomi format (generates 2 files)
   */
  public async exportToDianxiaomi(
    processedOrders: ProcessedOrder[],
    options: ExportOptions = {}
  ): Promise<{ 
    dianxiaomi: { filename: string; content: ArrayBuffer; validation: ExportValidationResult },
    shippingCostSummary: { filename: string; content: ArrayBuffer }
  }> {
    try {
      console.log(`🚀 EXPORT MANAGER: Starting exportToDianxiaomi with ${processedOrders.length} processed orders`)
      
      // Stage 1: Validation
      this.updateProgress('Validating export data...', 0, 6)
      const validation = await this.validateExportData(processedOrders, options)
      
      if (!validation.isValid) {
        throw new Error(`Export validation failed: ${validation.errors.join(', ')}`)
      }

      console.log(`✅ EXPORT MANAGER: Validation passed, proceeding to dianxiaomiExporter.exportToDianxiaomi()`)

      // Stage 2: Generate Dianxiaomi export data
      this.updateProgress('Converting to Dianxiaomi format...', 1, 6)
      const exportData = await this.dianxiaomiExporter.exportToDianxiaomi(processedOrders, options)
      
      // Stage 3: Generate Dianxiaomi Excel file
      this.updateProgress('Generating Dianxiaomi Excel file...', 2, 6)
      const dianxiaomiBuffer = this.dianxiaomiExporter.convertToXLSX(exportData)
      
      // Stage 4: Generate shipping cost summary
      this.updateProgress('Generating shipping cost summary...', 3, 6)
      const summaryData = this.shippingCostSummaryExporter.generateShippingCostSummary(processedOrders, options.exchangeRate)
      const summaryBuffer = this.shippingCostSummaryExporter.exportToXLSX(summaryData)
      
      // Stage 5: Generate filenames
      this.updateProgress('Preparing files for download...', 4, 6)
      const dianxiaomiFilename = this.dianxiaomiExporter.generateExportFilename('dianxiaomi_export')
      const summaryFilename = this.shippingCostSummaryExporter.generateExportFilename('xlsx')
      
      // Stage 6: Save to history
      this.updateProgress('Saving export history...', 5, 6)
      await this.saveExportHistory({
        filename: dianxiaomiFilename,
        format: 'dianxiaomi',
        recordCount: exportData.length,
        options,
        fileSize: dianxiaomiBuffer.byteLength
      })

      await this.saveExportHistory({
        filename: summaryFilename,
        format: 'csv', // Using csv format type for the summary
        recordCount: summaryData.length,
        options,
        fileSize: summaryBuffer.byteLength
      })

      this.updateProgress('Export completed successfully!', 6, 6)

      return {
        dianxiaomi: {
          filename: dianxiaomiFilename,
          content: dianxiaomiBuffer,
          validation
        },
        shippingCostSummary: {
          filename: summaryFilename,
          content: summaryBuffer
        }
      }
    } catch (error) {
      console.error('Export error:', error)
      throw error
    }
  }

  /**
   * Download both files with a small delay between them
   */
  public downloadBothFiles(
    dianxiaomiResult: { filename: string; content: ArrayBuffer },
    summaryResult: { filename: string; content: ArrayBuffer }
  ): void {
    // Download Dianxiaomi Excel file
    this.downloadFile(
      dianxiaomiResult.filename, 
      dianxiaomiResult.content, 
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )

    // Download shipping cost summary Excel file (with a small delay to avoid browser blocking)
    setTimeout(() => {
      this.downloadFile(
        summaryResult.filename,
        summaryResult.content,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      )
    }, 500)
  }

  /**
   * Export processed orders to CSV format
   */
  public async exportToCSV(
    processedOrders: ProcessedOrder[],
    options: ExportOptions = {}
  ): Promise<{ filename: string; content: string }> {
    try {
      this.updateProgress('Generating CSV export...', 0, 3)
      
      // Generate CSV headers
      const headers = [
        'P.Order#',
        'Original Order #',
        'Shipment #',
        'Customer Name',
        'Country',
        'Selected Carrier',
        'Service Name',
        'Shipping Cost',
        'Package Weight',
        'Package Count',
        'Processing Status',
        'Applied Rules',
        'Warnings',
        'Errors',
        'Processing Time (ms)'
      ]

      // Generate CSV rows
      this.updateProgress('Processing order data...', 1, 3)
      const rows = processedOrders.map(order => {
        const data = order.originalData as any
        return [
          order.pOrderNumber,
          data?.['Order #'] || '',
          order.optimizedShipping?.shipmentNumber || '',
          data?.Name || '',
          data?.Country || '',
          order.optimizedShipping?.selectedCarrier || '',
          order.optimizedShipping?.serviceName || '',
          order.optimizedShipping?.totalCost?.toFixed(2) || '0.00',
          order.optimizedShipping?.totalWeight?.toFixed(3) || '0.000',
          order.optimizedShipping?.packageCount || '1',
          order.processingStatus,
          order.appliedRules.join('; '),
          order.warnings.join('; '),
          order.errors.join('; '),
          order.processingTime.toString()
        ]
      })

      // Combine headers and rows
      const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n')

      this.updateProgress('Saving export history...', 2, 3)
      const filename = this.generateExportFilename('processed_orders_export', 'csv')
      await this.saveExportHistory({
        filename,
        format: 'csv',
        recordCount: processedOrders.length,
        options,
        fileSize: new Blob([csvContent]).size
      })

      this.updateProgress('CSV export completed!', 3, 3)

      return {
        filename,
        content: csvContent
      }
    } catch (error) {
      console.error('CSV export error:', error)
      throw error
    }
  }

  /**
   * Export failed orders with detailed error information
   */
  public async exportFailedOrders(
    processedOrders: ProcessedOrder[],
    options: ExportOptions = {}
  ): Promise<{ filename: string; content: string }> {
    try {
      this.updateProgress('Generating failed orders report...', 0, 2)
      
      const failedOrders = processedOrders.filter(order => 
        order.processingStatus === 'failed' || order.errors.length > 0
      )

      const headers = [
        'P.Order#',
        'Original Order #',
        'Customer Name',
        'Country',
        'Failure Reason',
        'Error Details',
        'Warnings',
        'Processing Time (ms)',
        'Suggested Action'
      ]

      const rows = failedOrders.map(order => {
        const data = order.originalData as any
        const primaryError = order.errors[0] || 'Unknown error'
        const suggestedAction = this.getSuggestedAction(order)
        
        return [
          order.pOrderNumber,
          data?.['Order #'] || '',
          data?.Name || '',
          data?.Country || '',
          primaryError,
          order.errors.join('; '),
          order.warnings.join('; '),
          order.processingTime.toString(),
          suggestedAction
        ]
      })

      const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n')

      this.updateProgress('Saving failed orders report...', 1, 2)
      const filename = this.generateExportFilename('failed_orders_report', 'csv')
      await this.saveExportHistory({
        filename,
        format: 'csv',
        recordCount: failedOrders.length,
        options,
        fileSize: new Blob([csvContent]).size
      })

      this.updateProgress('Failed orders report completed!', 2, 2)

      return {
        filename,
        content: csvContent
      }
    } catch (error) {
      console.error('Failed orders export error:', error)
      throw error
    }
  }

  /**
   * Download file using browser's download mechanism
   */
  public downloadFile(filename: string, content: string | ArrayBuffer, mimeType: string = 'text/plain'): void {
    try {
      const blob = new Blob([content], { type: mimeType })
      const url = URL.createObjectURL(blob)
      
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.style.display = 'none'
      
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      // Clean up the URL object
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      console.error('Download error:', error)
      throw new Error('Failed to download file')
    }
  }

  /**
   * Validate export data before processing
   */
  private async validateExportData(
    processedOrders: ProcessedOrder[],
    options: ExportOptions
  ): Promise<ExportValidationResult> {
    const errors: string[] = []
    const warnings: string[] = []

    // Basic validation
    if (!processedOrders || processedOrders.length === 0) {
      errors.push('No orders to export')
    }

    // Validate individual orders
    for (const order of processedOrders) {
      if (!order.pOrderNumber) {
        errors.push(`Order missing P.Order# number`)
      }
      
      if (!order.originalData) {
        errors.push(`Order ${order.pOrderNumber} missing original data`)
      }
      
      if (order.processingStatus === 'failed' && order.errors.length === 0) {
        warnings.push(`Order ${order.pOrderNumber} marked as failed but no error details`)
      }
    }

    // Validate options
    if (options.dateRange) {
      if (options.dateRange.start > options.dateRange.end) {
        errors.push('Invalid date range: start date must be before end date')
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      recordCount: processedOrders.length
    }
  }

  /**
   * Save export history to storage
   */
  private async saveExportHistory(historyItem: Omit<ExportHistory, 'id' | 'exportedAt'>): Promise<void> {
    const history: ExportHistory = {
      id: this.generateId(),
      exportedAt: new Date(),
      ...historyItem
    }

    this.exportHistory.push(history)
    await this.storage.saveExportHistory(this.exportHistory)
  }

  /**
   * Load export history from storage
   */
  private async loadExportHistory(): Promise<void> {
    try {
      this.exportHistory = await this.storage.getExportHistory()
    } catch (error) {
      console.error('Failed to load export history:', error)
      this.exportHistory = []
    }
  }

  /**
   * Get export history
   */
  public getExportHistory(): ExportHistory[] {
    return [...this.exportHistory]
  }

  /**
   * Clear export history
   */
  public async clearExportHistory(): Promise<void> {
    this.exportHistory = []
    await this.storage.saveExportHistory(this.exportHistory)
  }

  /**
   * Generate export filename with timestamp
   */
  private generateExportFilename(prefix: string, extension: string): string {
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return `${prefix}_${timestamp}.${extension}`
  }

  /**
   * Generate unique ID for export history
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2)
  }

  /**
   * Get suggested action for failed orders
   */
  private getSuggestedAction(order: ProcessedOrder): string {
    const primaryError = order.errors[0] || ''
    
    if (primaryError.includes('address')) {
      return 'Check and correct shipping address format'
    }
    if (primaryError.includes('carrier')) {
      return 'Verify carrier availability for destination country'
    }
    if (primaryError.includes('weight')) {
      return 'Review product weight configuration'
    }
    if (primaryError.includes('package')) {
      return 'Check package configuration limits'
    }
    if (primaryError.includes('rules')) {
      return 'Review special rules configuration'
    }
    
    return 'Manual review required'
  }

  /**
   * Update progress callback
   */
  private updateProgress(message: string, progress: number, total: number): void {
    if (this.progressCallback) {
      this.progressCallback({
        stage: message,
        progress,
        total,
        message
      })
    }
  }
}

export default ExportManager 