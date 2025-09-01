'use client'

import { useState, useEffect, useCallback } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import { ProcessedOrder, ExportHistory, ProcessingStatistics } from '@/types'
import { ExportManager } from '@/lib/export/export-manager'
import { AnalyticsManager } from '@/lib/analytics/analytics-manager'
import { useExchangeRate } from '@/hooks/useExchangeRate'

interface ExportPanelProps {
  processedOrders: ProcessedOrder[]
  onClose: () => void
}

interface ExportProgress {
  stage: string
  progress: number
  total: number
  message: string
}

export function ExportPanel({ processedOrders, onClose }: ExportPanelProps) {
  const [exportManager] = useState(() => ExportManager.getInstance())
  const [analyticsManager] = useState(() => AnalyticsManager.getInstance())
  const { exchangeRate } = useExchangeRate()
  const [isLoading, setIsLoading] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [exportHistory, setExportHistory] = useState<ExportHistory[]>([])
  const [statistics, setStatistics] = useState<ProcessingStatistics | null>(null)
  const [selectedExportType, setSelectedExportType] = useState<'dianxiaomi' | 'csv' | 'failed'>('dianxiaomi')
  const [exportOptions] = useState({
    shopAccount: '',
    defaultWarehouse: '默认仓库',
    includeShipping: false
  })

  const loadExportHistory = useCallback(async () => {
    try {
      const history = exportManager.getExportHistory()
      setExportHistory(history)
    } catch (error) {
      console.error('Failed to load export history:', error)
    }
  }, [exportManager])

  const generateStatistics = useCallback(async () => {
    if (processedOrders.length > 0) {
      try {
        const stats = await analyticsManager.generateProcessingStatistics(processedOrders)
        setStatistics(stats)
      } catch (error) {
        console.error('Failed to generate statistics:', error)
      }
    }
  }, [processedOrders, analyticsManager])

  useEffect(() => {
    loadExportHistory()
    generateStatistics()
  }, [loadExportHistory, generateStatistics])

  // Sort orders for Dianxiaomi export: by shipping method count (low to high), then by P.Order# generation sequence
  const sortOrdersForDianxiaomi = (orders: ProcessedOrder[]): ProcessedOrder[] => {
    // Filter out DHL orders (they have separate Express export template)
    const standardOrders = orders.filter(order => {
      const shippingMethod = order.optimizedShipping?.serviceName || ''
      return !shippingMethod.includes('DHL')
    })

    console.log(`🔍 Sorting ${standardOrders.length} standard orders (${orders.length - standardOrders.length} DHL orders excluded)`)

    // Group by shipping method while preserving the original P.Order# sequence
    const methodGroups = new Map<string, ProcessedOrder[]>()
    
    // Process orders in their original sequence (already in P.Order# generation order)
    standardOrders.forEach((order, index) => {
      const shippingMethod = order.optimizedShipping?.serviceName || 'Unknown'
      if (!methodGroups.has(shippingMethod)) {
        methodGroups.set(shippingMethod, [])
      }
      
      // Add order to group - the array order will maintain P.Order# sequence
      methodGroups.get(shippingMethod)!.push(order)
      
      console.log(`📋 Order ${index + 1}: ${order.pOrderNumber} → ${shippingMethod}`)
    })

    // Sort method groups by count (ascending - smallest first)
    const sortedGroups = Array.from(methodGroups.entries())
      .sort(([, ordersA], [, ordersB]) => ordersA.length - ordersB.length)

    console.log(`📊 Shipping method groups (by count):`)
    sortedGroups.forEach(([method, orders]) => {
      console.log(`   ${method}: ${orders.length} orders - P.Order#s: ${orders.map(o => o.pOrderNumber).slice(0, 3).join(', ')}${orders.length > 3 ? '...' : ''}`)
    })

    // Flatten back to single array - P.Order# sequence is preserved within each group
    const sortedOrders: ProcessedOrder[] = []
    sortedGroups.forEach(([method, orders]) => {
      sortedOrders.push(...orders)
    })

    console.log(`✅ Final sorted sequence: ${sortedOrders.slice(0, 5).map(o => o.pOrderNumber).join(', ')}${sortedOrders.length > 5 ? '...' : ''}`)
    return sortedOrders
  }

  const handleExport = async () => {
    if (processedOrders.length === 0) {
      alert('No orders to export')
      return
    }

    setIsLoading(true)
    setExportProgress(null)

    try {
      // Set progress callback
      exportManager.setProgressCallback(setExportProgress)

      let result: { filename: string; content: string | ArrayBuffer }

      switch (selectedExportType) {
        case 'dianxiaomi':
          // Sort orders for Dianxiaomi export (exclude DHL, sort by method count then P.Order#)
          const sortedOrders = sortOrdersForDianxiaomi(processedOrders)
          console.log(`📋 Dianxiaomi Export: ${sortedOrders.length} orders (${processedOrders.length - sortedOrders.length} DHL orders excluded)`)
          
          // Generate both files
          console.log(`🚨 EXPORT PANEL: About to call exportManager.exportToDianxiaomi with ${sortedOrders.length} sorted orders`)
          const dualExportResult = await exportManager.exportToDianxiaomi(sortedOrders, {
            ...exportOptions,
            exchangeRate
          })
          
          // Download both files
          exportManager.downloadBothFiles(dualExportResult.dianxiaomi, dualExportResult.shippingCostSummary)
          
          console.log(`✅ Generated 2 files:`)
          console.log(`   📊 ${dualExportResult.dianxiaomi.filename} (Dianxiaomi Excel)`)
          console.log(`   📈 ${dualExportResult.shippingCostSummary.filename} (Shipping Cost Summary Excel)`)
          break
        
        case 'csv':
          result = await exportManager.exportToCSV(processedOrders, exportOptions)
          exportManager.downloadFile(result.filename, result.content, 'text/csv')
          break
        
        case 'failed':
          result = await exportManager.exportFailedOrders(processedOrders, exportOptions)
          exportManager.downloadFile(result.filename, result.content, 'text/csv')
          break
      }

      // Reload export history
      await loadExportHistory()
      
    } catch (error) {
      console.error('Export failed:', error)
      alert(`Export failed: ${error}`)
    } finally {
      setIsLoading(false)
      setExportProgress(null)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDate = (date: Date): string => {
    return new Date(date).toLocaleString()
  }

  const getExportTypeLabel = (type: string): string => {
    switch (type) {
      case 'dianxiaomi': return 'Dianxiaomi Excel'
      case 'csv': return 'CSV Export'
      case 'failed': return 'Failed Orders'
      default: return type
    }
  }



  const successRate = statistics ? 
    (statistics.successfulOrders / statistics.totalOrders * 100).toFixed(1) : '0'

  return (
    <div className="space-y-6">
      {/* Export Controls */}
      <CyberCard title="Export Controls" glow>
        <div className="space-y-4">
          {/* Export Type Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Export Type</label>
            <div className="flex space-x-4">
              <button
                onClick={() => setSelectedExportType('dianxiaomi')}
                className={`px-4 py-2 rounded-lg border transition-colors ${
                  selectedExportType === 'dianxiaomi'
                    ? 'bg-cyber-blue border-cyber-blue text-white'
                    : 'border-gray-600 text-gray-300 hover:border-cyber-blue'
                }`}
              >
                Dianxiaomi Excel
              </button>
              <button
                onClick={() => setSelectedExportType('csv')}
                className={`px-4 py-2 rounded-lg border transition-colors ${
                  selectedExportType === 'csv'
                    ? 'bg-cyber-blue border-cyber-blue text-white'
                    : 'border-gray-600 text-gray-300 hover:border-cyber-blue'
                }`}
              >
                CSV Export
              </button>
              <button
                onClick={() => setSelectedExportType('failed')}
                className={`px-4 py-2 rounded-lg border transition-colors ${
                  selectedExportType === 'failed'
                    ? 'bg-cyber-blue border-cyber-blue text-white'
                    : 'border-gray-600 text-gray-300 hover:border-cyber-blue'
                }`}
              >
                Failed Orders
              </button>
            </div>
          </div>



          {/* Export Button */}
          <div className="flex space-x-4">
            <CyberButton
              onClick={handleExport}
              disabled={isLoading || processedOrders.length === 0}
              className="flex-1"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <CyberSpinner size="sm" />
                  <span>Exporting...</span>
                </div>
              ) : (
                `Export ${getExportTypeLabel(selectedExportType)}`
              )}
            </CyberButton>
            <CyberButton onClick={onClose} variant="secondary">
              Close
            </CyberButton>
          </div>

          {/* Export Progress */}
          {exportProgress && (
            <div className="bg-cyber-dark/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-300">{exportProgress.stage}</span>
                <span className="text-sm text-cyber-blue">
                  {exportProgress.progress}/{exportProgress.total}
                </span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-cyber-blue h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(exportProgress.progress / exportProgress.total) * 100}%` }}
                />
              </div>
              <p className="text-xs text-gray-400 mt-1">{exportProgress.message}</p>
            </div>
          )}
        </div>
      </CyberCard>

      {/* Processing Statistics */}
      {statistics && (
        <CyberCard title="Processing Statistics" glow>
          {/* First Row - 4 boxes */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-cyber-blue/20">
              <div className="text-2xl font-bold text-cyber-blue">{statistics.totalOrders}</div>
              <div className="text-sm text-gray-400">Total Orders</div>
            </div>
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-green-500/20">
              <div className="text-2xl font-bold text-green-400">{statistics.successfulOrders}</div>
              <div className="text-sm text-gray-400">Successful</div>
            </div>
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-red-500/20">
              <div className="text-2xl font-bold text-red-400">{statistics.failedOrders}</div>
              <div className="text-sm text-gray-400">Failed</div>
            </div>
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-cyber-magenta/20">
              <div className="text-2xl font-bold text-cyber-magenta">{successRate}%</div>
              <div className="text-sm text-gray-400">Success Rate</div>
            </div>
          </div>
          
          {/* Second Row - 3 boxes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-cyber-blue/20">
              <div className="text-2xl font-bold text-cyber-blue">{statistics.totalPackages}</div>
              <div className="text-sm text-gray-400">Total Packages</div>
            </div>
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-green-500/20">
              <div className="text-2xl font-bold text-green-400">${statistics.totalShippingCost.toFixed(2)}</div>
              <div className="text-sm text-gray-400">Total Shipping Cost</div>
            </div>
            <div className="text-center p-4 bg-cyber-dark/30 rounded-[12px] border border-cyber-magenta/20">
              <div className="text-2xl font-bold text-cyber-magenta">${statistics.totalSavings.toFixed(2)}</div>
              <div className="text-sm text-gray-400">Estimated Savings</div>
            </div>
          </div>

          {/* Carrier Distribution */}
          <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-300 mb-3">Carrier Distribution</h4>
            <div className="space-y-2">
              {Object.entries(statistics.carrierDistribution).map(([carrier, count]) => (
                <div key={carrier} className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">{carrier}</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-700 rounded-full h-2">
                      <div 
                        className="bg-cyber-blue h-2 rounded-full"
                        style={{ width: `${(count / statistics.totalOrders) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm text-cyber-blue w-8 text-right">{count}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>



          {/* Dianxiaomi Export Order Preview */}
          <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-300 mb-3">
              Dianxiaomi Export Order 
              <span className="text-xs text-gray-400 ml-2">(by shipping method count, then P.Order#)</span>
            </h4>
            <div className="space-y-2">
              {(() => {
                // Get method distribution for standard orders (excluding DHL)
                const standardOrders = processedOrders.filter(order => {
                  const shippingMethod = order.optimizedShipping?.serviceName || ''
                  return !shippingMethod.includes('DHL')
                })

                const methodGroups = new Map<string, number>()
                standardOrders.forEach(order => {
                  const method = order.optimizedShipping?.serviceName || 'Unknown'
                  methodGroups.set(method, (methodGroups.get(method) || 0) + 1)
                })

                // Sort by count (ascending)
                const sortedMethods = Array.from(methodGroups.entries())
                  .sort(([, countA], [, countB]) => countA - countB)

                const totalStandardOrders = standardOrders.length
                const dhlOrders = processedOrders.length - totalStandardOrders

                return (
                  <>
                    {sortedMethods.map(([method, count], index) => (
                      <div key={method} className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs text-gray-500 w-6">{index + 1}.</span>
                          <span className="text-sm text-gray-300">{method}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-20 bg-gray-700 rounded-full h-2">
                            <div 
                              className="bg-green-500 h-2 rounded-full"
                              style={{ width: `${totalStandardOrders > 0 ? (count / totalStandardOrders) * 100 : 0}%` }}
                            />
                          </div>
                          <span className="text-sm text-green-400 w-8 text-right">{count}</span>
                        </div>
                      </div>
                    ))}
                    {dhlOrders > 0 && (
                      <div className="flex items-center justify-between border-t border-gray-700 pt-2 mt-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs text-gray-500 w-6">—</span>
                          <span className="text-sm text-gray-400">DHL (Express - Excluded)</span>
                        </div>
                        <span className="text-sm text-red-400 w-8 text-right">{dhlOrders}</span>
                      </div>
                    )}
                  </>
                )
              })()}
            </div>
          </div>

          {/* Shipping Cost Breakdown */}
          {statistics.shippingCostBreakdown && statistics.shippingCostBreakdown.length > 0 && (
            <div className="mt-6">
              <h4 className="text-sm font-medium text-gray-300 mb-4 flex items-center">
                <span className="mr-2">📊</span>
                Shipping Cost Breakdown (USD)
                <div className="ml-2 h-px bg-gradient-to-r from-cyber-blue/50 to-transparent flex-1"></div>
              </h4>
              <div className="overflow-x-auto">
                <div className="relative">
                  <table className="w-full border-collapse bg-cyber-dark/30 backdrop-blur-sm rounded-lg overflow-hidden shadow-2xl border border-cyber-blue/20">
                    <thead>
                      <tr className="bg-gradient-to-r from-cyber-blue/20 via-cyber-blue/10 to-cyber-blue/20 border-b border-cyber-blue/30">
                        <th className="px-4 py-3 text-left text-xs font-bold text-white uppercase tracking-wider border-r border-cyber-blue/20 relative">
                          <div className="flex items-center">
                            <span className="mr-1">🚢</span>
                            Carrier
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-cyber-blue/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-green-300 uppercase tracking-wider border-r border-cyber-blue/20 relative group">
                          <div className="transition-all duration-200 group-hover:text-green-200">
                            YWV HFCH
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-green-400/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-green-300 uppercase tracking-wider border-r border-cyber-blue/20 relative group">
                          <div className="transition-all duration-200 group-hover:text-green-200">
                            YWV PECH
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-green-400/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-green-300 uppercase tracking-wider border-r border-cyber-blue/20 relative group">
                          <div className="transition-all duration-200 group-hover:text-green-200">
                            YWV Others
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-green-400/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-orange-300 uppercase tracking-wider border-r border-cyber-blue/20 relative group">
                          <div className="transition-all duration-200 group-hover:text-orange-200">
                            Sellers HFCH
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-orange-400/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-orange-300 uppercase tracking-wider border-r border-cyber-blue/20 relative group">
                          <div className="transition-all duration-200 group-hover:text-orange-200">
                            Sellers PECH
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-orange-400/50 to-transparent"></div>
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-orange-300 uppercase tracking-wider relative group">
                          <div className="transition-all duration-200 group-hover:text-orange-200">
                            Sellers Others
                          </div>
                          <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-orange-400/50 to-transparent"></div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {statistics.shippingCostBreakdown.map((breakdown, index) => (
                        <tr 
                          key={breakdown.carrier} 
                          className={`
                            transition-all duration-300 hover:bg-cyber-blue/10 hover:shadow-lg hover:shadow-cyber-blue/20
                            ${index % 2 === 0 ? "bg-cyber-dark/40" : "bg-cyber-dark/20"}
                            border-b border-cyber-blue/10 hover:border-cyber-blue/30
                            group cursor-pointer
                          `}
                        >
                          <td className="px-4 py-3 text-sm font-bold text-cyber-blue border-r border-cyber-blue/20 group-hover:text-cyber-blue group-hover:shadow-sm">
                            <div className="flex items-center">
                              <span className="w-2 h-2 bg-cyber-blue rounded-full mr-2 opacity-50 group-hover:opacity-100 transition-opacity duration-200"></span>
                              {breakdown.carrier}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono border-r border-cyber-blue/20 transition-all duration-200">
                            {breakdown.ywvHfch > 0 ? (
                              <span className="text-green-300 group-hover:text-green-200 font-semibold">
                                ${breakdown.ywvHfch.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono border-r border-cyber-blue/20 transition-all duration-200">
                            {breakdown.ywvPech > 0 ? (
                              <span className="text-green-300 group-hover:text-green-200 font-semibold">
                                ${breakdown.ywvPech.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono border-r border-cyber-blue/20 transition-all duration-200">
                            {breakdown.ywvOthers > 0 ? (
                              <span className="text-green-300 group-hover:text-green-200 font-semibold">
                                ${breakdown.ywvOthers.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono border-r border-cyber-blue/20 transition-all duration-200">
                            {breakdown.sellersHfch > 0 ? (
                              <span className="text-orange-300 group-hover:text-orange-200 font-semibold">
                                ${breakdown.sellersHfch.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono border-r border-cyber-blue/20 transition-all duration-200">
                            {breakdown.sellersPech > 0 ? (
                              <span className="text-orange-300 group-hover:text-orange-200 font-semibold">
                                ${breakdown.sellersPech.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-center font-mono transition-all duration-200">
                            {breakdown.sellersOthers > 0 ? (
                              <span className="text-orange-300 group-hover:text-orange-200 font-semibold">
                                ${breakdown.sellersOthers.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-gray-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {/* Subtle glow effect */}
                  <div className="absolute inset-0 rounded-lg border border-cyber-blue/30 pointer-events-none shadow-lg shadow-cyber-blue/10"></div>
                </div>
              </div>
            </div>
          )}
        </CyberCard>
      )}

      {/* Export History */}
      <CyberCard title="Export History" glow>
        {exportHistory.length === 0 ? (
          <p className="text-center text-gray-400 py-8">No export history available</p>
        ) : (
          <div className="space-y-3">
            {exportHistory.slice(0, 10).map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-cyber-dark/50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm font-medium text-white">{item.filename}</span>
                    <span className="px-2 py-1 text-xs bg-cyber-blue/20 text-cyber-blue rounded">
                      {getExportTypeLabel(item.format)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {formatDate(item.exportedAt)} • {item.recordCount} records • {formatFileSize(item.fileSize)}
                  </div>
                </div>
              </div>
            ))}
            
            {exportHistory.length > 10 && (
              <div className="text-center">
                <button className="text-sm text-cyber-blue hover:underline">
                  View all {exportHistory.length} exports
                </button>
              </div>
            )}
          </div>
        )}
      </CyberCard>

      {/* Error Summary */}
      {statistics && Object.keys(statistics.errorSummary).length > 0 && (
        <CyberCard title="Error Summary" glow>
          <div className="space-y-2">
            {Object.entries(statistics.errorSummary).map(([errorType, count]) => (
              <div key={errorType} className="flex items-center justify-between">
                <span className="text-sm text-gray-300">{errorType}</span>
                <div className="flex items-center space-x-2">
                  <div className="w-16 bg-gray-700 rounded-full h-2">
                    <div 
                      className="bg-red-400 h-2 rounded-full"
                      style={{ width: `${(count / statistics.failedOrders) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm text-red-400 w-8 text-right">{count}</span>
                </div>
              </div>
            ))}
          </div>
        </CyberCard>
      )}
    </div>
  )
}

export default ExportPanel 