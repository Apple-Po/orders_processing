'use client'

import { useState, useCallback, useEffect } from 'react'
import { OrderRow } from './CsvUploader'
import { POrderGenerationResult } from '@/lib/porder-generator'
import { CostOptimizationEngine, OptimizationResult, OptimizationSummary, OptimizationProgress as OptimizationProgressType } from '@/lib/cost-optimization-engine'
import { PackageConfiguration } from '@/lib/package-configuration-generator'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import OptimizationProgress from './OptimizationProgress'
import OptimizationResultsTable from './OptimizationResultsTable'
import { OptimizationStep } from './OptimizationProgress'

interface OptimizationPanelProps {
  processedOrders: OrderRow[]
  pOrderResult: POrderGenerationResult
  onOptimizationComplete: (results: OptimizationResult[]) => void
  isProcessing?: boolean
}

const OPTIMIZATION_STEPS: OptimizationStep[] = [
  { 
    id: 'validation', 
    title: 'Order Validation', 
    description: 'Validating order data and applying business rules',
    status: 'pending',
    progress: 0
  },
  { 
    id: 'configs', 
    title: 'Package Configuration', 
    description: 'Generating all possible package combinations',
    status: 'pending',
    progress: 0
  },
  { 
    id: 'shipping', 
    title: 'Shipping Cost Calculation', 
    description: 'Calculating shipping costs for each carrier',
    status: 'pending',
    progress: 0
  },
  { 
    id: 'selection', 
    title: 'Optimal Selection', 
    description: 'Selecting best configuration based on cost savings',
    status: 'pending',
    progress: 0
  },
  { 
    id: 'finalization', 
    title: 'Results Finalization', 
    description: 'Preparing final optimization results',
    status: 'pending',
    progress: 0
  }
]

export default function OptimizationPanel({ 
  processedOrders, 
  pOrderResult, 
  onOptimizationComplete,
  isProcessing = false 
}: OptimizationPanelProps) {
  const [optimizationEngine, setOptimizationEngine] = useState<CostOptimizationEngine | null>(null)
  const [isInitializing, setIsInitializing] = useState(false)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [optimizationResults, setOptimizationResults] = useState<OptimizationResult[]>([])
  const [optimizationSummary, setOptimizationSummary] = useState<OptimizationSummary | null>(null)
  const [optimizationSteps, setOptimizationSteps] = useState<OptimizationStep[]>(OPTIMIZATION_STEPS)
  const [hasRun, setHasRun] = useState(false)

  // Initialize optimization engine
  useEffect(() => {
    const initializeEngine = async () => {
      setIsInitializing(true)
      try {
        const engine = new CostOptimizationEngine({
          packageSplitThreshold: 0.20, // 20% threshold
          enableRulesEngine: true,
          enableMixedProducts: true,
          dhlSurchargePercentage: 0,
          prioritizeExpress: false
        })
        
        await engine.initialize()
        setOptimizationEngine(engine)
      } catch (error) {
        console.error('Failed to initialize optimization engine:', error)
        setOptimizationSteps(prev => prev.map(step => ({ ...step, status: 'error' })))
      } finally {
        setIsInitializing(false)
      }
    }

    initializeEngine()
  }, [])

  // Group orders by original order number for optimization
  const groupOrdersByOriginalOrder = useCallback((orders: OrderRow[]): Map<string, OrderRow[]> => {
    const groups = new Map<string, OrderRow[]>()
    
    orders.forEach(order => {
      // Extract original order number (remove -S1, -S2, etc. suffixes from OrderDesk)
      const originalOrderNumber = order['Order #'].replace(/-S\d+.*$/, '')
      
      if (!groups.has(originalOrderNumber)) {
        groups.set(originalOrderNumber, [])
      }
      groups.get(originalOrderNumber)!.push(order)
    })
    
    return groups
  }, [])

  // Update optimization progress
  const updateOptimizationProgress = useCallback((progress: OptimizationProgressType) => {
    setOptimizationSteps(prev => prev.map(step => {
      if (step.id === progress.currentStep) {
        return {
          ...step,
          status: progress.progress === 100 ? 'completed' : 'in_progress',
          progress: progress.progress,
          details: progress.details
        }
      }
      return step
    }))
  }, [])

  // Run optimization
  const runOptimization = useCallback(async () => {
    if (!optimizationEngine || isOptimizing) return

    setIsOptimizing(true)
    setHasRun(true)
    
    // Reset steps
    setOptimizationSteps(OPTIMIZATION_STEPS.map(step => ({ ...step, status: 'pending', progress: 0 })))
    
    try {
      // Group orders by original order number
      const orderGroups = groupOrdersByOriginalOrder(processedOrders)
      
      // Run optimization for each group with progress tracking
      const results = await optimizationEngine.optimizeOrders(
        orderGroups, 
        'Standard',
        updateOptimizationProgress
      )
      
      // Mark all steps as completed
      setOptimizationSteps(prev => prev.map(step => ({ ...step, status: 'completed', progress: 100 })))
      
      // Generate summary
      const summary = optimizationEngine.generateSummary(results)
      
      setOptimizationResults(results)
      setOptimizationSummary(summary)
      onOptimizationComplete(results)
      
    } catch (error) {
      console.error('Optimization failed:', error)
      setOptimizationSteps(prev => prev.map(step => ({ 
        ...step, 
        status: step.status === 'in_progress' ? 'error' : step.status 
      })))
    } finally {
      setIsOptimizing(false)
    }
  }, [optimizationEngine, processedOrders, groupOrdersByOriginalOrder, onOptimizationComplete, updateOptimizationProgress, isOptimizing])

  // Format currency
  const formatCurrency = (amount: number): string => {
    return `$${amount.toFixed(2)}`
  }

  if (isInitializing) {
    return (
      <CyberCard title="Package Optimization">
        <div className="flex items-center justify-center space-x-3 py-8">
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
              className="px-8 py-3 text-lg font-semibold"
            >
              {isOptimizing ? 'OPTIMIZING...' : 'RUN OPTIMIZATION'}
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

      {/* Optimization Progress */}
      {(isOptimizing || hasRun) && (
        <OptimizationProgress 
          steps={optimizationSteps}
          isActive={isOptimizing}
        />
      )}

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

      {/* Optimization Results Table */}
      {optimizationResults.length > 0 && (
        <OptimizationResultsTable 
          results={optimizationResults}
          showDetails={true}
        />
      )}
    </div>
  )
}