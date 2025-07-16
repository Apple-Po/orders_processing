// Order processing types
export interface ProcessedOrder {
  pOrderNumber: string
  originalData: Record<string, any>
  optimizedShipping?: {
    selectedCarrier: string
    totalCost: number
    totalWeight: number
    packageCount: number
    serviceName?: string
  }
  processingStatus: 'success' | 'failed' | 'warning'
  appliedRules: string[]
  warnings: string[]
  errors: string[]
  processingTime: number
}

// Export related types
export interface ExportOptions {
  shopAccount?: string
  defaultWarehouse?: string
  includeShipping?: boolean
  dateRange?: {
    start: Date
    end: Date
  }
}

export interface ExportHistory {
  id: string
  filename: string
  format: 'dianxiaomi' | 'csv' | 'tsv'
  recordCount: number
  exportedAt: Date
  options: ExportOptions
  fileSize: number
}

export interface ProcessingStatistics {
  totalOrders: number
  successfulOrders: number
  failedOrders: number
  totalPackages: number
  totalShippingCost: number
  totalSavings: number
  averageProcessingTime: number
  carrierDistribution: Record<string, number>
  errorSummary: Record<string, number>
}

export interface ReportData {
  statistics: ProcessingStatistics
  exportHistory: ExportHistory[]
  failedOrders: ProcessedOrder[]
  costAnalysis: {
    totalOriginalCost: number
    totalOptimizedCost: number
    totalSavings: number
    savingsPercentage: number
    carrierCostBreakdown: Record<string, number>
  }
}

// Data backup types
export interface BackupData {
  version: string
  timestamp: Date
  processedOrders: ProcessedOrder[]
  exportHistory: ExportHistory[]
  userSettings: Record<string, any>
  statistics: ProcessingStatistics
}

export interface RestoreOptions {
  includeOrders?: boolean
  includeHistory?: boolean
  includeSettings?: boolean
  includeStatistics?: boolean
  overwriteExisting?: boolean
}

export default ProcessedOrder 