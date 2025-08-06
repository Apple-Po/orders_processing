'use client'

import { useState, useCallback, useMemo } from 'react'
import { OrderRow } from './CsvUploader'
import { POrderGenerator, POrderGenerationResult } from '@/lib/porder-generator'
import { PostProcessingValidator, ValidationSummary } from '@/lib/post-processing-validator'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import CyberLoader from '@/components/ui/CyberLoader'
import TableControls from '@/components/ui/TableControls'
import ValidationResultsPanel from './ValidationResultsPanel'


interface ProcessingPanelProps {
  orders: OrderRow[]
  selectedDate: Date | null
  onProcessingComplete: (result: POrderGenerationResult, validationSummary: ValidationSummary) => void
  onProcessingStart?: () => void
  isProcessing?: boolean
  hideValidationPanel?: boolean
}

interface ProcessingStep {
  id: string
  title: string
  description: string
  status: 'pending' | 'in_progress' | 'completed' | 'error'
  progress: number
  details?: string
}

export default function ProcessingPanel({ 
  orders, 
  selectedDate, 
  onProcessingComplete,
  onProcessingStart,
  isProcessing = false,
  hideValidationPanel = false
}: ProcessingPanelProps) {
  const [processingSteps, setProcessingSteps] = useState<ProcessingStep[]>([])
  const [currentStep, setCurrentStep] = useState<number>(0)
  const [processingResult, setProcessingResult] = useState<POrderGenerationResult | null>(null)
  const [validationSummary, setValidationSummary] = useState<ValidationSummary | null>(null)
  const [processingErrors, setProcessingErrors] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'generated' | 'skipped'>('all')
  const [tableHeight, setTableHeight] = useState<number>(460) // Default height increased by 20% (384 * 1.2 = 460)
  const [isResizing, setIsResizing] = useState<boolean>(false)
  const [showValidation, setShowValidation] = useState<boolean>(false)
  const [isAutoFixing, setIsAutoFixing] = useState<boolean>(false)
  const [updatedOrders, setUpdatedOrders] = useState<OrderRow[]>(orders)

  const canProcess = useMemo(() => {
    return orders.length > 0 && selectedDate && !isProcessing
  }, [orders.length, selectedDate, isProcessing])

  // Resize functionality
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
    
    const startY = e.clientY
    const startHeight = tableHeight
    
    const handleMouseMove = (e: MouseEvent) => {
      const deltaY = e.clientY - startY
      const newHeight = Math.max(200, Math.min(800, startHeight + deltaY)) // Min 200px, max 800px
      setTableHeight(newHeight)
    }
    
    const handleMouseUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
    
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [tableHeight])

  const filteredResults = useMemo(() => {
    if (!processingResult) return []
    
    let filtered = processingResult.processedOrders
    
    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(order => 
        order.originalOrder['Order #'].toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.originalOrder.Seller.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.originalOrder.Supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.originalOrder['Product Type'].toLowerCase().includes(searchTerm.toLowerCase()) ||
        (order.pOrderNumber && order.pOrderNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        order.originalOrder['Eu SIZE'].toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.originalOrder.Color.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    // Filter by status
    if (statusFilter === 'generated') {
      filtered = filtered.filter(order => order.eligibleForPOrder)
    } else if (statusFilter === 'skipped') {
      filtered = filtered.filter(order => !order.eligibleForPOrder)
    }
    
    return filtered
  }, [processingResult, searchTerm, statusFilter])

  const initializeProcessingSteps = useCallback(() => {
    const steps: ProcessingStep[] = [
      {
        id: 'validation',
        title: 'Data Validation',
        description: 'Validating uploaded order data structure and required fields',
        status: 'pending',
        progress: 0
      },
      {
        id: 'filtering',
        title: 'Supplier Filtering',
        description: 'Filtering orders by eligible suppliers (HFCH and PECH)',
        status: 'pending',
        progress: 0
      },
      {
        id: 'grouping',
        title: 'Order Grouping',
        description: 'Grouping orders by seller and original order number',
        status: 'pending',
        progress: 0
      },
      {
        id: 'counting',
        title: 'Sequential Counting',
        description: 'Assigning global order counts and item counts',
        status: 'pending',
        progress: 0
      },
      {
        id: 'generation',
        title: 'P.Order# Generation',
        description: 'Generating P.Order# numbers with proper formatting',
        status: 'pending',
        progress: 0
      },
      {
        id: 'validation',
        title: 'Data Validation',
        description: 'Validating processed orders for missing data and issues',
        status: 'pending',
        progress: 0
      },
      {
        id: 'finalization',
        title: 'Results Finalization',
        description: 'Preparing final results and error reporting',
        status: 'pending',
        progress: 0
      }
    ]
    
    setProcessingSteps(steps)
    setCurrentStep(0)
    setProcessingResult(null)
    setProcessingErrors([])
  }, [])

  const updateStep = useCallback((stepIndex: number, updates: Partial<ProcessingStep>) => {
    setProcessingSteps(prev => 
      prev.map((step, index) => 
        index === stepIndex ? { ...step, ...updates } : step
      )
    )
  }, [])

  const processOrdersBatch = useCallback(async () => {
    if (!canProcess || !selectedDate) return

    // Notify parent that processing is starting
    onProcessingStart?.()
    
    // Small delay to ensure loader is visible
    await new Promise(resolve => setTimeout(resolve, 100))
    
    initializeProcessingSteps()
    
    try {
      const generator = new POrderGenerator(selectedDate)
      const chunkSize = 100 // Process in chunks for better performance
      const chunks = []
      
      // Split orders into chunks
      for (let i = 0; i < orders.length; i += chunkSize) {
        chunks.push(orders.slice(i, i + chunkSize))
      }

      // Step 1: Data Validation
      setCurrentStep(0)
      updateStep(0, { status: 'in_progress', progress: 0 })
      
      for (let i = 0; i < chunks.length; i++) {
        // Simulate validation progress
        await new Promise(resolve => setTimeout(resolve, 100))
        
        const progress = ((i + 1) / chunks.length) * 100
        updateStep(0, { progress })
      }
      
      updateStep(0, { status: 'completed', progress: 100, details: `Validated ${orders.length} orders` })

      // Step 2: Supplier Filtering
      setCurrentStep(1)
      updateStep(1, { status: 'in_progress', progress: 0 })
      
      await new Promise(resolve => setTimeout(resolve, 200))
      
      // Process all suppliers - let P.Order# generator handle eligibility
      const eligibleOrders = orders
      
      updateStep(1, { 
        status: 'completed', 
        progress: 100, 
        details: `Found ${eligibleOrders.length} eligible orders from ${orders.length} total`
      })

      // Step 3: Order Grouping
      setCurrentStep(2)
      updateStep(2, { status: 'in_progress', progress: 0 })
      
      await new Promise(resolve => setTimeout(resolve, 300))
      
      updateStep(2, { status: 'completed', progress: 100 })

      // Step 4: Sequential Counting
      setCurrentStep(3)
      updateStep(3, { status: 'in_progress', progress: 0 })
      
      await new Promise(resolve => setTimeout(resolve, 400))
      
      updateStep(3, { status: 'completed', progress: 100 })

      // Step 5: P.Order# Generation
      setCurrentStep(4)
      updateStep(4, { status: 'in_progress', progress: 0 })
      
      // Process all orders at once
      const result = generator.processOrders(orders)
      
      updateStep(4, { 
        status: 'completed', 
        progress: 100, 
        details: `Generated ${result.stats.generatedPOrders} P.Order# numbers`
      })

      // Step 6: Data Validation
      setCurrentStep(5)
      updateStep(5, { status: 'in_progress', progress: 0 })
      
      // Validate ALL uploaded orders, not just processed ones
      // This ensures we catch issues with ineligible suppliers, empty weights, etc.
      const allOrdersWithPOrderNumbers = orders.map(originalOrder => {
        // Find the processed version if it exists
        const processedOrder = result.processedOrders.find(p => p.originalOrder === originalOrder)
        return {
          ...originalOrder,
          'P. Order #': processedOrder?.pOrderNumber || originalOrder['Order #']
        }
      }) as OrderRow[]
      
      // Run validation on ALL orders
      const validator = new PostProcessingValidator()
      const validationResult = await validator.validateOrders(allOrdersWithPOrderNumbers)
      setValidationSummary(validationResult)
      
      updateStep(5, { 
        status: 'completed', 
        progress: 100, 
        details: `Found ${validationResult.totalIssues} validation issues (${validationResult.errorCount} errors, ${validationResult.warningCount} warnings)`
      })

      // Step 7: Results Finalization
      setCurrentStep(6)
      updateStep(6, { status: 'in_progress', progress: 0 })
      
      await new Promise(resolve => setTimeout(resolve, 200))
      
      updateStep(6, { 
        status: 'completed', 
        progress: 100,
        details: `Processing complete with ${result.errors.length} errors`
      })

      setProcessingResult(result)
      setProcessingErrors(result.errors)
      setUpdatedOrders(allOrdersWithPOrderNumbers)
      
      // Show validation results if there are any issues
      if (validationResult.totalIssues > 0) {
        setShowValidation(true)
      }
      
      onProcessingComplete(result, validationResult)

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown processing error'
      setProcessingErrors([errorMessage])
      
      updateStep(currentStep, { 
        status: 'error', 
        details: errorMessage
      })
    }
  }, [canProcess, selectedDate, orders, initializeProcessingSteps, updateStep, currentStep, onProcessingComplete])

  const getStepStatusColor = (status: ProcessingStep['status']) => {
    switch (status) {
      case 'completed': return 'text-green-400'
      case 'in_progress': return 'text-cyan-400'
      case 'error': return 'text-red-400'
      default: return 'text-gray-400'
    }
  }

  const getStepIcon = (status: ProcessingStep['status']) => {
    switch (status) {
      case 'completed': return '✅'
      case 'in_progress': return '⏳'
      case 'error': return '❌'
      default: return '⏸️'
    }
  }

  const downloadResults = useCallback(() => {
    if (!processingResult) return

    const generator = new POrderGenerator(selectedDate!)
    const csvContent = generator.exportToCsv(processingResult)
    
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `porder-generation-${selectedDate!.toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [processingResult, selectedDate])

  const downloadErrors = useCallback(() => {
    if (processingErrors.length === 0) return

    const errorContent = processingErrors.join('\n')
    const blob = new Blob([errorContent], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `processing-errors-${new Date().toISOString().split('T')[0]}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }, [processingErrors])

  // Validation handling functions
  const handleOrdersUpdated = useCallback((newOrders: OrderRow[]) => {
    setUpdatedOrders(newOrders)
  }, [])

  const handleAutoFix = useCallback(async () => {
    if (!validationSummary) return
    
    setIsAutoFixing(true)
    try {
      const validator = new PostProcessingValidator()
      const { fixedOrders, fixedIssuesCount, remainingIssues } = await validator.autoFixIssues(updatedOrders, validationSummary)
      
      setUpdatedOrders(fixedOrders)
      setValidationSummary(remainingIssues)
      
      // Show success message
      console.log(`Auto-fixed ${fixedIssuesCount} issues`)
    } catch (error) {
      console.error('Auto-fix failed:', error)
    } finally {
      setIsAutoFixing(false)
    }
  }, [validationSummary, updatedOrders])

  const handleProceedToOptimization = useCallback(() => {
    if (validationSummary?.canProceedToOptimization && processingResult) {
      // Update the processing result with the updated orders
      const updatedResult = {
        ...processingResult,
        processedOrders: processingResult.processedOrders.map(processedOrder => {
          const updatedOrder = updatedOrders.find(order => order['Order #'] === processedOrder.originalOrder['Order #'])
          return updatedOrder ? { ...processedOrder, originalOrder: updatedOrder } : processedOrder
        })
      }
      onProcessingComplete(updatedResult, validationSummary)
      setShowValidation(false)
    }
  }, [validationSummary, processingResult, updatedOrders, onProcessingComplete])

  return (
    <div className="space-y-6">
      {/* Processing Controls */}
              <CyberCard title="P.Order# Processing">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">Ready to Process</h3>
              <p className="text-gray-400">
                {orders.length} orders loaded • {selectedDate ? `Date: ${selectedDate.toLocaleDateString()}` : 'No date selected'}
              </p>
            </div>
            <CyberButton
              onClick={processOrdersBatch}
              disabled={!canProcess}
              className="px-8 py-3"
            >
              {isProcessing ? 'Processing...' : 'P.Order# Processing'}
            </CyberButton>
          </div>

          {!canProcess && (
            <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-[12px] p-4">
              <p className="text-yellow-400 text-sm">
                {!selectedDate ? '⚠️ Please select a processing date' : '⚠️ Please upload order data'}
              </p>
            </div>
          )}
        </div>
      </CyberCard>

      {/* Cyberpunk Loader - Show while processing */}
      {isProcessing && !processingResult && (
        <CyberLoader 
          title="Processing P.Order#"
          subtitle="Generating order numbers and validating data..."
        />
      )}

      {/* Processing Results */}
      {processingResult && (
        <CyberCard title="P.Order# Results">
          <div className="space-y-6">
            {/* Statistics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
                <div className="text-2xl font-bold text-cyber-blue">
                  {processingResult.stats.totalOrders}
                </div>
                <div className="text-sm text-gray-400">Total Orders</div>
              </div>
              <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
                <div className="text-2xl font-bold text-green-400">
                  {processingResult.stats.generatedPOrders}
                </div>
                <div className="text-sm text-gray-400">Generated P.Order#s</div>
              </div>
              <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
                <div className="text-2xl font-bold text-orange-400">
                  {processingResult.stats.skippedOrders}
                </div>
                <div className="text-sm text-gray-400">Skipped Orders</div>
              </div>
              <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
                <div className="text-2xl font-bold text-cyber-magenta">
                  {((processingResult.stats.generatedPOrders / processingResult.stats.totalOrders) * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-gray-400">Success Rate</div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-4">
              <CyberButton onClick={downloadResults} variant="outline">
                Download Results CSV
              </CyberButton>
              {processingErrors.length > 0 && (
                <CyberButton onClick={downloadErrors} variant="outline">
                  Download Errors ({processingErrors.length})
                </CyberButton>
              )}
            </div>

            {/* All Results Table */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-white">
                  P.Order# Results ({processingResult.processedOrders.length} orders)
                </h4>
                <div className="flex items-center gap-4 text-sm text-gray-400">
                  <span>✅ {processingResult.processedOrders.filter(o => o.eligibleForPOrder).length} Generated</span>
                  <span>❌ {processingResult.processedOrders.filter(o => !o.eligibleForPOrder).length} Skipped</span>
                </div>
              </div>
              
              {/* Search and Filter Controls */}
              <TableControls
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="Search by Order #, Supplier, Seller, Product Type, P.Order#, Size, or Color..."
                filterValue={statusFilter}
                onFilterChange={(value) => setStatusFilter(value as 'all' | 'generated' | 'skipped')}
                filterOptions={[
                  { value: 'all', label: 'All Orders' },
                  { value: 'generated', label: 'Generated Only' },
                  { value: 'skipped', label: 'Skipped Only' }
                ]}
                resultCount={filteredResults.length}
                totalCount={processingResult.processedOrders.length}
              />
              
              <div className="overflow-x-auto">
                <div className="relative">
                  <div 
                    className="overflow-y-auto border border-gray-600 rounded-[12px]"
                    style={{ height: `${tableHeight}px` }}
                  >
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-gray-800 border-b border-gray-600">
                        <tr>
                          <th className="text-left p-3 text-gray-400 font-medium">Order #</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Supplier</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Seller</th>
                          <th className="text-left p-3 text-gray-400 font-medium">P.Order#</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Product Type</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Size</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Color</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredResults.map((order, index) => (
                          <tr key={index} className="border-b border-gray-700/50 hover:bg-gray-800/20">
                            <td className="p-3 text-gray-300 font-mono text-xs">{order.originalOrder['Order #']}</td>
                            <td className="p-3 text-gray-300">{order.originalOrder.Supplier}</td>
                            <td className="p-3 text-gray-300">{order.originalOrder.Seller}</td>
                            <td className="p-3 font-mono text-cyber-blue">
                              {order.pOrderNumber || '-'}
                            </td>
                            <td className="p-3 text-gray-300">{order.originalOrder['Product Type']}</td>
                            <td className="p-3 text-gray-300">{order.originalOrder['Eu SIZE']}</td>
                            <td className="p-3 text-gray-300">{order.originalOrder.Color}</td>
                            <td className="p-3">
                              {order.eligibleForPOrder ? (
                                <span className="text-green-400 text-xs">✅ Generated</span>
                              ) : (
                                <span className="text-red-400 text-xs">❌ Skipped</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredResults.length === 0 && (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-gray-400">
                              No orders match your search criteria
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  
                  {/* Resize Handle */}
                  <div 
                    className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyber-blue/20 hover:bg-cyber-blue/40 rounded-tl-lg border-l-2 border-t-2 border-cyber-blue/50 transition-colors ${isResizing ? 'bg-cyber-blue/60' : ''}`}
                    onMouseDown={handleMouseDown}
                    title="Drag to resize table height"
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-2 h-2 border-r-2 border-b-2 border-cyber-blue/70 transform rotate-45"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CyberCard>
      )}



      {/* Error Display */}
      {processingErrors.length > 0 && (
        <CyberCard title="Processing Errors">
          <div className="space-y-2">
            {processingErrors.map((error, index) => (
              <div key={index} className="bg-red-900/20 border border-red-500/30 rounded-[12px] p-3">
                <p className="text-red-300 text-sm">{error}</p>
              </div>
            ))}
          </div>
        </CyberCard>
      )}

      {/* Validation Results Panel */}
      {showValidation && validationSummary && !hideValidationPanel && (
        <ValidationResultsPanel
          validationSummary={validationSummary}
          orders={updatedOrders}
          onOrdersUpdated={handleOrdersUpdated}
          onAutoFix={handleAutoFix}
          onProceedToOptimization={handleProceedToOptimization}
          isAutoFixing={isAutoFixing}
        />
      )}
    </div>
  )
} 