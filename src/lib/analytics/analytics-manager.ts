import { ProcessedOrder, ProcessingStatistics, ReportData, ExportHistory, ShippingCostBreakdown } from '@/types'
import { indexedDBStorage } from '@/lib/indexeddb-storage'
import { ShippingCostSummaryExporter } from '@/lib/export/shipping-cost-summary-exporter'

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
  private exchangeRate: number = 0.139271 // Default RMB to USD exchange rate
  private shippingCostSummaryExporter: ShippingCostSummaryExporter

  private constructor() {
    this.shippingCostSummaryExporter = ShippingCostSummaryExporter.getInstance()
  }

  public static getInstance(): AnalyticsManager {
    if (!AnalyticsManager.instance) {
      AnalyticsManager.instance = new AnalyticsManager()
    }
    return AnalyticsManager.instance
  }

  /**
   * Fetch current exchange rate from configurable rules
   */
  private async fetchExchangeRate(): Promise<number> {
    try {
      const response = await fetch('/api/configurable-rules')
      if (!response.ok) {
        console.warn('Failed to fetch exchange rate, using default')
        return this.exchangeRate
      }

      const rules = await response.json()
      const exchangeRateRule = rules.find((rule: any) => 
        rule.id === 'rmb_to_usd_exchange_rate' && rule.active
      )

      if (exchangeRateRule && exchangeRateRule.value) {
        this.exchangeRate = exchangeRateRule.value
        return this.exchangeRate
      }
    } catch (error) {
      console.warn('Error fetching exchange rate:', error)
    }
    
    return this.exchangeRate
  }

  /**
   * Convert RMB amount to USD
   */
  private convertRmbToUsd(rmbAmount: number): number {
    return rmbAmount * this.exchangeRate
  }

  /**
   * Generate comprehensive processing statistics with USD conversion
   */
  public async generateProcessingStatistics(processedOrders: ProcessedOrder[]): Promise<ProcessingStatistics> {
    // Fetch the latest exchange rate
    await this.fetchExchangeRate()
    const totalOrders = processedOrders.length
    const successfulOrders = processedOrders.filter(o => o.processingStatus === 'success').length
    const failedOrders = processedOrders.filter(o => o.processingStatus === 'failed').length
    
    // Count unique shipment numbers (each represents a physical package)
    const shipmentNumbers = new Set<string>()
    processedOrders.forEach(order => {
      if (order.optimizedShipping?.carrierBreakdown) {
        // For multi-package orders, count each package's shipment number
        order.optimizedShipping.carrierBreakdown.forEach(breakdown => {
          // Get shipment number from optimization result
          const packages = order.optimizationResult?.optimalConfiguration?.packages || []
          packages.forEach((pkg: any) => {
            if (pkg.selectedShipping?.shipmentNumber) {
              shipmentNumbers.add(pkg.selectedShipping.shipmentNumber)
            }
          })
        })
      } else if (order.optimizedShipping?.shipmentNumber) {
        // For single package orders, use the main shipment number
        shipmentNumbers.add(order.optimizedShipping.shipmentNumber)
      } else {
        // Fallback: if no shipment number, assume it's one package
        // Use a unique identifier based on order
        shipmentNumbers.add(`${order.pOrderNumber}-fallback`)
      }
    })
    
    const totalPackages = shipmentNumbers.size
    
    // Log the shipment numbers for verification
    if (shipmentNumbers.size > 0) {
      console.log(`📦 Unique Shipment Numbers (${shipmentNumbers.size} packages):`, Array.from(shipmentNumbers).slice(0, 10))
    }
    
    // Calculate total shipping cost in RMB and convert to USD
    const totalShippingCostRmb = processedOrders.reduce((sum, order) => {
      return sum + (order.optimizedShipping?.totalCost || 0)
    }, 0)
    const totalShippingCost = this.convertRmbToUsd(totalShippingCostRmb)
    
    // Log conversion for verification
    if (totalShippingCostRmb > 0) {
      console.log(`💱 Currency Conversion: ¥${totalShippingCostRmb.toFixed(2)} RMB → $${totalShippingCost.toFixed(2)} USD (Rate: ${this.exchangeRate})`)
    }
    
    const totalSavings = await this.calculateTotalSavings(processedOrders)
    
    const averageProcessingTime = processedOrders.reduce((sum, order) => {
      return sum + order.processingTime
    }, 0) / totalOrders
    
    const carrierDistribution = this.calculateCarrierDistribution(processedOrders)
    const errorSummary = this.generateErrorSummary(processedOrders)
    const shippingCostBreakdown = this.generateShippingCostBreakdown(processedOrders)

    return {
      totalOrders,
      successfulOrders,
      failedOrders,
      totalPackages,
      totalShippingCost,
      totalSavings,
      averageProcessingTime,
      carrierDistribution,
      errorSummary,
      shippingCostBreakdown
    }
  }

  /**
   * Generate detailed cost analysis with USD conversion
   */
  public async generateCostAnalysis(processedOrders: ProcessedOrder[]): Promise<CostAnalysis> {
    // Ensure we have the latest exchange rate
    await this.fetchExchangeRate()
    let totalOriginalCost = 0
    let totalOptimizedCost = 0
    let optimalConfigurationCount = 0
    let singlePackageCount = 0
    let multiPackageCount = 0
    
    const carrierCostBreakdown: Record<string, number> = {}

    for (const order of processedOrders) {
      const optimizedCostRmb = order.optimizedShipping?.totalCost || 0
      const optimizedCost = this.convertRmbToUsd(optimizedCostRmb)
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
   * Generate carrier analysis with USD conversion
   */
  public async generateCarrierAnalysis(processedOrders: ProcessedOrder[]): Promise<CarrierAnalysis> {
    // Ensure we have the latest exchange rate
    await this.fetchExchangeRate()
    const distribution: Record<string, number> = {}
    const totalCost: Record<string, number> = {}
    const successCount: Record<string, number> = {}
    const totalCount: Record<string, number> = {}
    const totalWeight: Record<string, number> = {}
    const countrySupport: Record<string, Set<string>> = {}

    for (const order of processedOrders) {
      const carrier = order.optimizedShipping?.selectedCarrier || 'Unknown'
      const costRmb = order.optimizedShipping?.totalCost || 0
      const cost = this.convertRmbToUsd(costRmb)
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
    const statistics = await this.generateProcessingStatistics(processedOrders)
    const costAnalysis = await this.generateCostAnalysis(processedOrders)
    const failedOrders = processedOrders.filter(o => o.processingStatus === 'failed')

    return {
      statistics,
      exportHistory,
      failedOrders,
      costAnalysis
    }
  }

  /**
   * Calculate total savings across all orders (converted to USD)
   */
  private async calculateTotalSavings(processedOrders: ProcessedOrder[]): Promise<number> {
    const totalSavingsRmb = processedOrders.reduce((sum, order) => {
      // Rough estimate: assume 15% savings on average for optimized orders
      const optimizedCost = order.optimizedShipping?.totalCost || 0
      const estimatedSavings = optimizedCost * 0.15
      return sum + estimatedSavings
    }, 0)
    
    const totalSavingsUsd = this.convertRmbToUsd(totalSavingsRmb)
    
    // Log conversion for verification
    if (totalSavingsRmb > 0) {
      console.log(`💱 Savings Conversion: ¥${totalSavingsRmb.toFixed(2)} RMB → $${totalSavingsUsd.toFixed(2)} USD (Rate: ${this.exchangeRate})`)
    }
    
    return totalSavingsUsd
  }

  /**
   * Generate shipping cost breakdown by carrier and category (converted to USD)
   */
  private generateShippingCostBreakdown(processedOrders: ProcessedOrder[]): ShippingCostBreakdown[] {
    // Generate the breakdown using the existing ShippingCostSummaryExporter
    const summaryData = this.shippingCostSummaryExporter.generateShippingCostSummary(processedOrders, this.exchangeRate)
    
    // Filter out carriers/categories with zero values
    const filteredBreakdown: ShippingCostBreakdown[] = summaryData
      .map(data => ({
        carrier: data.carrier,
        ywvHfch: data.ywvHfch,
        ywvPech: data.ywvPech,
        ywvOthers: data.ywvOthers,
        sellersHfch: data.sellersHfch,
        sellersPech: data.sellersPech,
        sellersOthers: data.sellersOthers
      }))
      .filter(data => {
        // Only include carriers that have at least one non-zero value
        return data.ywvHfch > 0 || data.ywvPech > 0 || data.ywvOthers > 0 || 
               data.sellersHfch > 0 || data.sellersPech > 0 || data.sellersOthers > 0
      })

    // Log the breakdown for verification
    if (filteredBreakdown.length > 0) {
      console.log('📊 Shipping Cost Breakdown (USD):', filteredBreakdown)
    }
    
    return filteredBreakdown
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