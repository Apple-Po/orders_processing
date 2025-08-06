import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { OrderRow } from '@/types'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { OptimizationResult, OptimizationSummary } from '@/lib/cost-optimization-engine'
import { POrderGenerationResult } from '@/lib/porder-generator'
import { OptimizationProgress } from './OptimizationProgress'
import { RevolutionaryActionDropdown } from './RevolutionaryActionDropdown'

// Define optimization steps
interface OptimizationStep {
  id: string
  name: string
  description: string
  status: 'pending' | 'in_progress' | 'completed' | 'error'
  progress: number
}

interface OptimizationPanelProps {
  processedOrders: OrderRow[]
  pOrderResult: POrderGenerationResult
  onOptimizationComplete?: (results: OptimizationResult[], summary: OptimizationSummary) => void
  onOptimizationStart?: () => void
  isProcessing?: boolean
  uploadedOrders: OrderRow[]
  selectedDate: Date
  selectedDateLabel: string
  processingHistory: Array<{
    step: string
    status: 'completed' | 'error'
    timestamp: Date
    details: string
  }>
  validationErrors: any[]
}

const OPTIMIZATION_STEPS: OptimizationStep[] = [
  {
    id: 'validation',
    name: 'Order Validation',
    description: 'Validating order data and applying business rules',
    status: 'pending',
    progress: 0
  },
  {
    id: 'configs',
    name: 'Package Configurations',
    description: 'Generating optimal package configurations',
    status: 'pending',
    progress: 0
  },
  {
    id: 'shipping',
    name: 'Shipping Calculations',
    description: 'Calculating shipping costs for all carriers',
    status: 'pending',
    progress: 0
  },
  {
    id: 'optimization',
    name: 'Cost Optimization',
    description: 'Finding optimal shipping solutions',
    status: 'pending',
    progress: 0
  },
  {
    id: 'finalization',
    name: 'Results Finalization',
    description: 'Generating final recommendations and savings',
    status: 'pending',
    progress: 0
  }
]

export default function OptimizationPanel({
  processedOrders,
  pOrderResult,
  onOptimizationComplete,
  onOptimizationStart,
  isProcessing = false,
  uploadedOrders,
  selectedDate,
  selectedDateLabel,
  processingHistory,
  validationErrors
}: OptimizationPanelProps) {
  
  const [optimizationResults, setOptimizationResults] = useState<OptimizationResult[]>([])
  const [optimizationSummary, setOptimizationSummary] = useState<OptimizationSummary | null>(null)
  const [optimizationSteps, setOptimizationSteps] = useState<OptimizationStep[]>(OPTIMIZATION_STEPS)
  const [showLoader, setShowLoader] = useState<boolean>(false)
  const [hasRun, setHasRun] = useState<boolean>(false)
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  
  // Optimization engine reference
  const optimizingRef = useRef<boolean>(false)
  
  // Resize states for error sections
  const [optimizationErrorsHeight, setOptimizationErrorsHeight] = useState<number>(240) // 15rem = 240px
  const [validationErrorsHeight, setValidationErrorsHeight] = useState<number>(320) // 20rem = 320px
  const [isResizingOptErrors, setIsResizingOptErrors] = useState<boolean>(false)
  const [isResizingValErrors, setIsResizingValErrors] = useState<boolean>(false)
  const [showOptErrorsResize, setShowOptErrorsResize] = useState<boolean>(false)
  const [showValErrorsResize, setShowValErrorsResize] = useState<boolean>(false)

  console.log('🏗️ OptimizationPanel mounted - FIXED VERSION')

  useEffect(() => {
    return () => {
      console.log('🗑️ OptimizationPanel unmounted - FIXED VERSION')
    }
  }, [])

  // Get optimization engine instance
  const getOptimizationEngine = useCallback(async () => {
    try {
      const { CostOptimizationEngine } = await import('@/lib/cost-optimization-engine')
      return new CostOptimizationEngine()
    } catch (error) {
      console.error('❌ Failed to create/initialize optimization engine:', error)
      return null
    }
  }, [])

  // Update optimization progress
  const updateOptimizationProgress = useCallback((progress: any) => {
    setOptimizationSteps(prev => prev.map(step => {
      if (step.id === progress.currentStep) {
        return {
          ...step,
          status: progress.progress === 100 ? 'completed' : 'in_progress',
          progress: progress.progress
        }
      }
      return step
    }))
  }, [])

  // Show loader effect
  useEffect(() => {
    console.log('🔍 showLoader changed to:', showLoader)
  }, [showLoader])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveDropdown(null)
    if (activeDropdown) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [activeDropdown])

  // Mouse event handlers for optimization errors resize
  const handleOptimizationErrorsResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizingOptErrors(true)

    const startY = e.clientY
    const startHeight = optimizationErrorsHeight

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY
      const newHeight = Math.max(120, Math.min(600, startHeight + deltaY))
      setOptimizationErrorsHeight(newHeight)
    }

    const handleMouseUp = () => {
      setIsResizingOptErrors(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [optimizationErrorsHeight])

  // Mouse event handlers for validation errors resize
  const handleValidationErrorsResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizingValErrors(true)

    const startY = e.clientY
    const startHeight = validationErrorsHeight

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY
      const newHeight = Math.max(120, Math.min(600, startHeight + deltaY))
      setValidationErrorsHeight(newHeight)
    }

    const handleMouseUp = () => {
      setIsResizingValErrors(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [validationErrorsHeight])

  // Calculate whether to show resize handles based on content
  useEffect(() => {
    if (optimizationResults.length > 0) {
      const optimizationErrors = optimizationResults.flatMap(result => 
        result.errors.map(error => ({ orderId: result.orderId, error, type: 'Optimization Error' }))
      )
      
      // Estimate if content exceeds container height
      const estimatedHeight = optimizationErrors.length * 85 // Rough estimate per error
      setShowOptErrorsResize(estimatedHeight > optimizationErrorsHeight)
    }
    
    if (validationErrors.length > 0) {
      const estimatedHeight = validationErrors.length * 95 // Rough estimate per error
      setShowValErrorsResize(estimatedHeight > validationErrorsHeight)
    }
  }, [optimizationResults, validationErrors, optimizationErrorsHeight, validationErrorsHeight])

  // Helper function to determine shipping method from order group
  const determineShippingMethod = useCallback((orderGroup: OrderRow[]): 'Express' | 'Standard' => {
    // Extract shipping methods from all orders in the group
    const shippingMethods = orderGroup
      .map(order => order['shipping method'])
      .filter(method => method) // Filter out undefined/null methods
    
    const uniqueMethods = Array.from(new Set(shippingMethods))
    
    // If mixed methods in group, prioritize Express (as per business rules)
    if (uniqueMethods.includes('Express')) {
      return 'Express'
    }
    
    // Default to Standard if no Express found
    return 'Standard'
  }, [])

  // Enhanced error message formatter for optimization errors
  const enhanceErrorMessage = useCallback((originalError: string, orderId: string): string => {
    // Weight limit errors - matches patterns like "YUN Standard not available for CA. Weight 29.99kg outside limits"
    if (originalError.includes('Weight') && originalError.includes('outside limits')) {
      const weightMatch = originalError.match(/Weight (\d+\.?\d*)kg/)
      const weight = weightMatch ? weightMatch[1] : 'unknown'
      const countryMatch = originalError.match(/for ([A-Z]{2})/)
      const country = countryMatch ? countryMatch[1] : 'destination'
      
      return `❌ Weight Limitation Issue

📦 Package Weight: ${weight}kg
🚫 Problem: Weight exceeds carrier limits for ${country}
📋 Details: Most carriers have weight restrictions (typically 25-30kg max)
💡 Solutions:
   • Split into multiple smaller packages
   • Use specialized heavy freight carriers
   • Consider different shipping destinations

🔍 Technical Details: ${originalError}`
    }
    
    // No shipping options available
    if (originalError.includes('not available') && !originalError.includes('Weight')) {
      const countryMatch = originalError.match(/for ([A-Z]{2})/)
      const country = countryMatch ? countryMatch[1] : 'this destination'
      
      return `❌ No Shipping Options Available

🚫 Problem: No carriers can handle this package to ${country}
📋 Possible Causes:
   • Destination restrictions
   • Product type limitations
   • Carrier service unavailability
💡 Solutions:
   • Check if Express shipping is available
   • Verify destination country code
   • Contact carrier for special arrangements

🔍 Technical Details: ${originalError}`
    }
    
    // No valid package configurations
    if (originalError.includes('No valid package configurations')) {
      return `❌ Package Configuration Error

🚫 Problem: Unable to create valid shipping packages
📋 Possible Causes:
   • Product dimensions/weight incompatible
   • Carrier restrictions for this combination
   • Invalid product specifications
💡 Solutions:
   • Review product specifications
   • Check carrier requirements
   • Verify package dimensions and weight

🔍 Technical Details: ${originalError}`
    }
    
    // Missing required fields
    if (originalError.includes('Missing') && (originalError.includes('Product Type') || originalError.includes('EU SIZE') || originalError.includes('Seller'))) {
      return `❌ Missing Required Information

🚫 Problem: Required order data is missing
📋 Missing Fields: Check the technical details below
💡 Solutions:
   • Complete all required product information
   • Verify order data before processing
   • Re-upload with complete data

🔍 Technical Details: ${originalError}`
    }
    
    // Generic fallback - return enhanced version of original error
    return `❌ Optimization Error

🚫 Problem: Order processing failed during optimization
💡 Solution: Review the technical details below and contact support if needed

🔍 Technical Details: ${originalError}`
  }, [])

  // Run optimization
  const handleOptimization = useCallback(async () => {
    if (optimizingRef.current) {
      console.log('⚠️ Optimization blocked - already optimizing')
      return
    }

    const engine = await getOptimizationEngine()
    if (!engine) {
      console.log('⚠️ Optimization blocked - failed to get engine')
      return
    }

    console.log('🚀 Starting optimization')
    const startTime = Date.now()
    optimizingRef.current = true
    setShowLoader(true)
    setHasRun(true)
    onOptimizationStart?.()
    
    // Reset steps
    setOptimizationSteps(OPTIMIZATION_STEPS.map(step => ({ ...step, status: 'pending', progress: 0 })))
    
    try {
      // Use all processed orders, including those not eligible for P.Order# generation (like MCCH)
      const ordersWithPOrderNumbers = pOrderResult.processedOrders
        .map((order: any) => ({
          ...order.originalOrder,
          'P. Order #': order.pOrderNumber || order.originalOrder['Order #'] // Use original order # for non-eligible orders
        })) as OrderRow[]
      
      // Group orders by original order number
      const orderGroups = new Map<string, OrderRow[]>()
      ordersWithPOrderNumbers.forEach(order => {
        const orderId = order['Order #'].replace(/-S\d+.*$/, '')
        const existingGroup = orderGroups.get(orderId) || []
        existingGroup.push(order)
        orderGroups.set(orderId, existingGroup)
      })
      
      // Process each order group with its appropriate shipping method
      const allResults: OptimizationResult[] = []
      const totalGroups = Array.from(orderGroups.entries()).length
      let processedGroups = 0
      
      for (const [destination, orderGroup] of Array.from(orderGroups.entries())) {
        // Determine the shipping method for this specific group
        const shippingMethod = orderGroup[0]['shipping method']
        
        console.log(`Processing group ${destination}: ${shippingMethod} shipping (${orderGroup.length} orders)`)
        
        // Create a single-group map for this iteration
        const singleGroupMap = new Map([[destination, orderGroup]])
        
        // Run optimization for this specific group with its shipping method
        const groupResults = await engine.optimizeOrders(
          singleGroupMap,
          shippingMethod,
          (progress) => {
            // Update progress based on current group + overall progress
            const overallProgress = {
              ...progress,
              details: `${progress.details} (Group ${processedGroups + 1}/${totalGroups} - ${shippingMethod})`
            }
            updateOptimizationProgress(overallProgress)
          }
        )
        
        allResults.push(...groupResults)
        processedGroups++
      }
      
      // Mark all steps as completed
      setOptimizationSteps(prev => prev.map(step => ({ ...step, status: 'completed', progress: 100 })))
      
      // Generate summary from all results
      const summary = engine.generateSummary(allResults)
      
      setOptimizationResults(allResults)
      setOptimizationSummary(summary)
      
      const endTime = Date.now()
      console.log(`✅ Optimization completed in ${endTime - startTime}ms`)
      console.log(`📊 Results: ${allResults.length} orders processed`)
      
      // Call completion callback
      onOptimizationComplete?.(allResults, summary)
      
    } catch (error) {
      console.error('Optimization failed:', error)
      setOptimizationSteps(prev => prev.map(step => 
        step.status === 'in_progress' ? { ...step, status: 'error' } : step
      ))
    } finally {
      optimizingRef.current = false
      setShowLoader(false)
    }
  }, [pOrderResult, onOptimizationComplete, onOptimizationStart, updateOptimizationProgress, getOptimizationEngine, enhanceErrorMessage])

  // Memoized optimization summary stats
  const summaryStats = useMemo(() => {
    if (!optimizationSummary) return null
    
    return {
      totalOrders: optimizationSummary.totalOrders,
      totalSavings: optimizationSummary.totalSavings,
      averageSavings: optimizationSummary.averageSavings,
      optimizedOrders: optimizationSummary.optimizedOrders,
      standardOrders: optimizationSummary.standardOrders
    }
  }, [optimizationSummary])

  return (
    <div className="space-y-6">
      <CyberCard title="Package & Shipping Optimization" glow>
        <div className="space-y-6">
          {/* Optimization Controls */}
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-white">
                Ready for Cost Optimization
              </h3>
              <p className="text-sm text-gray-400">
                {pOrderResult.processedOrders.length} orders ready for shipping optimization
              </p>
            </div>
            
            <CyberButton
              onClick={handleOptimization}
              disabled={isProcessing || showLoader || pOrderResult.processedOrders.length === 0}
              className="min-w-[140px]"
            >
              {showLoader ? 'Optimizing...' : 'Run Optimization'}
            </CyberButton>
          </div>

          {/* Optimization Progress */}
          {(showLoader || hasRun) && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-md font-medium text-cyan-400">Optimization Progress</h4>
                {showLoader && (
                  <div className="flex items-center space-x-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-cyan-400"></div>
                    <span className="text-sm text-gray-400">Processing...</span>
                  </div>
                )}
              </div>
              
              <div className="space-y-3">
                {optimizationSteps.map((step, index) => (
                  <OptimizationProgress key={step.id} step={step} />
                ))}
              </div>
            </div>
          )}

          {/* Optimization Summary */}
          {summaryStats && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-gray-900/30 rounded-[12px] border border-gray-700">
              <div className="text-center">
                <div className="text-xl font-bold text-cyan-400">{summaryStats.totalOrders}</div>
                <div className="text-xs text-gray-400">Total Orders</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-green-400">${summaryStats.totalSavings.toFixed(2)}</div>
                <div className="text-xs text-gray-400">Total Savings</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-blue-400">${summaryStats.averageSavings.toFixed(2)}</div>
                <div className="text-xs text-gray-400">Avg Savings</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-purple-400">{summaryStats.optimizedOrders}</div>
                <div className="text-xs text-gray-400">Optimized</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-gray-400">{summaryStats.standardOrders}</div>
                <div className="text-xs text-gray-400">Standard</div>
              </div>
            </div>
          )}

          {/* Optimization Errors Section */}
          {optimizationResults.length > 0 && (() => {
            const optimizationErrors = optimizationResults.flatMap(result => 
              result.errors.map(error => ({
                orderId: result.orderId.replace(/-S\d+.*$/, ''),
                error: enhanceErrorMessage(error, result.orderId),
                originalError: error, // Keep original for debugging
                type: 'Optimization Error'
              }))
            ).concat(
              optimizationResults.flatMap(result => 
                result.warnings.map(warning => ({
                  orderId: result.orderId.replace(/-S\d+.*$/, ''),
                  error: warning, // Keep warnings as-is for now
                  originalError: warning,
                  type: 'Warning'
                }))
              )
            )
            
            return optimizationErrors.length > 0 ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-orange-400 font-medium">
                    ⚠️ {optimizationErrors.filter(e => e.type === 'Optimization Error').length} Optimization Error{optimizationErrors.filter(e => e.type === 'Optimization Error').length !== 1 ? 's' : ''} Found
                    {optimizationErrors.filter(e => e.type === 'Warning').length > 0 && 
                      `, ${optimizationErrors.filter(e => e.type === 'Warning').length} Warning${optimizationErrors.filter(e => e.type === 'Warning').length !== 1 ? 's' : ''}`
                    }
                  </p>
                </div>
                
                <div className="relative">
                  <div 
                    className={`overflow-y-auto space-y-2 pr-2 ${
                      isResizingOptErrors ? '' : 'transition-all duration-200'
                    }`}
                    style={{ 
                      height: `${optimizationErrorsHeight}px`,
                      maxHeight: `${optimizationErrorsHeight}px`
                    }}
                  >
                  {optimizationErrors.map((error, index) => (
                    <div key={index} className={`border rounded-[12px] p-3 ${
                      error.type === 'Optimization Error' 
                        ? 'bg-red-900/20 border-red-500/30' 
                        : 'bg-yellow-900/20 border-yellow-500/30'
                    }`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`font-mono text-sm ${
                              error.type === 'Optimization Error' ? 'text-red-400' : 'text-yellow-400'
                            }`}>
                              Order {error.orderId}
                            </span>
                            <span className="text-gray-400">•</span>
                            <span className={`text-xs px-2 py-1 rounded ${
                              error.type === 'Optimization Error' 
                                ? 'bg-red-900/30 text-red-400' 
                                : 'bg-yellow-900/30 text-yellow-400'
                            }`}>
                              {error.type}
                            </span>
                          </div>
                          <div className={`text-sm ${
                            error.type === 'Optimization Error' ? 'text-red-300' : 'text-yellow-300'
                          }`}>
                            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                              {error.error}
                            </pre>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  </div>
                  
                  {/* Drag Resize Handle - Only show when scrollbar is present */}
                  {showOptErrorsResize && (
                    <div 
                      className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyan-500/20 hover:bg-cyan-500/40 rounded-tl-lg border-l-2 border-t-2 border-cyan-500/50 transition-colors ${isResizingOptErrors ? 'bg-cyan-500/60' : ''}`}
                      onMouseDown={handleOptimizationErrorsResize}
                      title="Drag to resize error section height"
                    >
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-2 h-2 border-r-2 border-b-2 border-cyan-500/70 transform rotate-45"></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null
          })()}

          {/* Validation Errors Section */}
          {validationErrors.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-red-400 font-medium">
                  ⚠️ {validationErrors.length} Validation Error{validationErrors.length !== 1 ? 's' : ''} Found
                </p>
              </div>
              
              <div className="relative">
                <div 
                  className={`overflow-y-auto space-y-2 pr-2 ${
                    isResizingValErrors ? '' : 'transition-all duration-200'
                  }`}
                  style={{ 
                    height: `${validationErrorsHeight}px`,
                    maxHeight: `${validationErrorsHeight}px`
                  }}
                >
                {validationErrors.map((error, index) => (
                  <div key={index} className="bg-red-900/20 border border-red-500/30 rounded-[12px] p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-red-400 font-mono text-sm">Row {error.row}</span>
                          <span className="text-gray-400">•</span>
                          <span className="text-cyan-400 font-mono text-sm">{error.field}</span>
                        </div>
                        <p className="text-red-300 text-sm">{error.message}</p>
                        {error.value && (
                          <p className="text-gray-400 text-xs mt-1 font-mono">
                            Value: "{error.value}"
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                </div>
                
                {/* Drag Resize Handle - Only show when scrollbar is present */}
                {showValErrorsResize && (
                  <div 
                    className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyan-500/20 hover:bg-cyan-500/40 rounded-tl-lg border-l-2 border-t-2 border-cyan-500/50 transition-colors ${isResizingValErrors ? 'bg-cyan-500/60' : ''}`}
                    onMouseDown={handleValidationErrorsResize}
                    title="Drag to resize error section height"
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-2 h-2 border-r-2 border-b-2 border-cyan-500/70 transform rotate-45"></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CyberCard>
    </div>
  )
}