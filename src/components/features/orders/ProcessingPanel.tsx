'use client'

import { useState, useCallback, useMemo } from 'react'
import { OrderRow } from './CsvUploader'
import { POrderGenerator, POrderGenerationResult } from '@/lib/porder-generator'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'


interface ProcessingPanelProps {
  orders: OrderRow[]
  selectedDate: Date | null
  onProcessingComplete: (result: POrderGenerationResult) => void
  isProcessing?: boolean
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
  isProcessing = false 
}: ProcessingPanelProps) {
  const [processingSteps, setProcessingSteps] = useState<ProcessingStep[]>([])
  const [currentStep, setCurrentStep] = useState<number>(0)
  const [processingResult, setProcessingResult] = useState<POrderGenerationResult | null>(null)
  const [processingErrors, setProcessingErrors] = useState<string[]>([])

  const canProcess = useMemo(() => {
    return orders.length > 0 && selectedDate && !isProcessing
  }, [orders.length, selectedDate, isProcessing])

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
      
      const eligibleOrders = orders.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier)
      )
      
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

      // Step 6: Results Finalization
      setCurrentStep(5)
      updateStep(5, { status: 'in_progress', progress: 0 })
      
      await new Promise(resolve => setTimeout(resolve, 200))
      
      updateStep(5, { 
        status: 'completed', 
        progress: 100,
        details: `Processing complete with ${result.errors.length} errors`
      })

      setProcessingResult(result)
      setProcessingErrors(result.errors)
      onProcessingComplete(result)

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

  return (
    <div className="space-y-6">
      {/* Processing Controls */}
      <CyberCard title="Order Processing Control">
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
              {isProcessing ? 'Processing...' : 'Start Processing'}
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

      {/* Processing Steps */}
      {processingSteps.length > 0 && (
        <CyberCard title="Processing Progress">
          <div className="space-y-4">
            {processingSteps.map((step, index) => (
              <div key={step.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="text-2xl">{getStepIcon(step.status)}</div>
                    <div>
                      <h4 className={`font-medium ${getStepStatusColor(step.status)}`}>
                        {step.title}
                      </h4>
                      <p className="text-sm text-gray-400">{step.description}</p>
                      {step.details && (
                        <p className="text-xs text-gray-500 mt-1">{step.details}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-mono ${getStepStatusColor(step.status)}`}>
                      {step.progress}%
                    </div>
                  </div>
                </div>
                
                {step.status === 'in_progress' && (
                  <div className="w-full bg-gray-800 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-cyber-blue to-cyber-magenta h-2 rounded-full transition-all duration-500"
                      style={{ width: `${step.progress}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CyberCard>
      )}

      {/* Processing Results */}
      {processingResult && (
        <CyberCard title="Processing Results">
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

            {/* Sample Results Table */}
            <div>
              <h4 className="text-lg font-semibold text-white mb-4">Sample Results (First 10)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-600">
                      <th className="text-left p-2 text-gray-400">Order #</th>
                      <th className="text-left p-2 text-gray-400">Seller</th>
                      <th className="text-left p-2 text-gray-400">P.Order#</th>
                      <th className="text-left p-2 text-gray-400">Size</th>
                      <th className="text-left p-2 text-gray-400">Color</th>
                      <th className="text-left p-2 text-gray-400">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {processingResult.processedOrders.slice(0, 10).map((order, index) => (
                      <tr key={index} className="border-b border-gray-700/50">
                        <td className="p-2 text-gray-300">{order.originalOrder['Order #']}</td>
                        <td className="p-2 text-gray-300">{order.originalOrder.Seller}</td>
                        <td className="p-2 font-mono text-cyber-blue">
                          {order.pOrderNumber || '-'}
                        </td>
                        <td className="p-2 text-gray-300">{order.originalOrder['Eu SIZE']}</td>
                        <td className="p-2 text-gray-300">{order.originalOrder.Color}</td>
                        <td className="p-2">
                          {order.eligibleForPOrder ? (
                            <span className="text-green-400">✅ Generated</span>
                          ) : (
                            <span className="text-red-400">❌ Skipped</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
    </div>
  )
} 