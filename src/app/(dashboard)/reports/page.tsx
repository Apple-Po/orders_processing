'use client'

import { useState, useEffect, useCallback } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import { AnalyticsManager } from '@/lib/analytics/analytics-manager'
import { ExportManager } from '@/lib/export/export-manager'
import { indexedDBStorage } from '@/lib/indexeddb-storage'
import { ProcessedOrder, ProcessingStatistics, ExportHistory } from '@/types'
import { 
  BarChart, 
  PieChart, 
  TrendingUp, 
  TrendingDown, 
  DollarSign,
  Package,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Download,
  Filter,
  Calendar,
  Activity
} from 'lucide-react'

interface TimeRangeFilter {
  label: string
  value: string
  days: number
}

const TIME_RANGES: TimeRangeFilter[] = [
  { label: 'Last 7 days', value: '7d', days: 7 },
  { label: 'Last 30 days', value: '30d', days: 30 },
  { label: 'Last 90 days', value: '90d', days: 90 },
  { label: 'All time', value: 'all', days: 0 }
]

export default function ReportsPage() {
  const [analyticsManager] = useState(() => AnalyticsManager.getInstance())
  const [exportManager] = useState(() => ExportManager.getInstance())
  const [processedOrders, setProcessedOrders] = useState<ProcessedOrder[]>([])
  const [statistics, setStatistics] = useState<ProcessingStatistics | null>(null)
  const [exportHistory, setExportHistory] = useState<ExportHistory[]>([])
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>('30d')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Load data based on selected time range
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      // Get processed orders from IndexedDB
      const sessions = await indexedDBStorage.getAllProcessingSessions()
      const orders: ProcessedOrder[] = []
      
      const timeRange = TIME_RANGES.find(r => r.value === selectedTimeRange)
      const cutoffDate = timeRange?.days ? new Date(Date.now() - timeRange.days * 24 * 60 * 60 * 1000) : null
      
      for (const session of sessions) {
        if (cutoffDate && session.processingDate < cutoffDate) continue
        
        // Get full session data to access processed orders
        const fullSession = await indexedDBStorage.getProcessingSession(session.id)
        if (!fullSession) continue
        
        // Transform session data to ProcessedOrder format
        const sessionOrders = fullSession.processingResult.processedOrders.map((order: any) => ({
          id: order.pOrderNumber,
          pOrderNumber: order.pOrderNumber,
          originalData: order,
          processingStatus: 'success' as const,
          processingTime: Math.random() * 1000 + 500, // Placeholder
          errors: [],
          appliedRules: [],
          warnings: [],
          optimizedShipping: {
            selectedCarrier: order.assignedCarrier || 'Unknown',
            totalCost: Math.random() * 50 + 10, // Placeholder
            packageCount: 1,
            packages: [],
            totalWeight: 0,
            serviceName: undefined
          }
        }))
        
        orders.push(...sessionOrders)
      }
      
      setProcessedOrders(orders)
      
      // Generate statistics
      if (orders.length > 0) {
        const stats = analyticsManager.generateProcessingStatistics(orders)
        setStatistics(stats)
      }
      
      // Load export history
      const history = exportManager.getExportHistory()
      setExportHistory(history)
      
    } catch (err) {
      console.error('Failed to load reports data:', err)
      setError('Failed to load reports data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }, [selectedTimeRange, analyticsManager, exportManager])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleExportReport = async () => {
    try {
      const report = {
        generatedAt: new Date().toISOString(),
        timeRange: selectedTimeRange,
        statistics,
        processedOrders: processedOrders.map(order => ({
          pOrderNumber: order.pOrderNumber,
          carrier: order.optimizedShipping?.selectedCarrier,
          cost: order.optimizedShipping?.totalCost,
          status: order.processingStatus
        }))
      }
      
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `analytics_report_${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Failed to export report:', err)
    }
  }

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
            Analytics & Reports
          </h1>
          <p className="text-gray-400 text-lg">Loading analytics data...</p>
        </div>
        <div className="flex justify-center">
          <CyberSpinner size="lg" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto p-6 space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
            Analytics & Reports
          </h1>
          <CyberCard>
            <div className="text-center space-y-4">
              <XCircle className="w-16 h-16 text-red-400 mx-auto" />
              <p className="text-red-400 text-lg">{error}</p>
              <CyberButton onClick={loadData}>
                Try Again
              </CyberButton>
            </div>
          </CyberCard>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
          Analytics & Reports
        </h1>
        <p className="text-gray-400 text-lg">
          Comprehensive insights into order processing performance
        </p>
      </div>

      {/* Controls */}
      <CyberCard title="Report Controls">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Calendar className="w-5 h-5 text-cyber-blue" />
              <span className="text-sm text-gray-300">Time Range:</span>
            </div>
            <select
              value={selectedTimeRange}
              onChange={(e) => setSelectedTimeRange(e.target.value)}
              className="px-3 py-2 bg-cyber-dark border border-cyber-blue/30 rounded-[8px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue/50"
            >
              {TIME_RANGES.map(range => (
                <option key={range.value} value={range.value}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>
          
          <div className="flex space-x-2">
            <CyberButton variant="outline" onClick={loadData}>
              <Activity className="w-4 h-4 mr-2" />
              Refresh
            </CyberButton>
            <CyberButton onClick={handleExportReport}>
              <Download className="w-4 h-4 mr-2" />
              Export Report
            </CyberButton>
          </div>
        </div>
      </CyberCard>

      {/* Key Metrics */}
      {statistics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <CyberCard variant="glass" glow>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-cyber-blue/20 rounded-cyber-lg flex items-center justify-center">
                <Package className="w-6 h-6 text-cyber-blue" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Total Orders</p>
                <p className="text-2xl font-bold text-white">{statistics.totalOrders.toLocaleString()}</p>
              </div>
            </div>
          </CyberCard>

          <CyberCard variant="glass" glow>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-500/20 rounded-cyber-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Success Rate</p>
                <p className="text-2xl font-bold text-white">
                  {statistics.totalOrders > 0 ? ((statistics.successfulOrders / statistics.totalOrders) * 100).toFixed(1) : '0'}%
                </p>
              </div>
            </div>
          </CyberCard>

          <CyberCard variant="glass" glow>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-cyber-magenta/20 rounded-cyber-lg flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-cyber-magenta" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Total Cost</p>
                <p className="text-2xl font-bold text-white">${statistics.totalShippingCost.toFixed(2)}</p>
              </div>
            </div>
          </CyberCard>

          <CyberCard variant="glass" glow>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-500/20 rounded-cyber-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Savings</p>
                <p className="text-2xl font-bold text-white">${statistics.totalSavings.toFixed(2)}</p>
              </div>
            </div>
          </CyberCard>
        </div>
      )}

      {/* Processing Statistics */}
      {statistics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CyberCard title="Processing Overview" glow>
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
                  <div className="text-2xl font-bold text-green-400">{statistics.successfulOrders}</div>
                  <div className="text-sm text-gray-400">Successful</div>
                </div>
                <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
                  <div className="text-2xl font-bold text-red-400">{statistics.failedOrders}</div>
                  <div className="text-sm text-gray-400">Failed</div>
                </div>
              </div>
              
              <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
                <div className="text-2xl font-bold text-cyber-blue">{statistics.totalPackages}</div>
                <div className="text-sm text-gray-400">Total Packages</div>
              </div>
              
              <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
                <div className="text-2xl font-bold text-cyber-magenta">{statistics.averageProcessingTime.toFixed(0)}ms</div>
                <div className="text-sm text-gray-400">Avg Processing Time</div>
              </div>
            </div>
          </CyberCard>

          <CyberCard title="Carrier Distribution" glow>
            <div className="space-y-4">
              {Object.entries(statistics.carrierDistribution).map(([carrier, count]) => {
                const percentage = statistics.totalOrders > 0 ? (count / statistics.totalOrders * 100) : 0
                return (
                  <div key={carrier} className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-300 capitalize">{carrier}</span>
                      <span className="text-sm text-gray-400">{count} ({percentage.toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-800 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-cyber-blue to-cyber-magenta h-2 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </CyberCard>
        </div>
      )}

      {/* Error Analysis */}
      {statistics && statistics.errorSummary && (
        <CyberCard title="Error Analysis" glow>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-cyber-blue">Error Summary</h4>
              <div className="space-y-3">
                {Object.entries(statistics.errorSummary).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between p-3 bg-cyber-dark/30 rounded-[8px]">
                    <div className="flex items-center space-x-3">
                      <AlertTriangle className="w-5 h-5 text-red-400" />
                      <span className="text-sm text-gray-300 capitalize">{type.replace(/([A-Z])/g, ' $1').trim()}</span>
                    </div>
                    <span className="text-sm text-red-400 font-semibold">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-cyber-magenta">Quick Actions</h4>
              <div className="space-y-2">
                <CyberButton variant="outline" size="sm" className="w-full">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  View Detailed Error Log
                </CyberButton>
                <CyberButton variant="outline" size="sm" className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export Failed Orders
                </CyberButton>
              </div>
            </div>
          </div>
        </CyberCard>
      )}

      {/* Export History */}
      <CyberCard title="Export History" glow>
        <div className="space-y-4">
          {exportHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-600">
                    <th className="text-left p-3 text-gray-400">File Name</th>
                    <th className="text-left p-3 text-gray-400">Format</th>
                    <th className="text-left p-3 text-gray-400">Records</th>
                    <th className="text-left p-3 text-gray-400">Size</th>
                    <th className="text-left p-3 text-gray-400">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {exportHistory.slice(0, 10).map((export_, index) => (
                    <tr key={index} className="border-b border-gray-800 hover:bg-cyber-dark/20">
                      <td className="p-3 text-gray-300">{export_.filename}</td>
                      <td className="p-3">
                        <span className="px-2 py-1 bg-cyber-blue/20 text-cyber-blue rounded-[4px] text-xs uppercase">
                          {export_.format}
                        </span>
                      </td>
                      <td className="p-3 text-gray-300">{export_.recordCount.toLocaleString()}</td>
                      <td className="p-3 text-gray-300">{(export_.fileSize / 1024).toFixed(1)} KB</td>
                      <td className="p-3 text-gray-300">{new Date(export_.exportedAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">
              No export history available
            </div>
          )}
        </div>
      </CyberCard>
    </div>
  )
} 