'use client'

import { useState, useCallback } from 'react'
import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerationResult } from '@/lib/porder-generator'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import { indexedDBStorage } from '@/lib/indexeddb-storage'
import { CyberDateSelector } from '@/components/ui/cyber-date-selector'
import CsvUploader from '@/components/features/orders/CsvUploader'
import ProcessingPanel from '@/components/features/orders/ProcessingPanel'
import OptimizationPanel from '@/components/features/orders/OptimizationPanel'
import ExportPanel from '@/components/features/orders/ExportPanel'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'


export default function OrdersPage() {
  const [uploadedOrders, setUploadedOrders] = useState<OrderRow[]>([])
  const [validationErrors, setValidationErrors] = useState<any[]>([])
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedDateLabel, setSelectedDateLabel] = useState<string>('')
  const [processingResult, setProcessingResult] = useState<POrderGenerationResult | null>(null)
  const [optimizationResults, setOptimizationResults] = useState<OptimizationResult[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentStep, setCurrentStep] = useState<'upload' | 'date' | 'process' | 'optimize' | 'export' | 'results'>('upload')
  const [uploadFileName, setUploadFileName] = useState<string>('')
  const [processingHistory, setProcessingHistory] = useState<Array<{
    step: string
    status: 'completed' | 'error'
    timestamp: Date
    details?: string
  }>>([])

  const handleDataParsed = useCallback((data: OrderRow[], errors: any[]) => {
    setUploadedOrders(data)
    setValidationErrors(errors)
    
    // Add validation step to history
    const validationStep = {
      step: 'Data Validation',
      status: errors.length === 0 ? 'completed' as const : 'error' as const,
      timestamp: new Date(),
      details: errors.length === 0 ? 
        `✅ Validated ${data.length} orders successfully` : 
        `❌ Found ${errors.length} validation errors`
    }
    setProcessingHistory(prev => [...prev, validationStep])
    
    if (data.length > 0) {
      setCurrentStep('date')
    }
  }, [])

  const handleDateSelected = useCallback((date: Date, label: string) => {
    setSelectedDate(date)
    setSelectedDateLabel(label)
    
    // Add date selection to history
    const dateStep = {
      step: 'Date Selection',
      status: 'completed' as const,
      timestamp: new Date(),
      details: `✅ Selected processing date: ${label}`
    }
    setProcessingHistory(prev => [...prev, dateStep])
    
    setCurrentStep('process')
  }, [])

  const handleProcessingComplete = useCallback(async (result: POrderGenerationResult) => {
    setProcessingResult(result)
    setIsProcessing(false) // Stop the loader
    
    // Add processing completion to history
    const processingStep = {
      step: 'P.Order# Generation',
      status: 'completed' as const,
      timestamp: new Date(),
      details: `✅ Generated ${result.stats.generatedPOrders} P.Order# numbers from ${result.stats.totalOrders} orders`
    }
    setProcessingHistory(prev => [...prev, processingStep])
    
    setCurrentStep('optimize')
    
    // Store in IndexedDB
    try {
      await indexedDBStorage.storeProcessingSession(
        selectedDate!,
        selectedDateLabel,
        uploadedOrders,
        result,
        uploadFileName
      )
      console.log('Processing session stored successfully')
    } catch (error) {
      console.error('Failed to store processing session:', error)
    }
  }, [selectedDate, selectedDateLabel, uploadedOrders, uploadFileName])

  const handleOptimizationComplete = useCallback((results: OptimizationResult[]) => {
    setOptimizationResults(results)
    
    // Add optimization completion to history
    const optimizationStep = {
      step: 'Package & Shipping Optimization',
      status: 'completed' as const,
      timestamp: new Date(),
      details: `✅ Optimized ${results.length} orders and generated shipment numbers`
    }
    setProcessingHistory(prev => [...prev, optimizationStep])
    
    // Don't auto-navigate - let user manually click "Continue to Export"
    // setCurrentStep('export')
  }, [])

  const handleUploadStart = useCallback(() => {
    setUploadFileName('')
  }, [])

  const handleUploadComplete = useCallback(() => {
    // Will be called when upload is complete
  }, [])

  const resetWorkflow = useCallback(() => {
    setUploadedOrders([])
    setValidationErrors([])
    setSelectedDate(null)
    setSelectedDateLabel('')
    setProcessingResult(null)
    setOptimizationResults([])
    setIsProcessing(false)
    setCurrentStep('upload')
    setUploadFileName('')
    setProcessingHistory([])
  }, [])

  const getStepStatus = (step: string) => {
    switch (step) {
      case 'upload':
        return uploadedOrders.length > 0 ? 'completed' : currentStep === 'upload' ? 'active' : 'pending'
      case 'date':
        return selectedDate ? 'completed' : currentStep === 'date' ? 'active' : 'pending'
      case 'process':
        return processingResult ? 'completed' : currentStep === 'process' ? 'active' : 'pending'
      case 'optimize':
        return optimizationResults.length > 0 ? 'completed' : currentStep === 'optimize' ? 'active' : 'pending'
      case 'results':
        return currentStep === 'results' ? 'active' : 'pending'
      default:
        return 'pending'
    }
  }

  const getStepIcon = (status: string) => {
    switch (status) {
      case 'completed': return '✅'
      case 'active': return '⏳'
      default: return '⏸️'
    }
  }

  const getStepColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-400'
      case 'active': return 'text-cyber-blue'
      default: return 'text-gray-400'
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
          Order Processing Pipeline
        </h1>
        <p className="text-gray-400 text-lg">
          Upload OrderDesk exports, select processing date, and generate P.Order# numbers
        </p>
      </div>

      {/* Progress Tracker */}
      <CyberCard title="Workflow Progress">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className={`text-center p-4 rounded-[12px] border transition-all ${
            getStepStatus('upload') === 'active' ? 'border-cyber-blue bg-cyber-blue/10' : 'border-gray-600 bg-gray-800/30'
          }`}>
            <div className="text-3xl mb-2">{getStepIcon(getStepStatus('upload'))}</div>
            <div className={`font-medium ${getStepColor(getStepStatus('upload'))}`}>
              1. Upload Data
            </div>
            <div className="text-sm text-gray-400">
              {uploadedOrders.length > 0 ? `${uploadedOrders.length} orders loaded` : 'Upload CSV/TSV file'}
            </div>
          </div>

          <div className={`text-center p-4 rounded-[12px] border transition-all ${
            getStepStatus('date') === 'active' ? 'border-cyber-blue bg-cyber-blue/10' : 'border-gray-600 bg-gray-800/30'
          }`}>
            <div className="text-3xl mb-2">{getStepIcon(getStepStatus('date'))}</div>
            <div className={`font-medium ${getStepColor(getStepStatus('date'))}`}>
              2. Select Date
            </div>
            <div className="text-sm text-gray-400">
              {selectedDate ? selectedDateLabel : 'Choose processing date'}
            </div>
          </div>

          <div className={`text-center p-4 rounded-[12px] border transition-all ${
            getStepStatus('process') === 'active' ? 'border-cyber-blue bg-cyber-blue/10' : 'border-gray-600 bg-gray-800/30'
          }`}>
            <div className="text-3xl mb-2">{getStepIcon(getStepStatus('process'))}</div>
            <div className={`font-medium ${getStepColor(getStepStatus('process'))}`}>
              3. Process Orders
            </div>
            <div className="text-sm text-gray-400">
              {processingResult ? `${processingResult.stats.generatedPOrders} P.Order#s generated` : 'Generate P.Order# numbers'}
            </div>
          </div>

          <div className={`text-center p-4 rounded-[12px] border transition-all ${
            getStepStatus('optimize') === 'active' ? 'border-cyber-blue bg-cyber-blue/10' : 'border-gray-600 bg-gray-800/30'
          }`}>
            <div className="text-3xl mb-2">{getStepIcon(getStepStatus('optimize'))}</div>
            <div className={`font-medium ${getStepColor(getStepStatus('optimize'))}`}>
              4. Optimize & Ship
            </div>
            <div className="text-sm text-gray-400">
              {optimizationResults.length > 0 ? `${optimizationResults.length} orders optimized` : 'Package & shipping optimization'}
            </div>
          </div>

          <div className={`text-center p-4 rounded-[12px] border transition-all ${
            getStepStatus('results') === 'active' ? 'border-cyber-blue bg-cyber-blue/10' : 'border-gray-600 bg-gray-800/30'
          }`}>
            <div className="text-3xl mb-2">{getStepIcon(getStepStatus('results'))}</div>
            <div className={`font-medium ${getStepColor(getStepStatus('results'))}`}>
              5. View Results
            </div>
            <div className="text-sm text-gray-400">
              {optimizationResults.length > 0 ? 'Export & Analytics' : 'Results & export'}
            </div>
          </div>
        </div>
      </CyberCard>

      {/* Step 1: Upload Data */}
      {currentStep === 'upload' && (
        <CsvUploader
          onDataParsed={handleDataParsed}
          onUploadStart={handleUploadStart}
          onUploadComplete={handleUploadComplete}
        />
      )}

      {/* Step 2: Select Date */}
      {currentStep === 'date' && (
        <div className="space-y-6">
                     <CyberDateSelector
             selectedDate={selectedDate || undefined}
             onDateSelected={handleDateSelected}
           />
          
          <div className="flex justify-between">
            <CyberButton
              variant="outline"
              onClick={() => setCurrentStep('upload')}
            >
              ← Back to Upload
            </CyberButton>
            
            {selectedDate && (
              <CyberButton
                onClick={() => setCurrentStep('process')}
              >
                Continue to Processing →
              </CyberButton>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Process Orders */}
      {(currentStep === 'process' || (processingResult && ['optimize', 'export', 'results'].includes(currentStep))) && (
        <div className="space-y-6">
          <ProcessingPanel
            orders={uploadedOrders}
            selectedDate={selectedDate}
            onProcessingComplete={handleProcessingComplete}
            onProcessingStart={() => setIsProcessing(true)}
            isProcessing={isProcessing}
          />
          
          {currentStep === 'process' && (
            <div className="flex justify-between">
              <CyberButton
                variant="outline"
                onClick={() => setCurrentStep('date')}
              >
                ← Back to Date Selection
              </CyberButton>
            </div>
          )}
        </div>
      )}

      {/* Step 4: Optimize Packages */}
      {currentStep === 'optimize' && processingResult && (
        <div className="space-y-6">
          <OptimizationPanel
            processedOrders={processingResult.validOrders.filter(order => order.eligibleForPOrder).map(order => order.originalOrder)}
            pOrderResult={processingResult}
            onOptimizationComplete={handleOptimizationComplete}
            isProcessing={isProcessing}
            uploadedOrders={uploadedOrders}
            selectedDate={selectedDate}
            selectedDateLabel={selectedDateLabel}
            processingHistory={processingHistory}
            validationErrors={validationErrors}
          />
          
          <div className="flex justify-between">
            <CyberButton
              variant="outline"
              onClick={() => setCurrentStep('process')}
            >
              ← Back to Processing
            </CyberButton>
            
            {optimizationResults.length > 0 && (
              <CyberButton
                onClick={() => setCurrentStep('export')}
              >
                Continue to Export →
              </CyberButton>
            )}
          </div>
        </div>
      )}

      {/* Step 5: Export & Analytics */}
      {currentStep === 'export' && optimizationResults.length > 0 && (
        <div className="space-y-6">
          <ExportPanel
            processedOrders={processingResult?.validOrders?.filter(order => order.eligibleForPOrder).map(order => {
              const originalOrderNumber = order.originalOrder['Order #'].replace(/-S\d+.*$/, '')
              const optimizationResult = optimizationResults.find(opt => opt.orderId === originalOrderNumber)
              return {
                pOrderNumber: order.pOrderNumber || order.originalOrder['Order #'],
                originalData: order.originalOrder,
                optimizedShipping: optimizationResult ? {
                  selectedCarrier: optimizationResult.optimalConfiguration?.carrierBreakdown?.[0]?.carrier || 'Unknown',
                  totalCost: optimizationResult.optimalShippingCost || 0,
                  totalWeight: optimizationResult.optimalConfiguration?.totalWeight || 0,
                  packageCount: optimizationResult.optimalConfiguration?.packages.length || 1,
                  serviceName: optimizationResult.optimalConfiguration?.carrierBreakdown?.[0]?.method || ''
                } : undefined,
                processingStatus: order.eligibleForPOrder ? 'success' : 'failed' as const,
                appliedRules: optimizationResult?.appliedRules || [],
                warnings: optimizationResult?.warnings || [],
                errors: order.skipReason ? [order.skipReason] : [],
                processingTime: Date.now()
              }
            }) || []}
            onClose={() => setCurrentStep('results')}
          />
          
          <div className="flex justify-between">
            <CyberButton
              variant="outline"
              onClick={() => setCurrentStep('optimize')}
            >
              ← Back to Optimization
            </CyberButton>
            
            <CyberButton
              onClick={() => setCurrentStep('results')}
            >
              View Results →
            </CyberButton>
          </div>
        </div>
      )}

      {/* Step 6: Results & Analytics */}
      {currentStep === 'results' && (
        <div className="space-y-6">
          <CyberCard title="Processing Complete">
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-cyber-blue">
                    {processingResult?.stats.totalOrders || 0}
                  </div>
                  <div className="text-sm text-gray-400">Total Orders</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-400">
                    {processingResult?.stats.eligibleOrders || 0}
                  </div>
                  <div className="text-sm text-gray-400">Eligible Orders</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-400">
                    {processingResult?.stats.skippedOrders || 0}
                  </div>
                  <div className="text-sm text-gray-400">Skipped Orders</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-cyan-400">
                    {processingResult?.stats.generatedPOrders || 0}
                  </div>
                  <div className="text-sm text-gray-400">Generated P.Orders</div>
                </div>
              </div>
              
              <div className="flex justify-center space-x-4">
                <CyberButton
                  variant="outline"
                  onClick={() => setCurrentStep('upload')}
                >
                  Process New Orders
                </CyberButton>
                <CyberButton
                  onClick={() => setCurrentStep('export')}
                >
                  ← Back to Export
                </CyberButton>
              </div>
            </div>
          </CyberCard>
        </div>
      )}



    </div>
  )
} 