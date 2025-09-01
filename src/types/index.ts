// Order processing types
export interface OrderRow {
  'Order #': string
  Seller: string
  Supplier: string
  'Product Type': string
  Color: string
  Quantity: string
  'Eu SIZE': string
  'Weight Kg': string
  'shipping method': 'Standard' | 'Express' | 'SF EXDCD' | 'SF e-packet' | 'Yun' | 'Yun Island' | 'Yun A01' | 'CP e-packet' | 'DHL'
  'Shipping Full Name'?: string
  'Shipping Address 1'?: string
  'Shipping Address 2'?: string
  'Shipping City'?: string
  'Shipping State/Province'?: string
  'Shipping Country'?: string
  'Shipping Postal Code'?: string
  'Old Tracking Numbers'?: string
  'P. Order #'?: string
  [key: string]: any // Allow additional fields
}

export interface ProcessedOrder {
  pOrderNumber: string
  originalData: Record<string, any>
  optimizedShipping?: {
    selectedCarrier: string
    totalCost: number
    totalWeight: number
    packageCount: number
    serviceName?: string
    shipmentNumber?: string
    carrierBreakdown?: { carrier: string, method: string, cost: number, packageId: string }[]
    individualPackageCosts?: number[]
  }
  // Include complete optimization result for export processing
  optimizationResult?: any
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
  exchangeRate?: number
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
  shippingCostBreakdown: ShippingCostBreakdown[]
}

export interface ShippingCostBreakdown {
  carrier: string
  ywvHfch: number
  ywvPech: number
  ywvOthers: number
  sellersHfch: number
  sellersPech: number
  sellersOthers: number
}

// Enhanced shipping analysis types for UI compatibility
export interface ShippingAnalysis {
  combination: {
    id: string
    description: string
    packages: Array<{
      id: string
      items: any[]
      weight: {
        totalWeight: number
        breakdown: any
      }
    }>
    totalWeight: number
    totalItems: number
    isSinglePackage: boolean
    totalShippingCost: number
    individualPackageCosts?: number[]
    carrierBreakdown?: { carrier: string, method: string, cost: number, packageId: string }[]
  }
  totalCost: number
  carrierName: string
  serviceName: string
  isSelected?: boolean
  savings?: number
  savingsPercentage?: number
}

// Dynamic shipping engine types
export interface ShippingOption {
  carrier: string
  method: string
  cost: number
  dealingFee: number
  extraFee: number
  totalCost: number
  weight: number
  country: string
  isEligible: boolean
  estimatedDays?: string
  // Weight bracket information
  minWeight?: number
  maxWeight?: number
  weightBracket?: string // Human-readable format like "0.5kg - 2.0kg"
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