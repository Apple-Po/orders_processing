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

  const handleDataParsed = useCallback((data: OrderRow[], errors: any[]) => {
    setUploadedOrders(data)
    setValidationErrors(errors)
    
    if (data.length > 0) {
      setCurrentStep('date')
    }
  }, [])

  const handleDateSelected = useCallback((date: Date, label: string) => {
    setSelectedDate(date)
    setSelectedDateLabel(label)
    setCurrentStep('process')
  }, [])

  const handleProcessingComplete = useCallback(async (result: POrderGenerationResult) => {
    setProcessingResult(result)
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
    setCurrentStep('export')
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
              4. Optimize Packages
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
      {currentStep === 'process' && (
        <div className="space-y-6">
          <ProcessingPanel
            orders={uploadedOrders}
            selectedDate={selectedDate}
            onProcessingComplete={handleProcessingComplete}
            isProcessing={isProcessing}
          />
          
          <div className="flex justify-between">
            <CyberButton
              variant="outline"
              onClick={() => setCurrentStep('date')}
            >
              ← Back to Date Selection
            </CyberButton>
          </div>
        </div>
      )}

      {/* Step 4: Optimize Packages */}
      {currentStep === 'optimize' && processingResult && (
        <div className="space-y-6">
          <OptimizationPanel
            processedOrders={processingResult.validOrders.map(order => order.originalOrder)}
            pOrderResult={processingResult}
            onOptimizationComplete={handleOptimizationComplete}
            isProcessing={isProcessing}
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
            processedOrders={optimizationResults.map(result => ({
              pOrderNumber: result.orderId,
              originalData: result.originalOrders[0],
              optimizedShipping: {
                selectedCarrier: result.shippingResults[0]?.cheapestQuote?.carrier || 'Unknown',
                totalCost: result.optimalShippingCost,
                totalWeight: result.optimalConfiguration?.totalWeight || 0,
                packageCount: result.optimalConfiguration?.packages.length || 1,
                serviceName: result.shippingResults[0]?.cheapestQuote?.service || ''
              },
              processingStatus: result.errors.length > 0 ? 'failed' : 'success' as const,
              appliedRules: result.appliedRules,
              warnings: result.warnings,
              errors: result.errors,
              processingTime: result.processingTime
            }))}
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
              Continue to Results →
            </CyberButton>
          </div>
        </div>
      )}

              {/* Step 6: Results */}
      {currentStep === 'results' && optimizationResults.length > 0 && (
        <div className="space-y-6">
          <CyberCard title="Processing Complete!">
            <div className="text-center space-y-4">
              <div className="text-6xl animate-bounce">🎉</div>
              <h3 className="text-2xl font-bold text-green-400">
                Successfully processed {processingResult?.stats.totalOrders || 0} orders
              </h3>
              <p className="text-gray-400">
                Generated {processingResult?.stats.generatedPOrders || 0} P.Order# numbers with {processingResult?.stats.skippedOrders || 0} skipped orders
              </p>
            </div>
          </CyberCard>

          <div className="flex justify-center gap-4">
            <CyberButton
              onClick={resetWorkflow}
              variant="outline"
            >
              Process New Orders
            </CyberButton>
            
            <CyberButton
              onClick={() => {
                // Navigate to reports or export functionality
                window.location.href = '/reports'
              }}
            >
              View Reports
            </CyberButton>
          </div>
        </div>
      )}

      {/* Summary Card (Always visible when data is present) */}
      {uploadedOrders.length > 0 && (
        <CyberCard title="Current Session Summary">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-cyber-blue">
                {uploadedOrders.length}
              </div>
              <div className="text-sm text-gray-400">Orders Loaded</div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-cyber-magenta">
                {selectedDate ? selectedDateLabel : 'No Date'}
              </div>
              <div className="text-sm text-gray-400">Processing Date</div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">
                {processingResult ? processingResult.stats.generatedPOrders : 0}
              </div>
              <div className="text-sm text-gray-400">P.Order#s Generated</div>
            </div>
          </div>

          {validationErrors.length > 0 && (
            <div className="mt-4 p-3 bg-red-900/20 border border-red-500/30 rounded-[12px]">
              <p className="text-red-400 text-sm">
                ⚠️ {validationErrors.length} validation errors found in uploaded data
              </p>
            </div>
          )}
        </CyberCard>
      )}
    </div>
  )
} 