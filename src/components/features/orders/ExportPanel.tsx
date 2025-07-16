'use client'

import { useState, useEffect, useCallback } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import { ProcessedOrder, ExportHistory, ProcessingStatistics } from '@/types'
import { ExportManager } from '@/lib/export/export-manager'
import { AnalyticsManager } from '@/lib/analytics/analytics-manager'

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
  const [isLoading, setIsLoading] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null)
  const [exportHistory, setExportHistory] = useState<ExportHistory[]>([])
  const [statistics, setStatistics] = useState<ProcessingStatistics | null>(null)
  const [selectedExportType, setSelectedExportType] = useState<'dianxiaomi' | 'csv' | 'failed'>('dianxiaomi')
  const [exportOptions, setExportOptions] = useState({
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

  const generateStatistics = useCallback(() => {
    if (processedOrders.length > 0) {
      const stats = analyticsManager.generateProcessingStatistics(processedOrders)
      setStatistics(stats)
    }
  }, [processedOrders, analyticsManager])

  useEffect(() => {
    loadExportHistory()
    generateStatistics()
  }, [loadExportHistory, generateStatistics])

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

      let result: { filename: string; content: string }

      switch (selectedExportType) {
        case 'dianxiaomi':
          const dianxiaomiResult = await exportManager.exportToDianxiaomi(processedOrders, exportOptions)
          result = { filename: dianxiaomiResult.filename, content: dianxiaomiResult.content }
          exportManager.downloadFile(result.filename, result.content, 'text/tab-separated-values')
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
      case 'dianxiaomi': return 'Dianxiaomi TSV'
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
                Dianxiaomi TSV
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

          {/* Export Options */}
          {selectedExportType === 'dianxiaomi' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Shop Account</label>
                <input
                  type="text"
                  value={exportOptions.shopAccount}
                  onChange={(e) => setExportOptions(prev => ({ ...prev, shopAccount: e.target.value }))}
                  className="w-full px-3 py-2 bg-cyber-dark border border-gray-600 rounded-lg text-white"
                  placeholder="Enter shop account"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Default Warehouse</label>
                <input
                  type="text"
                  value={exportOptions.defaultWarehouse}
                  onChange={(e) => setExportOptions(prev => ({ ...prev, defaultWarehouse: e.target.value }))}
                  className="w-full px-3 py-2 bg-cyber-dark border border-gray-600 rounded-lg text-white"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="includeShipping"
                  checked={exportOptions.includeShipping}
                  onChange={(e) => setExportOptions(prev => ({ ...prev, includeShipping: e.target.checked }))}
                  className="w-4 h-4 text-cyber-blue bg-cyber-dark border-gray-600 rounded focus:ring-cyber-blue"
                />
                <label htmlFor="includeShipping" className="text-sm text-gray-300">Include shipping costs</label>
              </div>
            </div>
          )}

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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-cyber-blue">{statistics.totalOrders}</div>
              <div className="text-sm text-gray-400">Total Orders</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">{statistics.successfulOrders}</div>
              <div className="text-sm text-gray-400">Successful</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-400">{statistics.failedOrders}</div>
              <div className="text-sm text-gray-400">Failed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-magenta-400">{successRate}%</div>
              <div className="text-sm text-gray-400">Success Rate</div>
            </div>
          </div>
          
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-xl font-bold text-cyber-blue">{statistics.totalPackages}</div>
              <div className="text-sm text-gray-400">Total Packages</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-green-400">${statistics.totalShippingCost.toFixed(2)}</div>
              <div className="text-sm text-gray-400">Total Shipping Cost</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-magenta-400">${statistics.totalSavings.toFixed(2)}</div>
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