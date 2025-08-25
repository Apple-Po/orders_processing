'use client'

import { useState, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerationResult } from '@/lib/porder-generator'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import { ValidationSummary } from '@/lib/post-processing-validator'
import { indexedDBStorage } from '@/lib/indexeddb-storage'
import { CyberDateSelector } from '@/components/ui/cyber-date-selector'
import TableControls from '@/components/ui/TableControls'
import CsvUploader from '@/components/features/orders/CsvUploader'
import ProcessingPanel from '@/components/features/orders/ProcessingPanel'
import OptimizationPanel from '@/components/features/orders/OptimizationPanel'
import ExportPanel from '@/components/features/orders/ExportPanel'
import TrackingNumberImport from '@/components/features/tracking/tracking-number-import'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import CyberLoader from '@/components/ui/CyberLoader'
import { useExchangeRate } from '@/hooks/useExchangeRate'


export default function OrdersPage() {
  const [uploadedOrders, setUploadedOrders] = useState<OrderRow[]>([])
  const [validationErrors, setValidationErrors] = useState<any[]>([])
  const [validationSummary, setValidationSummary] = useState<ValidationSummary | null>(null)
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
  
  // Search and filter states for Packages & Shipping Results
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'sf-express' | 'yun' | 'yun-a01' | 'yun-island' | 'cp-epacket'>('all')
  
  // State for hover tooltips
  const [hoveredShipment, setHoveredShipment] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{x: number, y: number}>({x: 0, y: 0})

  // Add exchange rate hook
  const { convertRmbToUsd } = useExchangeRate()

  // Filtered optimization results for the table
  const filteredOptimizationResults = useMemo(() => {
    let filtered = optimizationResults

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(result => {
        const correspondingOrder = processingResult?.validOrders?.find(order => {
          const originalOrderNumber = order.originalOrder['Order #'].replace(/-S\d+.*$/, '')
          return originalOrderNumber === result.orderId
        })
        
        return (
          result.orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (correspondingOrder?.pOrderNumber && correspondingOrder.pOrderNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (result.optimalConfiguration?.packages?.[0]?.selectedShipping?.shipmentNumber && 
           result.optimalConfiguration.packages[0].selectedShipping.shipmentNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (result.optimalConfiguration?.carrierBreakdown?.[0]?.carrier && 
           result.optimalConfiguration.carrierBreakdown[0].carrier.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (result.optimalConfiguration?.carrierBreakdown?.[0]?.method && 
           result.optimalConfiguration.carrierBreakdown[0].method.toLowerCase().includes(searchTerm.toLowerCase()))
        )
      })
    }

    // Filter by carrier/service
    if (statusFilter !== 'all') {
      filtered = filtered.filter(result => {
        const carrier = result.optimalConfiguration?.carrierBreakdown?.[0]?.carrier?.toLowerCase() || ''
        const method = result.optimalConfiguration?.carrierBreakdown?.[0]?.method?.toLowerCase() || ''
        
        switch (statusFilter) {
          case 'sf-express': return carrier.includes('sf') || method.includes('exdcd') || method.includes('sf')
          case 'yun': return (carrier.includes('yun') || method.includes('yun')) && !method.includes('a01') && !method.includes('island')
          case 'yun-a01': return method.includes('yun a01') || method.includes('ya')
          case 'yun-island': return method.includes('yun island') || method.includes('yi')
          case 'cp-epacket': return carrier.includes('cp') || method.includes('cp')
          default: return true
        }
      })
    }

    return filtered
  }, [optimizationResults, searchTerm, statusFilter, processingResult])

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

  const handleProcessingComplete = useCallback(async (result: POrderGenerationResult, validationSummary?: ValidationSummary) => {
    setProcessingResult(result)
    setValidationSummary(validationSummary || null)
    setIsProcessing(false) // Stop the loader
    
    // Add processing completion to history
    const processingStep = {
      step: 'P.Order# Generation',
      status: 'completed' as const,
      timestamp: new Date(),
      details: `✅ Generated ${result.stats.generatedPOrders} P.Order# numbers from ${result.stats.totalOrders} orders`
    }
    setProcessingHistory(prev => [...prev, processingStep])
    
    // Add validation step to history if validation was performed
    if (validationSummary) {
      const validationStep = {
        step: 'Data Validation',
        status: validationSummary.errorCount > 0 ? 'error' as const : 'completed' as const,
        timestamp: new Date(),
        details: validationSummary.errorCount > 0 
          ? `❌ Found ${validationSummary.errorCount} errors that must be fixed before optimization`
          : `✅ Validation complete: ${validationSummary.warningCount} warnings found`
      }
      setProcessingHistory(prev => [...prev, validationStep])
    }
    
    // Only proceed to optimization if validation passed or no validation issues
    if (!validationSummary || validationSummary.canProceedToOptimization) {
      setCurrentStep('optimize')
    }
    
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
    // OptimizationPanel handles its own loading state
    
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

  const handleOptimizationStart = useCallback(() => {
    // OptimizationPanel handles its own loading state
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
    <>

      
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
            hideValidationPanel={currentStep === 'optimize' || currentStep === 'export' || currentStep === 'results'}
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
            key="optimization-panel"
            processedOrders={processingResult.validOrders.map(order => order.originalOrder)}
            pOrderResult={processingResult}
            onOptimizationComplete={handleOptimizationComplete}
            onOptimizationStart={handleOptimizationStart}
            isProcessing={isProcessing}
            uploadedOrders={uploadedOrders}
            selectedDate={selectedDate}
            selectedDateLabel={selectedDateLabel}
            processingHistory={processingHistory}
            validationSummary={validationSummary}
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
          {/* Packages & Shipping Results */}
          <CyberCard title="Packages & Shipping Results" glow>
            <div className="space-y-4">
              {/* Search and Filter Controls */}
              <TableControls
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="Search by Order #, P.Order#, Shipment #, Carrier, or Service..."
                filterValue={statusFilter}
                onFilterChange={(value) => setStatusFilter(value as typeof statusFilter)}
                filterOptions={[
                  { value: 'all', label: 'All Results' },
                  { value: 'sf-express', label: 'SF Express' },
                  { value: 'yun', label: 'Yun' },
                  { value: 'yun-a01', label: 'Yun A01' },
                  { value: 'yun-island', label: 'Yun Island' },
                  { value: 'cp-epacket', label: 'CP e-packet' }
                ]}
                resultCount={filteredOptimizationResults.length}
                totalCount={optimizationResults.length}
              />
              
              <div className="overflow-auto max-h-[500px] border border-gray-700 rounded-lg scrollbar-thin scrollbar-thumb-cyber-blue scrollbar-track-gray-800">
                <table className="w-full text-sm" style={{ minWidth: '1000px' }}>
                  <thead className="bg-gray-900 sticky top-0 z-10 shadow-lg">
                    <tr className="border-b-2 border-cyber-blue/50">
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '140px' }}>Order #</th>
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '160px' }}>P.Order #</th>
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '140px' }}>Shipment #</th>
                      <th className="text-center p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '80px' }}>Packages</th>
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '100px' }}>Total Weight</th>
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '100px' }}>Carrier</th>
                      <th className="text-left p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '80px' }}>Service</th>
                      <th className="text-right p-3 text-cyber-blue font-medium bg-gray-900" style={{ minWidth: '80px' }}>Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOptimizationResults.map((result, index) => {
                      const correspondingOrder = processingResult?.validOrders?.find(order => {
                        const originalOrderNumber = order.originalOrder['Order #'].replace(/-S\d+.*$/, '')
                        return originalOrderNumber === result.orderId
                      })
                      
                      return (
                        <tr key={index} className="border-b border-gray-800 hover:bg-gray-800/30 transition-colors">
                          <td className="p-3 text-gray-300 font-mono text-xs">{result.orderId}</td>
                          <td className="p-3 text-cyan-400 font-mono text-xs">{correspondingOrder?.pOrderNumber || result.orderId}</td>
                          <td className="p-3 text-yellow-400 font-mono text-xs">
                            {(() => {
                              // Get all shipment numbers from all packages
                              const shipmentNumbers = result.optimalConfiguration?.packages
                                ?.map(pkg => pkg.selectedShipping?.shipmentNumber)
                                .filter(num => num) || []
                              
                              if (shipmentNumbers.length === 0) return 'N/A'
                              if (shipmentNumbers.length === 1) return shipmentNumbers[0]
                              
                              const tooltipId = `shipment-export-${index}`
                              
                              return (
                                <div 
                                  className="relative cursor-pointer"
                                  onMouseEnter={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect()
                                    setTooltipPosition({
                                      x: rect.left + rect.width / 2,
                                      y: rect.top - 10
                                    })
                                    setHoveredShipment(tooltipId)
                                  }}
                                  onMouseLeave={() => setHoveredShipment(null)}
                                >
                                  <div className="truncate">
                                    {shipmentNumbers[0]}...
                                  </div>
                                  {hoveredShipment === tooltipId && typeof window !== 'undefined' && createPortal(
                                    <div className="fixed z-[9999] px-4 py-3 text-sm text-white bg-gray-900 border-2 border-cyan-500 rounded-lg shadow-2xl whitespace-pre-line break-words max-w-sm select-text pointer-events-none"
                                         style={{
                                           left: `${tooltipPosition.x}px`,
                                           top: `${tooltipPosition.y}px`,
                                           transform: 'translate(-50%, -100%)',
                                           minWidth: '250px'
                                         }}>
                                      <div className="font-mono text-sm leading-relaxed">
                                        {shipmentNumbers.join('\n')}
                                      </div>
                                      <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-6 border-r-6 border-t-6 border-transparent border-t-cyan-500"></div>
                                    </div>,
                                    document.body
                                  )}
                                </div>
                              )
                            })()}
                          </td>
                          <td className="p-3 text-center text-gray-300">{result.optimalConfiguration?.packages.length || 0}</td>
                          <td className="p-3 text-gray-300">{(result.optimalConfiguration?.totalWeight || 0).toFixed(3)}kg</td>
                          <td className="p-3 text-green-400 font-medium">
                            {result.optimalConfiguration?.carrierBreakdown?.[0]?.carrier || 'Unknown'}
                          </td>
                          <td className="p-3 text-gray-300">{result.optimalConfiguration?.carrierBreakdown?.[0]?.method || 'N/A'}</td>
                          <td className="p-3 text-right text-green-400 font-mono">
                            ${convertRmbToUsd(result.optimalShippingCost || 0).toFixed(2)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Summary Statistics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-4 border-t border-gray-700">
                <div className="text-center">
                  <div className="text-xl font-bold text-cyber-blue">
                    {filteredOptimizationResults.length}
                  </div>
                  <div className="text-xs text-gray-400">Filtered Orders</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-green-400">
                    {filteredOptimizationResults.reduce((sum, result) => sum + (result.optimalConfiguration?.packages.length || 0), 0)}
                  </div>
                  <div className="text-xs text-gray-400">Total Packages</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-yellow-400">
                    {filteredOptimizationResults.reduce((sum, result) => sum + (result.optimalConfiguration?.totalWeight || 0), 0).toFixed(2)}kg
                  </div>
                  <div className="text-xs text-gray-400">Total Weight</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-cyan-400">
                    ${filteredOptimizationResults.reduce((sum, result) => sum + convertRmbToUsd(result.optimalShippingCost || 0), 0).toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-400">Total Cost</div>
                </div>
              </div>
            </div>
          </CyberCard>

          <ExportPanel
                        processedOrders={(() => {
              if (!processingResult?.validOrders || optimizationResults.length === 0) {
                return []
              }

              console.log('🔍 Creating export data:', {
                validOrdersCount: processingResult.validOrders.length,
                optimizationResultsCount: optimizationResults.length
              })

              return processingResult.validOrders.map(order => {
                const originalOrderNumber = order.originalOrder['Order #'].replace(/-S\d+.*$/, '')
                const optimizationResult = optimizationResults.find(opt => opt.orderId === originalOrderNumber)

                console.log(`🔍 Mapping order ${order.pOrderNumber} (${originalOrderNumber}):`, {
                  hasOptimizationResult: !!optimizationResult,
                  packagesCount: optimizationResult?.optimalConfiguration?.packages?.length || 'N/A',
                  shipmentNumbers: optimizationResult?.optimalConfiguration?.packages?.map(p => p.selectedShipping?.shipmentNumber) || []
                })

                return {
                  pOrderNumber: order.pOrderNumber || order.originalOrder['Order #'],
                  originalData: order.originalOrder,
                  optimizedShipping: optimizationResult ? {
                    selectedCarrier: optimizationResult.optimalConfiguration?.carrierBreakdown?.[0]?.carrier || 'Unknown',
                    totalCost: optimizationResult.optimalShippingCost || 0,
                    totalWeight: optimizationResult.optimalConfiguration?.totalWeight || 0,
                    packageCount: optimizationResult.optimalConfiguration?.packages.length || 1,
                    serviceName: optimizationResult.optimalConfiguration?.carrierBreakdown?.[0]?.method || '',
                    shipmentNumber: optimizationResult.optimalConfiguration?.packages?.[0]?.selectedShipping?.shipmentNumber || '',
                    carrierBreakdown: optimizationResult.optimalConfiguration?.carrierBreakdown || []
                  } : undefined,
                  optimizationResult: optimizationResult,
                  processingStatus: 'success' as const,
                  appliedRules: optimizationResult?.appliedRules || [],
                  warnings: optimizationResult?.warnings || [],
                  errors: order.skipReason ? [order.skipReason] : [],
                  processingTime: Date.now()
                }
              })
            })()}
            onClose={() => setCurrentStep('results')}
          />

          <TrackingNumberImport
            processedOrders={(() => {
              if (!processingResult?.validOrders || optimizationResults.length === 0) {
                return []
              }

              return processingResult.validOrders.map(order => {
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
                    serviceName: optimizationResult.optimalConfiguration?.carrierBreakdown?.[0]?.method || '',
                    shipmentNumber: optimizationResult.optimalConfiguration?.packages?.[0]?.selectedShipping?.shipmentNumber || '',
                    carrierBreakdown: optimizationResult.optimalConfiguration?.carrierBreakdown || []
                  } : undefined,
                  optimizationResult: optimizationResult,
                  processingStatus: 'success' as const,
                  appliedRules: optimizationResult?.appliedRules || [],
                  warnings: optimizationResult?.warnings || [],
                  errors: order.skipReason ? [order.skipReason] : [],
                  processingTime: Date.now()
                }
              })
            })()}
            className="mt-6"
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
    </>
  )
} 