'use client'

import { useState, useMemo, useCallback } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import { ShippingQuote } from '@/lib/shipping-cost-calculator'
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
  const [isTableExpanded, setIsTableExpanded] = useState(false)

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
    return result.shippingResults[0]?.cheapestQuote?.carrier || 'N/A'
  }

  const getAlternativeCarriers = (result: OptimizationResult): ShippingQuote[] => {
    return result.shippingResults[0]?.quotes.slice(1, 3) || []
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
      .map(([type, count]) => count > 1 ? `${count} ${type}` : type)
      .join(', ')

    return summary
  }

  // Helper function to get ALL P.Order#s from original orders
  const getAllPOrderNumbers = (orders: any[]): string => {
    const pOrders = orders
      .map(order => order['P. Order #'])
      .filter(pOrder => pOrder && pOrder.trim() !== '')
      .filter((pOrder, index, self) => self.indexOf(pOrder) === index) // Remove duplicates
    return pOrders.length > 0 ? pOrders.join(', ') : 'N/A'
  }

  // Helper function to clean order number (remove -S1, -S2 suffixes)
  const getCleanOrderNumber = (orderId: string): string => {
    return orderId.replace(/-S\d+.*$/, '')
  }

  return (
    <CyberCard title="Optimization Results">
      <div className="space-y-4">
        {/* Header with Expand Button */}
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
          <div className="flex items-center gap-4">
            <div className="flex items-center px-3 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-sm text-gray-400">
              Showing {filteredResults.length} of {results.length}
            </div>
            <button
              onClick={() => setIsTableExpanded(!isTableExpanded)}
              className="flex items-center gap-2 px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
              title={isTableExpanded ? 'Collapse table' : 'Expand table'}
            >
              <span className="text-gray-300">
                {isTableExpanded ? 'Collapse' : 'Expand'}
              </span>
              <span className="text-cyan-400">
                {isTableExpanded ? '⬇️' : '⬆️'}
              </span>
            </button>
          </div>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto">
          <div className={`border border-gray-600 rounded-[12px] overflow-y-auto transition-all duration-300 ${
            isTableExpanded ? 'max-h-screen' : 'max-h-96'
          }`}>
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-800 border-b border-gray-600">
                <tr>
                  <th className="text-left p-3 text-gray-400 font-medium">Order #</th>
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
                    <td className="p-3 text-cyan-400 font-mono text-xs">
                      <SmartTooltip 
                        text={getAllPOrderNumbers(result.originalOrders)}
                        maxWidth="150px"
                        className="text-cyan-400 font-mono text-xs"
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
        </div>
      </div>

      {/* Revolutionary Action Dropdown */}
      {activeDropdown && (
        <RevolutionaryActionDropdown
          result={results.find(r => r.orderId === activeDropdown)!}
          onClose={() => setActiveDropdown(null)}
        />
      )}
    </CyberCard>
  )
}