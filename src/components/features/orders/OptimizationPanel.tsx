'use client'

import { useState, useCallback, useEffect } from 'react'
import { OrderRow } from './CsvUploader'
import { POrderGenerationResult } from '@/lib/porder-generator'
import { CostOptimizationEngine, OptimizationResult, OptimizationSummary } from '@/lib/cost-optimization-engine'
import { PackageConfiguration } from '@/lib/package-configuration-generator'
import { ShippingCalculationResult } from '@/lib/shipping-cost-calculator'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'

interface OptimizationPanelProps {
  processedOrders: OrderRow[]
  pOrderResult: POrderGenerationResult
  onOptimizationComplete: (results: OptimizationResult[]) => void
  isProcessing?: boolean
}

export default function OptimizationPanel({ 
  processedOrders, 
  pOrderResult, 
  onOptimizationComplete,
  isProcessing = false 
}: OptimizationPanelProps) {
  const [optimizationEngine, setOptimizationEngine] = useState<CostOptimizationEngine | null>(null)
  const [isInitializing, setIsInitializing] = useState(false)
  const [optimizationResults, setOptimizationResults] = useState<OptimizationResult[]>([])
  const [optimizationSummary, setOptimizationSummary] = useState<OptimizationSummary | null>(null)
  const [selectedConfiguration, setSelectedConfiguration] = useState<PackageConfiguration | null>(null)
  const [isOptimizing, setIsOptimizing] = useState(false)

  // Initialize optimization engine with fixed settings
  useEffect(() => {
    const initializeEngine = async () => {
      setIsInitializing(true)
      try {
        const engine = new CostOptimizationEngine({
          packageSplitThreshold: 0.20, // Fixed 20%
          enableRulesEngine: true,
          enableMixedProducts: true,
          dhlSurchargePercentage: 0, // Fixed 0%
          prioritizeExpress: false
        })
        
        await engine.initialize()
        setOptimizationEngine(engine)
      } catch (error) {
        console.error('Failed to initialize optimization engine:', error)
      } finally {
        setIsInitializing(false)
      }
    }

    initializeEngine()
  }, []) // Remove settings dependency

  // Show optimization is ready when engine is initialized
  useEffect(() => {
    if (optimizationEngine && processedOrders.length > 0) {
      console.log('Optimization engine ready for', processedOrders.length, 'orders')
    }
  }, [optimizationEngine, processedOrders.length])

  // Group orders by original order number for optimization
  const groupOrdersByOriginalOrder = useCallback((orders: OrderRow[]): Map<string, OrderRow[]> => {
    const groups = new Map<string, OrderRow[]>()
    
    orders.forEach(order => {
      // Extract original order number (remove P.Order# suffixes)
      const originalOrderNumber = order['Order #'].replace(/-\d+-\d+-\d+.*$/, '')
      
      if (!groups.has(originalOrderNumber)) {
        groups.set(originalOrderNumber, [])
      }
      groups.get(originalOrderNumber)!.push(order)
    })
    
    return groups
  }, [])

  // Run optimization
  const runOptimization = useCallback(async () => {
    if (!optimizationEngine || isOptimizing) return

    setIsOptimizing(true)
    try {
      // Group orders by original order number
      const orderGroups = groupOrdersByOriginalOrder(processedOrders)
      
      // Run optimization for each group
      const results = await optimizationEngine.optimizeOrders(orderGroups)
      
      // Generate summary
      const summary = optimizationEngine.generateSummary(results)
      
      setOptimizationResults(results)
      setOptimizationSummary(summary)
      onOptimizationComplete(results)
      
    } catch (error) {
      console.error('Optimization failed:', error)
    } finally {
      setIsOptimizing(false)
    }
  }, [optimizationEngine, processedOrders, groupOrdersByOriginalOrder, onOptimizationComplete, isOptimizing])

  // Format currency
  const formatCurrency = (amount: number): string => {
    return `$${amount.toFixed(2)}`
  }

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'optimal': return 'text-green-400'
      case 'warning': return 'text-yellow-400'
      case 'error': return 'text-red-400'
      default: return 'text-gray-400'
    }
  }

  if (isInitializing) {
    return (
      <CyberCard title="Package Optimization">
        <div className="flex items-center justify-center space-x-3">
          <CyberSpinner size="lg" />
          <span className="text-cyber-blue">Initializing optimization engine...</span>
        </div>
      </CyberCard>
    )
  }

  return (
    <div className="space-y-6">
      {/* Optimization Control */}
      <CyberCard title="Package Optimization">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">Ready to Optimize</h3>
              <p className="text-gray-400">
                {processedOrders.length} orders ready for package optimization
              </p>
            </div>
            <CyberButton
              onClick={runOptimization}
              disabled={!optimizationEngine || isOptimizing || isProcessing}
              className="px-8 py-3"
            >
              {isOptimizing ? 'Optimizing...' : 'Run Optimization'}
            </CyberButton>
          </div>

          {(!optimizationEngine || isProcessing) && (
            <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-[12px] p-4">
              <p className="text-yellow-400 text-sm">
                {!optimizationEngine ? '⚠️ Optimization engine initializing...' : '⚠️ Processing in progress...'}
              </p>
            </div>
          )}
        </div>
      </CyberCard>

      {/* Optimization Summary */}
      {optimizationSummary && (
        <CyberCard title="Optimization Summary">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-cyber-blue">
                {optimizationSummary.totalOrders}
              </div>
              <div className="text-sm text-gray-400">Total Orders</div>
            </div>

            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-green-400">
                {formatCurrency(optimizationSummary.totalSavings)}
              </div>
              <div className="text-sm text-gray-400">Total Savings</div>
            </div>

            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-cyber-magenta">
                {optimizationSummary.averageSavingsPercentage.toFixed(1)}%
              </div>
              <div className="text-sm text-gray-400">Avg Savings</div>
            </div>

            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-yellow-400">
                {optimizationSummary.optimalConfigurations}
              </div>
              <div className="text-sm text-gray-400">Optimal Configs</div>
            </div>
          </div>

          {/* Carrier Distribution */}
          <div className="mt-6">
            <h4 className="text-lg font-semibold text-white mb-4">Carrier Distribution</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(optimizationSummary.carrierDistribution).map(([carrier, count]) => (
                <div key={carrier} className="bg-gray-800/50 rounded-[8px] p-3 text-center">
                  <div className="text-lg font-bold text-cyan-400">{count}</div>
                  <div className="text-sm text-gray-400">{carrier}</div>
                </div>
              ))}
            </div>
          </div>
        </CyberCard>
      )}

      {/* Optimization Results */}
      {optimizationResults.length > 0 && (
        <CyberCard title="Optimization Results">
          <div className="space-y-4">
            {optimizationResults.map((result, index) => (
              <div key={result.orderId} className="bg-cyber-dark/30 rounded-[12px] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <h4 className="text-lg font-semibold text-white">
                      Order {result.orderId}
                    </h4>
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      result.errors.length > 0 
                        ? 'bg-red-900/30 text-red-400' 
                        : result.totalSavings > 0 
                          ? 'bg-green-900/30 text-green-400'
                          : 'bg-gray-900/30 text-gray-400'
                    }`}>
                      {result.errors.length > 0 ? 'Error' : 
                       result.totalSavings > 0 ? 'Optimized' : 'Standard'}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-cyber-blue">
                      {formatCurrency(result.optimalShippingCost)}
                    </div>
                    {result.totalSavings > 0 && (
                      <div className="text-sm text-green-400">
                        Saved {formatCurrency(result.totalSavings)} ({result.savingsPercentage.toFixed(1)}%)
                      </div>
                    )}
                  </div>
                </div>

                {/* Shipping Methods */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className="bg-gray-800/50 rounded-[8px] p-3">
                    <h5 className="text-sm font-medium text-cyan-400 mb-2">Optimal Carrier</h5>
                    <div className="text-white font-mono">
                      {result.shippingResults[0]?.cheapestQuote?.carrier || 'N/A'}
                    </div>
                    <div className="text-sm text-gray-400 mt-1">
                      {formatCurrency(result.optimalShippingCost)}
                    </div>
                  </div>
                  <div className="bg-gray-800/50 rounded-[8px] p-3">
                    <h5 className="text-sm font-medium text-orange-400 mb-2">Alternative Options</h5>
                    <div className="space-y-1">
                      {result.shippingResults[0]?.quotes.slice(0, 2).map((quote, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span className="text-gray-300">{quote.carrier}</span>
                          <span className="text-gray-400">{formatCurrency(quote.totalCost)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Package Configuration */}
                {result.optimalConfiguration && (
                  <div className="mt-4">
                    <h5 className="text-md font-semibold text-white mb-2">Package Configuration</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {result.optimalConfiguration.packages.map((pkg, pkgIndex) => (
                        <div key={pkg.id} className="bg-gray-800/50 rounded-[8px] p-3">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-medium text-cyan-400">
                              Package {pkgIndex + 1}
                            </span>
                            <span className="text-sm text-gray-400">
                              {pkg.weight.totalWeight.toFixed(2)}kg
                            </span>
                          </div>
                          <div className="text-xs text-gray-400">
                            {pkg.items.length} items • {pkg.weight.breakdown.items.length} types
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Applied Rules */}
                {result.appliedRules.length > 0 && (
                  <div className="mt-4">
                    <h5 className="text-md font-semibold text-white mb-2">Applied Rules</h5>
                    <div className="flex flex-wrap gap-2">
                      {result.appliedRules.map((rule, ruleIndex) => (
                        <span key={ruleIndex} className="px-2 py-1 bg-blue-900/30 text-blue-400 rounded text-xs">
                          {rule}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Warnings and Errors */}
                {(result.warnings.length > 0 || result.errors.length > 0) && (
                  <div className="mt-4">
                    <h5 className="text-md font-semibold text-white mb-2">Issues</h5>
                    <div className="space-y-2">
                      {result.warnings.map((warning, idx) => (
                        <div key={idx} className="bg-yellow-900/20 border border-yellow-500/30 rounded-[8px] p-2">
                          <p className="text-yellow-400 text-sm">⚠️ {warning}</p>
                        </div>
                      ))}
                      {result.errors.map((error, idx) => (
                        <div key={idx} className="bg-red-900/20 border border-red-500/30 rounded-[8px] p-2">
                          <p className="text-red-400 text-sm">❌ {error}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CyberCard>
      )}
    </div>
  )
} 