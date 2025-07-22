'use client'

import { useState, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { CyberCard } from '@/components/ui/cyber-card'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import SmartTooltip from '@/components/ui/SmartTooltip'
import RevolutionaryActionDropdown from './RevolutionaryActionDropdown'

interface OptimizationResultsTableProps {
  results: OptimizationResult[]
  showDetails?: boolean
  onToggleDetails?: (orderId: string) => void
}

export default function OptimizationResultsTable({ 
  results, 
  showDetails = false,
  onToggleDetails 
}: OptimizationResultsTableProps) {
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'optimized' | 'standard' | 'error'>('all')
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  const [tableHeight, setTableHeight] = useState<number>(460) // Default height to match P.Order# Results table
  const [isResizing, setIsResizing] = useState<boolean>(false)

  const filteredResults = useMemo(() => {
    let filtered = results

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(result => 
        result.orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        result.originalOrders.some(order => 
          order['Order #'].toLowerCase().includes(searchTerm.toLowerCase()) ||
          order['Product Type'].toLowerCase().includes(searchTerm.toLowerCase())
        )
      )
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(result => {
        switch (statusFilter) {
          case 'optimized': return result.totalSavings > 0
          case 'standard': return result.totalSavings === 0 && result.errors.length === 0
          case 'error': return result.errors.length > 0
          default: return true
        }
      })
    }

    return filtered
  }, [results, searchTerm, statusFilter])

  const toggleRowExpansion = useCallback((orderId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev)
      if (newSet.has(orderId)) {
        newSet.delete(orderId)
      } else {
        newSet.add(orderId)
      }
      return newSet
    })
  }, [])

  // Drag-to-resize functionality
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsResizing(true)
    
    const startY = e.clientY
    const startHeight = tableHeight
    
    // Disable text selection during drag
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'ns-resize'
    
    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      const deltaY = e.clientY - startY
      const newHeight = Math.max(200, Math.min(800, startHeight + deltaY)) // Min 200px, max 800px
      
      // Use requestAnimationFrame for smoother updates
      requestAnimationFrame(() => {
        setTableHeight(newHeight)
      })
    }
    
    const handleMouseUp = () => {
      setIsResizing(false)
      
      // Restore default cursor and text selection
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      
      document.removeEventListener('mousemove', handleMouseMove, { capture: true })
      document.removeEventListener('mouseup', handleMouseUp, { capture: true })
    }
    
    // Use capture: true for better event handling
    document.addEventListener('mousemove', handleMouseMove, { capture: true })
    document.addEventListener('mouseup', handleMouseUp, { capture: true })
  }, [tableHeight])

  const formatCurrency = (amount: number): string => {
    return `$${amount.toFixed(2)}`
  }

  const getStatusBadge = (result: OptimizationResult) => {
    if (result.errors.length > 0) {
      return <span className="px-2 py-1 bg-red-900/30 text-red-400 rounded text-xs">Error</span>
    }
    if (result.totalSavings > 0) {
      return <span className="px-2 py-1 bg-green-900/30 text-green-400 rounded text-xs">Optimized</span>
    }
    return <span className="px-2 py-1 bg-gray-900/30 text-gray-400 rounded text-xs">Standard</span>
  }

  const getOptimalCarrier = (result: OptimizationResult): string => {
    // Get carrier from the optimal configuration's carrier breakdown
    if (result.optimalConfiguration?.carrierBreakdown && result.optimalConfiguration.carrierBreakdown.length > 0) {
      return result.optimalConfiguration.carrierBreakdown[0]?.carrier || 'N/A'
    }
    return 'N/A'
  }

  const getAlternativeCarriers = (result: OptimizationResult): any[] => {
    // Get alternative carriers from other configurations
    if (!result.optimalConfiguration?.carrierBreakdown) {
      return []
    }
    
    // Get unique carriers from the optimal configuration's carrier breakdown
    const carriers = result.optimalConfiguration.carrierBreakdown
      .slice(0, 3) // Take up to 3 carriers
      .map(breakdown => ({
        carrier: breakdown.carrier,
        method: breakdown.method,
        cost: breakdown.cost
      }))
    
    return carriers
  }

  // Helper function to get product type summary
  const getProductTypeSummary = (orders: any[]): string => {
    const productCounts = orders.reduce((acc, order) => {
      const productType = order['Product Type']
      if (productType) {
        acc[productType] = (acc[productType] || 0) + 1
      }
      return acc
    }, {} as Record<string, number>)

    const summary = Object.entries(productCounts)
      .map(([type, count]: [string, number]) => count > 1 ? `${count} ${type}` : type)
      .join(', ')

    return summary
  }

  // Helper function to get ALL P.Order#s from processed orders
  const getAllPOrderNumbers = (result: OptimizationResult): string => {
    // Try to get from processedOrders first (which should have pOrderNumber)
    const processedPOrders = result.processedOrders
      ?.map(order => order.pOrderNumber)
      .filter(pOrder => pOrder && pOrder.trim() !== '')
      .filter((pOrder, index, self) => self.indexOf(pOrder) === index) // Remove duplicates
    
    if (processedPOrders && processedPOrders.length > 0) {
      return processedPOrders.join('\n')
    }
    
    // Fallback to originalOrders if processedOrders don't have P.Order#
    const originalPOrders = result.originalOrders
      .map(order => order.pOrderNumber || order['P. Order #'])
      .filter(pOrder => pOrder && pOrder.trim() !== '')
      .filter((pOrder, index, self) => self.indexOf(pOrder) === index) // Remove duplicates
    
    return originalPOrders.length > 0 ? originalPOrders.join('\n') : 'N/A'
  }

  // Helper function to clean order number (remove -S1, -S2 suffixes)
  const getCleanOrderNumber = (orderId: string): string => {
    return orderId.replace(/-S\d+.*$/, '')
  }

  return (
    <CyberCard title="Packages & Shipping Results">
      <div className="space-y-4">
        {/* Header with Search and Filter */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <input
              type="text"
              placeholder="Search orders..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="all">All Results</option>
              <option value="optimized">Optimized</option>
              <option value="standard">Standard</option>
              <option value="error">Errors</option>
            </select>
          </div>
          <div className="flex items-center px-3 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-sm text-gray-400">
            Showing {filteredResults.length} of {results.length}
          </div>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto">
          <div className="relative">
            <div 
              className={`border border-gray-600 rounded-[12px] overflow-y-auto ${
                isResizing ? '' : 'transition-all duration-200'
              }`}
              style={{ 
                height: `${tableHeight}px`,
                maxHeight: `${tableHeight}px`
              }}
            >
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-800 border-b border-gray-600 z-10">
                  <tr>
                    <th className="text-left p-3 text-gray-400 font-medium">Order #</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Country</th>
                    <th className="text-left p-3 text-gray-400 font-medium">P.Order#</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Items</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Product Type</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Optimal Carrier</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Cost</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Status</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.map((result) => (
                    <tr 
                      key={result.orderId} 
                      className="border-b border-gray-700/50 hover:bg-gray-800/20 cursor-pointer"
                      onClick={() => toggleRowExpansion(result.orderId)}
                    >
                      <td className="p-3 text-gray-300 font-mono text-xs">{getCleanOrderNumber(result.orderId)}</td>
                      <td className="p-3 text-gray-300 font-mono text-xs">{result.originalOrders[0]?.['Shipping Country'] || 'N/A'}</td>
                      <td className="p-3">
                        <SmartTooltip 
                          text={getAllPOrderNumbers(result)}
                          maxWidth="150px"
                          className="text-gray-300 text-xs"
                        />
                      </td>
                      <td className="p-3 text-gray-300">{result.originalOrders.length}</td>
                      <td className="p-3">
                        <SmartTooltip 
                          text={getProductTypeSummary(result.originalOrders)}
                          maxWidth="120px"
                          className="text-gray-300 text-xs"
                        />
                      </td>
                      <td className="p-3 text-cyan-400 font-medium">
                        {result.errors.length > 0 ? (
                          <span className="text-red-400">Error</span>
                        ) : (
                          getOptimalCarrier(result)
                        )}
                      </td>
                      <td className="p-3 text-white font-mono">
                        {result.errors.length > 0 ? (
                          <span className="text-red-400">$0.00</span>
                        ) : (
                          formatCurrency(result.optimalShippingCost)
                        )}
                      </td>
                      <td className="p-3">{getStatusBadge(result)}</td>
                      <td className="p-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setActiveDropdown(result.orderId)
                          }}
                          className="px-3 py-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white text-xs rounded-lg transition-colors font-medium"
                        >
                          Analyze
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredResults.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-gray-400">
                        No optimization results match your search criteria
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Drag Resize Handle */}
            <div 
              className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyan-500/20 hover:bg-cyan-500/40 rounded-tl-lg border-l-2 border-t-2 border-cyan-500/50 transition-colors ${isResizing ? 'bg-cyan-500/60' : ''}`}
              onMouseDown={handleMouseDown}
              title="Drag to resize table height"
            >
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-2 h-2 border-r-2 border-b-2 border-cyan-500/70 transform rotate-45"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Revolutionary Action Dropdown - Rendered as Portal */}
      {activeDropdown && typeof window !== 'undefined' && createPortal(
        <RevolutionaryActionDropdown
          result={results.find(r => r.orderId === activeDropdown)!}
          onClose={() => setActiveDropdown(null)}
        />,
        document.body
      )}
    </CyberCard>
  )
}