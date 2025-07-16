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

interface OptimizationSettings {
  packageSplitThreshold: number
  enableRulesEngine: boolean
  enableMixedProducts: boolean
  dhlSurchargePercentage: number
  prioritizeExpress: boolean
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
  const [settings, setSettings] = useState<OptimizationSettings>({
    packageSplitThreshold: 20,
    enableRulesEngine: true,
    enableMixedProducts: true,
    dhlSurchargePercentage: 0,
    prioritizeExpress: false
  })

  // Initialize optimization engine
  useEffect(() => {
    const initializeEngine = async () => {
      setIsInitializing(true)
      try {
        const engine = new CostOptimizationEngine({
          packageSplitThreshold: settings.packageSplitThreshold / 100,
          enableRulesEngine: settings.enableRulesEngine,
          enableMixedProducts: settings.enableMixedProducts,
          dhlSurchargePercentage: settings.dhlSurchargePercentage,
          prioritizeExpress: settings.prioritizeExpress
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
  }, [settings])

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

  // Update settings
  const updateSettings = useCallback((newSettings: Partial<OptimizationSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }))
  }, [])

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
      {/* Optimization Settings */}
      <CyberCard title="Optimization Settings">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Package Split Threshold ({settings.packageSplitThreshold}%)
            </label>
            <input
              type="range"
              min="10"
              max="50"
              value={settings.packageSplitThreshold}
              onChange={(e) => updateSettings({ packageSplitThreshold: parseInt(e.target.value) })}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>10%</span>
              <span>50%</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              DHL Surcharge ({settings.dhlSurchargePercentage}%)
            </label>
            <input
              type="range"
              min="0"
              max="20"
              value={settings.dhlSurchargePercentage}
              onChange={(e) => updateSettings({ dhlSurchargePercentage: parseInt(e.target.value) })}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>0%</span>
              <span>20%</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enableRulesEngine}
                onChange={(e) => updateSettings({ enableRulesEngine: e.target.checked })}
                className="w-4 h-4 text-cyber-blue bg-gray-700 border-gray-600 rounded focus:ring-cyber-blue"
              />
              <span className="text-sm text-gray-300">Enable Rules Engine</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enableMixedProducts}
                onChange={(e) => updateSettings({ enableMixedProducts: e.target.checked })}
                className="w-4 h-4 text-cyber-blue bg-gray-700 border-gray-600 rounded focus:ring-cyber-blue"
              />
              <span className="text-sm text-gray-300">Mixed Products</span>
            </label>
          </div>

          <div className="flex justify-end">
            <CyberButton
              onClick={runOptimization}
              disabled={!optimizationEngine || isOptimizing || isProcessing}
              className="px-6 py-2"
            >
              {isOptimizing ? 'Optimizing...' : 'Run Optimization'}
            </CyberButton>
          </div>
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
            <h4 className="text-lg font-semibold text-white mb-3">Carrier Distribution</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {Object.entries(optimizationSummary.carrierDistribution).map(([carrier, count]) => (
                <div key={carrier} className="bg-gray-800/50 rounded-[8px] p-3 text-center">
                  <div className="text-lg font-bold text-cyan-400">{count}</div>
                  <div className="text-xs text-gray-400">{carrier}</div>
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                  <div className="text-center">
                    <div className="text-xl font-bold text-white">
                      {result.originalOrders.length}
                    </div>
                    <div className="text-sm text-gray-400">Items</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xl font-bold text-white">
                      {result.optimalConfiguration?.packages.length || 0}
                    </div>
                    <div className="text-sm text-gray-400">Packages</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xl font-bold text-white">
                      {result.recommendedSplit === 'multi' ? 'Multi' : 'Single'}
                    </div>
                    <div className="text-sm text-gray-400">Split</div>
                  </div>
                </div>

                {/* Configuration Details */}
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
                  <div className="mt-4 space-y-2">
                    {result.warnings.length > 0 && (
                      <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-[8px] p-3">
                        <h6 className="text-sm font-medium text-yellow-400 mb-1">Warnings</h6>
                        <ul className="text-xs text-yellow-300 space-y-1">
                          {result.warnings.map((warning, wIndex) => (
                            <li key={wIndex}>• {warning}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {result.errors.length > 0 && (
                      <div className="bg-red-900/20 border border-red-500/30 rounded-[8px] p-3">
                        <h6 className="text-sm font-medium text-red-400 mb-1">Errors</h6>
                        <ul className="text-xs text-red-300 space-y-1">
                          {result.errors.map((error, eIndex) => (
                            <li key={eIndex}>• {error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Export Results */}
          <div className="mt-6 flex justify-end">
            <CyberButton
              onClick={() => {
                if (optimizationEngine) {
                  const csvContent = optimizationEngine.exportResultsToCSV(optimizationResults)
                  const blob = new Blob([csvContent], { type: 'text/csv' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `optimization-results-${new Date().toISOString().split('T')[0]}.csv`
                  a.click()
                  URL.revokeObjectURL(url)
                }
              }}
              variant="outline"
            >
              Export Results CSV
            </CyberButton>
          </div>
        </CyberCard>
      )}
    </div>
  )
} 