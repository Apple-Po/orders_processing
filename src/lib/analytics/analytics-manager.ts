import { ProcessedOrder, ProcessingStatistics, ReportData, ExportHistory } from '@/types'
import { indexedDBStorage } from '@/lib/indexeddb-storage'

interface CostAnalysis {
  totalOriginalCost: number
  totalOptimizedCost: number
  totalSavings: number
  savingsPercentage: number
  carrierCostBreakdown: Record<string, number>
  optimalConfigurationCount: number
  singlePackageCount: number
  multiPackageCount: number
}

interface ErrorAnalysis {
  totalErrors: number
  errorsByType: Record<string, number>
  errorsByCarrier: Record<string, number>
  errorsByCountry: Record<string, number>
  commonErrorPatterns: Array<{
    pattern: string
    count: number
    suggestion: string
  }>
}

interface PerformanceMetrics {
  averageProcessingTime: number
  totalProcessingTime: number
  throughputPerMinute: number
  slowestOrders: Array<{
    pOrderNumber: string
    processingTime: number
    reason: string
  }>
}

interface CarrierAnalysis {
  distribution: Record<string, number>
  averageCost: Record<string, number>
  successRate: Record<string, number>
  averageWeight: Record<string, number>
  countrySupport: Record<string, string[]>
}

export class AnalyticsManager {
  private static instance: AnalyticsManager
  private storage = indexedDBStorage

  private constructor() {}

  public static getInstance(): AnalyticsManager {
    if (!AnalyticsManager.instance) {
      AnalyticsManager.instance = new AnalyticsManager()
    }
    return AnalyticsManager.instance
  }

  /**
   * Generate comprehensive processing statistics
   */
  public generateProcessingStatistics(processedOrders: ProcessedOrder[]): ProcessingStatistics {
    const totalOrders = processedOrders.length
    const successfulOrders = processedOrders.filter(o => o.processingStatus === 'success').length
    const failedOrders = processedOrders.filter(o => o.processingStatus === 'failed').length
    
    const totalPackages = processedOrders.reduce((sum, order) => {
      return sum + (order.optimizedShipping?.packageCount || 1)
    }, 0)
    
    const totalShippingCost = processedOrders.reduce((sum, order) => {
      return sum + (order.optimizedShipping?.totalCost || 0)
    }, 0)
    
    const totalSavings = this.calculateTotalSavings(processedOrders)
    
    const averageProcessingTime = processedOrders.reduce((sum, order) => {
      return sum + order.processingTime
    }, 0) / totalOrders
    
    const carrierDistribution = this.calculateCarrierDistribution(processedOrders)
    const errorSummary = this.generateErrorSummary(processedOrders)

    return {
      totalOrders,
      successfulOrders,
      failedOrders,
      totalPackages,
      totalShippingCost,
      totalSavings,
      averageProcessingTime,
      carrierDistribution,
      errorSummary
    }
  }

  /**
   * Generate detailed cost analysis
   */
  public generateCostAnalysis(processedOrders: ProcessedOrder[]): CostAnalysis {
    let totalOriginalCost = 0
    let totalOptimizedCost = 0
    let optimalConfigurationCount = 0
    let singlePackageCount = 0
    let multiPackageCount = 0
    
    const carrierCostBreakdown: Record<string, number> = {}

    for (const order of processedOrders) {
      const optimizedCost = order.optimizedShipping?.totalCost || 0
      const packageCount = order.optimizedShipping?.packageCount || 1
      const carrier = order.optimizedShipping?.selectedCarrier || 'Unknown'
      
      totalOptimizedCost += optimizedCost
      
      // Estimate original cost (assuming single package with standard shipping)
      const estimatedOriginalCost = optimizedCost * 1.2 // Rough estimate
      totalOriginalCost += estimatedOriginalCost
      
      // Track package configurations
      if (packageCount === 1) {
        singlePackageCount++
      } else {
        multiPackageCount++
        optimalConfigurationCount++
      }
      
      // Track carrier costs
      if (!carrierCostBreakdown[carrier]) {
        carrierCostBreakdown[carrier] = 0
      }
      carrierCostBreakdown[carrier] += optimizedCost
    }
    
    const totalSavings = totalOriginalCost - totalOptimizedCost
    const savingsPercentage = totalOriginalCost > 0 ? (totalSavings / totalOriginalCost) * 100 : 0

    return {
      totalOriginalCost,
      totalOptimizedCost,
      totalSavings,
      savingsPercentage,
      carrierCostBreakdown,
      optimalConfigurationCount,
      singlePackageCount,
      multiPackageCount
    }
  }

  /**
   * Generate error analysis report
   */
  public generateErrorAnalysis(processedOrders: ProcessedOrder[]): ErrorAnalysis {
    const errorsByType: Record<string, number> = {}
    const errorsByCarrier: Record<string, number> = {}
    const errorsByCountry: Record<string, number> = {}
    const errorPatterns: Record<string, number> = {}
    
    let totalErrors = 0

    for (const order of processedOrders) {
      const carrier = order.optimizedShipping?.selectedCarrier || 'Unknown'
      const country = (order.originalData as any)?.Country || 'Unknown'
      
      for (const error of order.errors) {
        totalErrors++
        
        // Categorize error type
        const errorType = this.categorizeError(error)
        errorsByType[errorType] = (errorsByType[errorType] || 0) + 1
        
        // Track by carrier
        errorsByCarrier[carrier] = (errorsByCarrier[carrier] || 0) + 1
        
        // Track by country
        errorsByCountry[country] = (errorsByCountry[country] || 0) + 1
        
        // Track error patterns
        const pattern = this.extractErrorPattern(error)
        errorPatterns[pattern] = (errorPatterns[pattern] || 0) + 1
      }
    }

    // Generate common error patterns with suggestions
    const commonErrorPatterns = Object.entries(errorPatterns)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([pattern, count]) => ({
        pattern,
        count,
        suggestion: this.getErrorSuggestion(pattern)
      }))

    return {
      totalErrors,
      errorsByType,
      errorsByCarrier,
      errorsByCountry,
      commonErrorPatterns
    }
  }

  /**
   * Generate performance metrics
   */
  public generatePerformanceMetrics(processedOrders: ProcessedOrder[]): PerformanceMetrics {
    const totalProcessingTime = processedOrders.reduce((sum, order) => {
      return sum + order.processingTime
    }, 0)
    
    const averageProcessingTime = totalProcessingTime / processedOrders.length
    const throughputPerMinute = processedOrders.length / (totalProcessingTime / 60000)
    
    // Find slowest orders
    const slowestOrders = processedOrders
      .sort((a, b) => b.processingTime - a.processingTime)
      .slice(0, 5)
      .map(order => ({
        pOrderNumber: order.pOrderNumber,
        processingTime: order.processingTime,
        reason: this.determineSlowReason(order)
      }))

    return {
      averageProcessingTime,
      totalProcessingTime,
      throughputPerMinute,
      slowestOrders
    }
  }

  /**
   * Generate carrier analysis
   */
  public generateCarrierAnalysis(processedOrders: ProcessedOrder[]): CarrierAnalysis {
    const distribution: Record<string, number> = {}
    const totalCost: Record<string, number> = {}
    const successCount: Record<string, number> = {}
    const totalCount: Record<string, number> = {}
    const totalWeight: Record<string, number> = {}
    const countrySupport: Record<string, Set<string>> = {}

    for (const order of processedOrders) {
      const carrier = order.optimizedShipping?.selectedCarrier || 'Unknown'
      const cost = order.optimizedShipping?.totalCost || 0
      const weight = order.optimizedShipping?.totalWeight || 0
      const country = (order.originalData as any)?.Country || 'Unknown'
      const isSuccessful = order.processingStatus === 'success'

      // Track distribution
      distribution[carrier] = (distribution[carrier] || 0) + 1
      
      // Track costs
      totalCost[carrier] = (totalCost[carrier] || 0) + cost
      
      // Track success rate
      totalCount[carrier] = (totalCount[carrier] || 0) + 1
      if (isSuccessful) {
        successCount[carrier] = (successCount[carrier] || 0) + 1
      }
      
      // Track weight
      totalWeight[carrier] = (totalWeight[carrier] || 0) + weight
      
      // Track country support
      if (!countrySupport[carrier]) {
        countrySupport[carrier] = new Set()
      }
      countrySupport[carrier].add(country)
    }

    // Calculate averages
    const averageCost: Record<string, number> = {}
    const successRate: Record<string, number> = {}
    const averageWeight: Record<string, number> = {}
    const countrySupportArray: Record<string, string[]> = {}

    for (const carrier of Object.keys(distribution)) {
      averageCost[carrier] = totalCost[carrier] / distribution[carrier]
      successRate[carrier] = (successCount[carrier] || 0) / totalCount[carrier]
      averageWeight[carrier] = totalWeight[carrier] / distribution[carrier]
      countrySupportArray[carrier] = Array.from(countrySupport[carrier] || [])
    }

    return {
      distribution,
      averageCost,
      successRate,
      averageWeight,
      countrySupport: countrySupportArray
    }
  }

  /**
   * Generate comprehensive report
   */
  public async generateComprehensiveReport(
    processedOrders: ProcessedOrder[],
    exportHistory: ExportHistory[]
  ): Promise<ReportData> {
    const statistics = this.generateProcessingStatistics(processedOrders)
    const costAnalysis = this.generateCostAnalysis(processedOrders)
    const failedOrders = processedOrders.filter(o => o.processingStatus === 'failed')

    return {
      statistics,
      exportHistory,
      failedOrders,
      costAnalysis
    }
  }

  /**
   * Calculate total savings across all orders
   */
  private calculateTotalSavings(processedOrders: ProcessedOrder[]): number {
    return processedOrders.reduce((sum, order) => {
      // Rough estimate: assume 15% savings on average for optimized orders
      const optimizedCost = order.optimizedShipping?.totalCost || 0
      const estimatedSavings = optimizedCost * 0.15
      return sum + estimatedSavings
    }, 0)
  }

  /**
   * Calculate carrier distribution
   */
  private calculateCarrierDistribution(processedOrders: ProcessedOrder[]): Record<string, number> {
    const distribution: Record<string, number> = {}
    
    for (const order of processedOrders) {
      const carrier = order.optimizedShipping?.selectedCarrier || 'Unknown'
      distribution[carrier] = (distribution[carrier] || 0) + 1
    }
    
    return distribution
  }

  /**
   * Generate error summary
   */
  private generateErrorSummary(processedOrders: ProcessedOrder[]): Record<string, number> {
    const errorSummary: Record<string, number> = {}
    
    for (const order of processedOrders) {
      for (const error of order.errors) {
        const errorType = this.categorizeError(error)
        errorSummary[errorType] = (errorSummary[errorType] || 0) + 1
      }
    }
    
    return errorSummary
  }

  /**
   * Categorize error type
   */
  private categorizeError(error: string): string {
    const lowerError = error.toLowerCase()
    
    if (lowerError.includes('address')) return 'Address Error'
    if (lowerError.includes('carrier')) return 'Carrier Error'
    if (lowerError.includes('weight')) return 'Weight Error'
    if (lowerError.includes('package')) return 'Package Error'
    if (lowerError.includes('rules')) return 'Rules Error'
    if (lowerError.includes('shipping')) return 'Shipping Error'
    if (lowerError.includes('validation')) return 'Validation Error'
    
    return 'Other Error'
  }

  /**
   * Extract error pattern
   */
  private extractErrorPattern(error: string): string {
    // Extract meaningful patterns from error messages
    const patterns = [
      /address.*invalid/i,
      /carrier.*not.*available/i,
      /weight.*exceeds.*limit/i,
      /package.*configuration.*error/i,
      /rules.*validation.*failed/i
    ]
    
    for (const pattern of patterns) {
      if (pattern.test(error)) {
        return pattern.source
      }
    }
    
    return 'Unknown Pattern'
  }

  /**
   * Get error suggestion
   */
  private getErrorSuggestion(pattern: string): string {
    if (pattern.includes('address')) {
      return 'Check address format and ensure all required fields are present'
    }
    if (pattern.includes('carrier')) {
      return 'Verify carrier availability for destination country'
    }
    if (pattern.includes('weight')) {
      return 'Review product weight configuration or split packages'
    }
    if (pattern.includes('package')) {
      return 'Check package configuration limits and rules'
    }
    if (pattern.includes('rules')) {
      return 'Review special rules configuration'
    }
    
    return 'Manual review required'
  }

  /**
   * Determine why order was slow to process
   */
  private determineSlowReason(order: ProcessedOrder): string {
    const packageCount = order.optimizedShipping?.packageCount || 1
    const errorCount = order.errors.length
    const warningCount = order.warnings.length
    
    if (packageCount > 3) {
      return 'Multi-package optimization'
    }
    if (errorCount > 0) {
      return 'Error handling'
    }
    if (warningCount > 2) {
      return 'Multiple warnings'
    }
    
    return 'Complex processing'
  }
}

export default AnalyticsManager 