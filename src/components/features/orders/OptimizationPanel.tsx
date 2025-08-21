'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import CyberLoader from '@/components/ui/CyberLoader'
import { OrderRow } from '@/types'
import { CostOptimizationEngine, OptimizationResult, OptimizedPackage, OptimizedConfiguration } from '@/lib/cost-optimization-engine'
import { ValidationSummary } from '@/lib/post-processing-validator'
import { ShipmentNumberGenerator } from '@/lib/shipment-number-generator'
import OptimizationProgress from './OptimizationProgress'
import OptimizationResultsTable from './OptimizationResultsTable'
import ValidationResultsPanel from './ValidationResultsPanel'
import { OptimizationStep } from './OptimizationProgress'

// Map shipping methods to carrier codes
const SHIPPING_METHOD_MAP = {
  // SF Express methods (actual method names from carrier data)
  'EXDCD': 'EXDCD',
  'SF EXDCD': 'SF EXDCD', // Keep backward compatibility
  'SF e-packet': 'SF e-packet',
  // Yun methods
  'Yun': 'Yun',
  'Yun Island': 'Yun Island',
  'Yun A01': 'Yun A01',
  // Other carriers
  'CP e-packet': 'CP e-packet',
  'DHL': 'DHL',
  '4PX': '4PX', // 4PX carrier
  // Common optimization result variations that need mapping
  'China Post e-packet': 'CP e-packet',
  'China Post': 'CP e-packet', // Default China Post to e-packet
  'e-packet': 'e-packet' // Raw method name from carrier data
} as const

type ShippingMethod = keyof typeof SHIPPING_METHOD_MAP

interface OptimizationPanelProps {
  processedOrders: OrderRow[]
  pOrderResult: any // POrderGenerationResult type is not defined in this file
  onOptimizationComplete: (results: OptimizationResult[]) => void
  onOptimizationStart?: () => void
  isProcessing?: boolean
  uploadedOrders: OrderRow[]
  selectedDate: Date | null
  selectedDateLabel: string
  processingHistory: Array<{
    step: string
    status: 'completed' | 'error'
    timestamp: Date
    details?: string
  }>
  validationSummary?: ValidationSummary | null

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
  onOptimizationStart,
  isProcessing = false,
  uploadedOrders,
  selectedDate,
  selectedDateLabel,
  processingHistory,
  validationSummary
}: OptimizationPanelProps) {
  const [optimizationEngine, setOptimizationEngine] = useState<CostOptimizationEngine | null>(null)
  const [isInitializing, setIsInitializing] = useState(false) // Start as false - no initialization needed
  const [showLoader, setShowLoader] = useState(false)
  const optimizingRef = useRef(false)
  
  // Debug component lifecycle - FIXED VERSION
  useEffect(() => {
    console.log('🏗️ OptimizationPanel mounted - FIXED VERSION')
    return () => {
      console.log('🗑️ OptimizationPanel unmounted - FIXED VERSION')
      // Reset ref on unmount to prevent stale state
      optimizingRef.current = false
    }
  }, [])

  // Debug showLoader changes
  useEffect(() => {
    console.log(`🔍 showLoader changed to: ${showLoader}`)
  }, [showLoader])
  const [optimizationResults, setOptimizationResults] = useState<OptimizationResult[]>([])
  const [optimizationSummary, setOptimizationSummary] = useState<any | null>(null) // OptimizationSummary type is not defined in this file
  const [optimizationSteps, setOptimizationSteps] = useState<OptimizationStep[]>(OPTIMIZATION_STEPS)
  const [hasRun, setHasRun] = useState(false)
  
  // Error section resize state
  const [optimizationErrorsHeight, setOptimizationErrorsHeight] = useState<number>(240) // 15rem = 240px
  const [isResizingOptErrors, setIsResizingOptErrors] = useState<boolean>(false)
  const [showOptErrorsResize, setShowOptErrorsResize] = useState<boolean>(false)

  // Create and initialize optimization engine lazily when needed
  const getOptimizationEngine = useCallback(async () => {
    if (!optimizationEngine) {
      try {
        console.log('🚀 Creating optimization engine on demand')
        const engine = new CostOptimizationEngine({
          packageSplitThreshold: 0.20,
          enableRulesEngine: true,
          enableMixedProducts: true,
          dhlSurchargePercentage: 0,
          prioritizeExpress: false
        })
        console.log('🔧 Initializing optimization engine...')
        await engine.initialize()
        setOptimizationEngine(engine)
        console.log('✅ Optimization engine created and initialized successfully')
        return engine
      } catch (error) {
        console.error('❌ Failed to create/initialize optimization engine:', error)
        return null
      }
    }
    return optimizationEngine
  }, [optimizationEngine])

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
  const updateOptimizationProgress = useCallback((progress: any) => { // OptimizationProgressType type is not defined in this file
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

  // Drag-to-resize handlers for error sections
  const handleOptimizationErrorsResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsResizingOptErrors(true)
    
    const startY = e.clientY
    const startHeight = optimizationErrorsHeight
    
    // Disable text selection during drag
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'ns-resize'
    
    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      const deltaY = e.clientY - startY
      const newHeight = Math.max(120, Math.min(600, startHeight + deltaY)) // Min 120px, max 600px
      
      // Use requestAnimationFrame for smoother updates
      requestAnimationFrame(() => {
        setOptimizationErrorsHeight(newHeight)
      })
    }
    
    const handleMouseUp = () => {
      setIsResizingOptErrors(false)
      
      // Restore default cursor and text selection
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      
      document.removeEventListener('mousemove', handleMouseMove, { capture: true })
      document.removeEventListener('mouseup', handleMouseUp, { capture: true })
    }
    
    // Use capture: true for better event handling
    document.addEventListener('mousemove', handleMouseMove, { capture: true })
    document.addEventListener('mouseup', handleMouseUp, { capture: true })
  }, [optimizationErrorsHeight])



  // Check if scrollbars are needed for optimization errors section
  useEffect(() => {
    const checkOptErrorsScrollbar = () => {
      const optimizationErrors = optimizationResults.flatMap(result => 
        result.errors.map(error => ({
          orderId: result.orderId.replace(/-S\d+.*$/, ''),
          error,
          type: 'Optimization Error'
        }))
      ).concat(
        optimizationResults.flatMap(result => 
          result.warnings.map(warning => ({
            orderId: result.orderId.replace(/-S\d+.*$/, ''),
            error: warning,
            type: 'Warning'
          }))
        )
      )
      
      // Estimate content height (each error item is roughly 80px with spacing)
      const estimatedHeight = optimizationErrors.length * 85
      setShowOptErrorsResize(estimatedHeight > optimizationErrorsHeight)
    }

    checkOptErrorsScrollbar()
  }, [optimizationResults, optimizationErrorsHeight])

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

  // Enhanced error message formatter for optimization errors - SPECIFIC AND ACTIONABLE
  const enhanceErrorMessage = useCallback((originalError: string, orderId: string): string => {
    // Return the original error message with minor formatting improvements
    // This preserves all the specific details users need to fix the issues
    
    // Weight limit errors - keep specific weight and country info
    if (originalError.includes('Weight') && originalError.includes('outside limits')) {
      return originalError // e.g., "Weight 29.99kg outside limits for CA"
    }
    
    // No shipping options available - keep specific destination info
    if (originalError.includes('not available') || originalError.includes('is not available')) {
      return originalError // e.g., "No shipping options available for CN (Guangdong)"
    }
    
    // Shipping calculation failures - keep specific error details
    if (originalError.includes('Shipping calculation failed')) {
      return originalError // e.g., "Shipping calculation failed: Carrier not found"
    }
    
    // Package configuration errors - keep detailed info
    if (originalError.includes('No valid package configurations')) {
      return originalError // e.g., "No valid package configurations found"
    }
    
    // Missing required fields - keep specific field names
    if (originalError.includes('Missing')) {
      return originalError // e.g., "Order 1: Missing Product Type"
    }
    
    // Rules engine errors - keep rule details
    if (originalError.includes('Rule execution failed') || originalError.includes('Error applying rule')) {
      return originalError // e.g., "Error applying rule Weight Limit: carrier not found"
    }
    
    // Address validation errors - keep specific validation details
    if (originalError.includes('Address') && (originalError.includes('too short') || originalError.includes('pure numbers'))) {
      return originalError // e.g., "Address 1 too short (minimum 5 characters)"
    }
    
    // PO Box restrictions - keep specific carrier info
    if (originalError.includes('PO Box')) {
      return originalError // e.g., "DHL Express does not deliver to PO Box addresses"
    }
    
    // For any other error, return the original error message as-is
    // This ensures users get all the specific details they need
    return originalError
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
      
      // Debug: Check if 183-9303 is in the processed orders
      console.log('🔍 DEBUG: All processed orders:', pOrderResult.processedOrders.map(o => ({
        orderId: o.originalOrder['Order #'],
        supplier: o.originalOrder.Supplier,
        pOrderNumber: o.pOrderNumber,
        eligibleForPOrder: o.eligibleForPOrder
      })))
      
      const order183_9303 = ordersWithPOrderNumbers.find(order => order['Order #'] === '183-9303')
      console.log('🔍 DEBUG: Order 183-9303 in optimization:', order183_9303)
      
      // Group orders by original order number
      const orderGroups = new Map<string, OrderRow[]>()
      ordersWithPOrderNumbers.forEach(order => {
        const orderId = order['Order #'].replace(/-S\d+.*$/, '')
        const existingGroup = orderGroups.get(orderId) || []
        existingGroup.push(order)
        orderGroups.set(orderId, existingGroup)
        
        // Debug: Track 183-9303 specifically
        if (orderId === '183-9303') {
          console.log('🔍 DEBUG: Found 183-9303 in grouping:', { orderId, order })
        }
      })
      
      console.log('🔍 DEBUG: Order groups created:', Array.from(orderGroups.keys()))
      console.log('🔍 DEBUG: 183-9303 group exists:', orderGroups.has('183-9303'))
      
      // Process each order group with its appropriate shipping method
      const allResults: OptimizationResult[] = []
      const totalGroups = Array.from(orderGroups.entries()).length
      let processedGroups = 0
      
      for (const [destination, orderGroup] of Array.from(orderGroups.entries())) {
        // Debug: Track 183-9303 processing
        if (destination === '183-9303') {
          console.log('🔍 DEBUG: Processing 183-9303 group:', { destination, orderGroup })
        }
        // Determine the shipping method for this specific group
        const shippingMethod = orderGroup[0]['shipping method'] as 'Express' | 'Standard'
        
        console.log(`Processing group ${destination}: ${shippingMethod} shipping (${orderGroup.length} orders)`)
        
        // Create a single-group map for this iteration
        const singleGroupMap = new Map([[destination, orderGroup]])
        
        // Run optimization for this specific group with its shipping method
        const groupResults = await engine.optimizeOrders(
          singleGroupMap as any, // Type assertion to handle compatibility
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
        
        // Debug: Track 183-9303 optimization result
        if (destination === '183-9303') {
          console.log('🔍 DEBUG: 183-9303 optimization result:', {
            groupResultsLength: groupResults.length,
            groupResults: groupResults.map(r => ({
              orderId: r.orderId,
              hasOptimalConfiguration: !!r.optimalConfiguration,
              errors: r.errors,
              warnings: r.warnings,
              configurations: r.configurations?.length || 0
            }))
          })
        }
        
        allResults.push(...groupResults)
        processedGroups++
      }
      
      // Mark all steps as completed
      setOptimizationSteps(prev => prev.map(step => ({ ...step, status: 'completed', progress: 100 })))
      
      // Generate summary from all results
      const summary = engine.generateSummary(allResults)
      
      // Keep all results for error display (including failed optimizations)
      setOptimizationResults(allResults)
      setOptimizationSummary(summary)
      
      // Generate shipment numbers
      const generator = new ShipmentNumberGenerator()
      
      // Debug: Check if 183-9303 is in allResults
      console.log('🔍 DEBUG: All results before package generation:', allResults.map(r => ({
        orderId: r.orderId,
        hasOptimalConfiguration: !!r.optimalConfiguration,
        errors: r.errors,
        warnings: r.warnings
      })))
      
      const result183_9303 = allResults.find(r => r.orderId === '183-9303')
      console.log('🔍 DEBUG: 183-9303 in allResults:', result183_9303 ? {
        orderId: result183_9303.orderId,
        hasOptimalConfiguration: !!result183_9303.optimalConfiguration,
        errors: result183_9303.errors,
        warnings: result183_9303.warnings,
        configurations: result183_9303.configurations?.length || 0
      } : 'NOT FOUND')
      
      // Convert optimization results to package groups
      const packageGroups = allResults.flatMap(result => {
        const { orderId, optimalConfiguration, originalOrders } = result
        if (!optimalConfiguration) {
          // Debug: Track orders without optimal configuration
          if (orderId === '183-9303') {
            console.log('🔍 DEBUG: 183-9303 has NO optimalConfiguration - will be filtered out!')
          }
          return []
        }

        const packages = optimalConfiguration.packages as OptimizedPackage[]
        return packages.map(pkg => {
          // Get the shipping method from the selected shipping option
          const rawShippingMethod = pkg.selectedShipping?.method
          console.log(`🔍 Shipment Debug - Order: ${orderId}, Raw Method: "${rawShippingMethod}"`)
          console.log(`🔍 Selected Shipping Object:`, pkg.selectedShipping)
          
          if (!rawShippingMethod) {
            console.error(`❌ No shipping method found for ${orderId}`)
            return null
          }

          // Normalize the shipping method name to match SHIPPING_METHOD_MAP
          let normalizedMethod = rawShippingMethod
          if (!(rawShippingMethod in SHIPPING_METHOD_MAP)) {
            console.log(`🔧 Method "${rawShippingMethod}" not in MAP, looking for mapping...`)
            console.log(`🔍 Available SHIPPING_METHOD_MAP keys:`, Object.keys(SHIPPING_METHOD_MAP))
            
            // If the method doesn't match exactly, it will be null and filtered out
            console.error(`❌ No mapping found for shipping method "${rawShippingMethod}" for order ${orderId}`)
            return null
          } else {
            normalizedMethod = SHIPPING_METHOD_MAP[rawShippingMethod as keyof typeof SHIPPING_METHOD_MAP]
            console.log(`✅ Mapped shipping method for ${orderId}: "${rawShippingMethod}" -> "${normalizedMethod}"`)
          }

          return {
            originalOrder: orderId,
            items: originalOrders as any, // Type assertion for compatibility
            weight: pkg.weight.totalWeight,
            shippingMethod: normalizedMethod as ShippingMethod
          }
        }).filter((pkg): pkg is NonNullable<typeof pkg> => pkg !== null)
      })

      // Generate shipment numbers
      console.log(`🚢 Generating shipment numbers for ${packageGroups.length} package groups:`)
      packageGroups.forEach((pkg, index) => {
        console.log(`  Package ${index + 1}: Order ${pkg.originalOrder}, Method: "${pkg.shippingMethod}", Weight: ${pkg.weight}kg`)
      })
      
      const shipmentResults = generator.generateShipmentNumbers(packageGroups as any)
      console.log(`🚢 Generated ${shipmentResults.length} shipment numbers:`)
      shipmentResults.forEach(result => {
        console.log(`  ${result.shipmentNumber} (Order: ${result.originalOrder}, Carrier: ${result.carrierCode})`)
      })
      
      // Add shipment numbers to optimization results
      const resultsWithShipmentNumbers = allResults.map(result => {
        const { orderId, optimalConfiguration } = result
        if (!optimalConfiguration) return result

        // Process the orderId to match how shipment generator processes it
        const processedOrderId = generator.processOrderNumber(orderId)
        const shipmentNumbers = shipmentResults
          .filter(sr => sr.originalOrder === processedOrderId)
          .map(sr => sr.shipmentNumber)

        const updatedConfig = {
          ...optimalConfiguration,
          packages: (optimalConfiguration.packages as OptimizedPackage[]).map((pkg, index) => ({
            ...pkg,
            selectedShipping: pkg.selectedShipping ? {
              ...pkg.selectedShipping,
              shipmentNumber: shipmentNumbers[index] || ''
            } : null
          }))
        } as OptimizedConfiguration

        return {
          ...result,
          optimalConfiguration: updatedConfig
        }
      })

      const totalTime = Date.now() - startTime
      console.log(`⏱️ Total optimization time: ${totalTime}ms`)

      // Show loader for 2 seconds for visual feedback, then set results
      console.log('⏱️ Loading: 2000ms for visual feedback')
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Hide loader and show results after delay
      setShowLoader(false)
      console.log('📊 Calling onOptimizationComplete callback with successful results')
      onOptimizationComplete(resultsWithShipmentNumbers)
      console.log('📊 Callback completed')

    } catch (error) {
      console.error('Optimization failed:', error)
      setOptimizationSteps(prev => prev.map(step => ({ 
        ...step, 
        status: step.status === 'in_progress' ? 'error' : step.status 
      })))
    } finally {
      console.log('🔄 Optimization completed, resetting states')
      optimizingRef.current = false
      setShowLoader(false)
      console.log('✅ Both optimizingRef and showLoader set to false')
    }
  }, [getOptimizationEngine, processedOrders, onOptimizationComplete, onOptimizationStart, pOrderResult, updateOptimizationProgress, enhanceErrorMessage])

  // Format currency
  const formatCurrency = (amount: number): string => {
    return `$${amount.toFixed(2)}`
  }

  if (isInitializing) {
    return (
      <CyberCard title="Packages & Shipping Optimization">
        <div className="flex items-center justify-center space-x-3 py-8">
          <CyberSpinner size="lg" />
          <span className="text-cyber-blue">Initializing optimization engine...</span>
        </div>
      </CyberCard>
    )
  }


  return (
    <div className="space-y-6">
      {/* Validation Issues Section - Show validation results from P.Order# processing */}
      {validationSummary && (
        <ValidationResultsPanel
          validationSummary={validationSummary}
          orders={uploadedOrders}
        />
      )}

      {/* Optimization Results Table */}
      {optimizationResults.length > 0 && !showLoader && (
        <OptimizationResultsTable 
          results={optimizationResults}
          showDetails={true}
        />
      )}

      {/* Optimization Control - Show loader when showLoader is true, otherwise show control panel */}
      {showLoader ? (
        <CyberLoader 
          title="Optimizing"
          subtitle="Generating order numbers and validating data..."
        />
      ) : (
        <CyberCard title="Packages & Shipping Optimization">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Ready to Optimize</h3>
                <p className="text-gray-400">
                  {processedOrders.length} orders ready for package optimization
                </p>
              </div>
              <CyberButton
                onClick={handleOptimization}
                disabled={isProcessing || showLoader}
                className="px-8 py-3 text-lg font-semibold"
              >
                RUN OPTIMIZATION
              </CyberButton>
            </div>

            {isProcessing && (
              <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-[12px] p-4">
                <p className="text-yellow-400 text-sm">
                  ⚠️ Processing in progress...
                </p>
              </div>
            )}
          </div>
        </CyberCard>
      )}



      {/* Processing Summary - Only show after optimization has run */}
      {(uploadedOrders.length > 0 || processingHistory.length > 0) && hasRun && !showLoader && (
        <CyberCard title="Processing Summary">
          {/* Session Stats with Optimization Metrics */}
          {uploadedOrders.length > 0 && (() => {
            // Calculate optimization metrics
            const totalSavings = optimizationResults.reduce((sum, result) => sum + result.totalSavings, 0)
            const totalOriginalCost = optimizationResults.reduce((sum, result) => sum + result.optimalShippingCost, 0)
            const averageSavingsPercentage = totalOriginalCost > 0 ? (totalSavings / totalOriginalCost) * 100 : 0
            
            // Calculate carrier distribution
            const carrierDistribution: { [key: string]: number } = {}
            optimizationResults.forEach(result => {
              if (result.optimalConfiguration?.carrierBreakdown) {
                result.optimalConfiguration.carrierBreakdown.forEach(breakdown => {
                  carrierDistribution[breakdown.carrier] = (carrierDistribution[breakdown.carrier] || 0) + 1
                })
              }
            })

            return (
              <div className="mb-6">
                {/* Main Stats Row - Reordered */}
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
                  {/* Total Orders - First */}
                  {optimizationResults.length > 0 && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-cyber-blue">
                        {optimizationResults.length}
                      </div>
                      <div className="text-sm text-gray-400">Total Orders</div>
                    </div>
                  )}

                  {/* Items Loaded - Second */}
                  <div className="text-center">
                    <div className="text-2xl font-bold text-cyber-blue">
                      {uploadedOrders.length}
                    </div>
                    <div className="text-sm text-gray-400">Items Loaded</div>
                  </div>
                  
                  {/* Processing Date - Third */}
                  <div className="text-center">
                    <div className="text-2xl font-bold text-cyber-magenta">
                      {selectedDate ? selectedDateLabel : 'No Date'}
                    </div>
                    <div className="text-sm text-gray-400">Processing Date</div>
                  </div>
                  
                  {/* P.Order#s Generated - Fourth */}
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-400">
                      {pOrderResult ? pOrderResult.stats.generatedPOrders : 0}
                    </div>
                    <div className="text-sm text-gray-400">P.Order#s Generated</div>
                  </div>

                  {/* Total Savings $ - Fifth */}
                  {optimizationResults.length > 0 && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-400">
                        ${totalSavings.toFixed(2)}
                      </div>
                      <div className="text-sm text-gray-400">Total Savings</div>
                    </div>
                  )}

                  {/* Avg Savings % - Sixth */}
                  {optimizationResults.length > 0 && (
                    <div className="text-center">
                      <div className="text-2xl font-bold text-cyber-magenta">
                        {averageSavingsPercentage.toFixed(1)}%
                      </div>
                      <div className="text-sm text-gray-400">Avg Savings</div>
                    </div>
                  )}
                </div>

                {/* Carrier Distribution - Second Row */}
                {optimizationResults.length > 0 && Object.keys(carrierDistribution).length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
                    {Object.entries(carrierDistribution).map(([carrier, count]) => (
                      <div key={carrier} className="bg-gray-800/50 rounded-[8px] p-3 text-center">
                        <div className="text-lg font-bold text-cyan-400">{count}</div>
                        <div className="text-sm text-gray-400">{carrier}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })()}

          {/* Processing History */}
          {processingHistory.length > 0 && (
            <div className="space-y-3 mb-6">
              {processingHistory.map((historyItem, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-800/30 rounded-[12px] border border-gray-600/30">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className={`font-medium ${historyItem.status === 'completed' ? 'text-green-400' : 'text-red-400'}`}>
                        {historyItem.step}
                      </div>
                      {historyItem.details && (
                        <div className="text-sm text-gray-400 mt-1">
                          {historyItem.details}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500">
                    {historyItem.timestamp.toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}


        </CyberCard>
      )}

      {/* Optimization Issues - Show after optimization has run */}
      {optimizationResults.length > 0 && (() => {
        // Debug: Check what's in optimizationResults
        console.log('🔍 DEBUG: optimizationResults for error display:', optimizationResults.map(r => ({
          orderId: r.orderId,
          hasOptimalConfig: !!r.optimalConfiguration,
          errorsCount: r.errors.length,
          errors: r.errors,
          warningsCount: r.warnings.length
        })))
        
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
        
        // Debug: Check if 183-9303 is in the errors
        console.log('🔍 DEBUG: Final optimizationErrors:', optimizationErrors)
        const has183_9303 = optimizationErrors.find(e => e.orderId === '183-9303')
        console.log('🔍 DEBUG: 183-9303 in optimizationErrors:', has183_9303)
        
        return optimizationErrors.length > 0 ? (
          <CyberCard title="All Optimization Issues">{/* DEBUG: Optimization Errors */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-orange-400 font-medium">
                  🚚 {optimizationErrors.filter(e => e.type === 'Optimization Error').length} Shipping & Optimization Error{optimizationErrors.filter(e => e.type === 'Optimization Error').length !== 1 ? 's' : ''} Found
                  {optimizationErrors.filter(e => e.type === 'Warning').length > 0 && 
                    `, ${optimizationErrors.filter(e => e.type === 'Warning').length} Warning${optimizationErrors.filter(e => e.type === 'Warning').length !== 1 ? 's' : ''}`
                  }
                </p>
              </div>
              <p className="text-sm text-gray-400 mb-4">
                Issues discovered during shipping cost calculation and optimization
              </p>
              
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
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-2 h-2 border-r-2 border-b-2 border-cyan-500/70 transform rotate-45"></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CyberCard>
        ) : null
      })()}

      {/* P.Order# Progress - Processing Steps */}
      {pOrderResult && (
        <CyberCard title="P.Order# Progress">
          <div className="space-y-10">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">Data Validation</h4>
                    <p className="text-sm text-gray-400">Validating uploaded order data structure and required fields</p>
                    <p className="text-xs text-gray-500 mt-1">Validated {pOrderResult.stats.totalOrders} orders</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">Supplier Filtering</h4>
                    <p className="text-sm text-gray-400">Filtering orders by eligible suppliers (HFCH and PECH)</p>
                    <p className="text-xs text-gray-500 mt-1">Found {pOrderResult.stats.eligibleOrders} eligible orders from {pOrderResult.stats.totalOrders} total</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">Order Grouping</h4>
                    <p className="text-sm text-gray-400">Grouping orders by seller and original order number</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">Sequential Counting</h4>
                    <p className="text-sm text-gray-400">Assigning global order counts and item counts</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">P.Order# Generation</h4>
                    <p className="text-sm text-gray-400">Generating P.Order# numbers with proper formatting</p>
                    <p className="text-xs text-gray-500 mt-1">Generated {pOrderResult.stats.generatedPOrders} P.Order# numbers</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-2xl">✅</div>
                  <div>
                    <h4 className="font-medium text-green-400">Results Finalization</h4>
                    <p className="text-sm text-gray-400">Preparing final results and error reporting</p>
                    <p className="text-xs text-gray-500 mt-1">Processing complete with 0 errors</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-cyber-blue">100%</div>
                </div>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
            </div>
          </div>
        </CyberCard>
      )}

    </div>
  )
}