'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { CyberCard } from '@/components/ui/cyber-card'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import SmartTooltip from '@/components/ui/SmartTooltip'
import RevolutionaryActionDropdown from './RevolutionaryActionDropdown'
import { ShipmentNumberGenerator } from '@/lib/shipment-number-generator'

// Map shipping methods to carrier codes
const SHIPPING_METHOD_MAP = {
  'SF EXDCD': 'SF EXDCD',
  'EXDCD': 'SF EXDCD',  // Add this mapping
  'SF e-packet': 'SF e-packet',
  'Yun': 'Yun',
  'Yun Island': 'Yun Island',
  'Yun A01': 'Yun A01',
  'CP e-packet': 'CP e-packet',
  'DHL': 'DHL'
} as const

type ShippingMethodMap = typeof SHIPPING_METHOD_MAP
type ShippingMethod = ShippingMethodMap[keyof ShippingMethodMap]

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
  const [debug, setDebug] = useState<string[]>([])

  // Add state for shipment numbers
  const [shipmentNumbers, setShipmentNumbers] = useState<Record<string, string[]>>({})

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

  // Generate shipment numbers when results change
  useEffect(() => {
    if (!results.length) return;
    
    const generator = new ShipmentNumberGenerator()
    
    // Convert optimization results to package groups
    const packageGroups = results.flatMap(result => {
      const { orderId, optimalConfiguration, originalOrders } = result
      if (!optimalConfiguration) return []

      // Get the original order ID (without -S suffix)
      const baseOrderId = orderId.replace(/-S\d+$/, '')

      return optimalConfiguration.packages.map(pkg => {
        const shippingMethod = pkg.selectedShipping?.method
        if (!shippingMethod || !(shippingMethod in SHIPPING_METHOD_MAP)) {
          console.error(`Invalid shipping method: ${shippingMethod}`)
          return null
        }

        const mappedMethod = SHIPPING_METHOD_MAP[shippingMethod as keyof ShippingMethodMap]
        return {
          originalOrder: baseOrderId,
          items: originalOrders,
          weight: pkg.weight.totalWeight,
          shippingMethod: mappedMethod
        }
      }).filter((pkg): pkg is NonNullable<typeof pkg> => pkg !== null)
    })

    try {
      // Generate shipment numbers
      const shipmentResults = generator.generateShipmentNumbers(packageGroups)
      
      // Create mapping from base order ID to shipment numbers
      const groupedNumbers: Record<string, string[]> = {}
      
      // Group shipment numbers by base order ID
      results.forEach(result => {
        const baseOrderId = result.orderId.replace(/-S\d+$/, '')
        // Look for shipment numbers where the original order matches either the full ID or the processed ID
        const numbers = shipmentResults.filter(sr => {
          const processedBaseId = baseOrderId.split('-').map(part => {
            if (!/[a-zA-Z]/.test(part)) return part
            return part.replace(/[a-zA-Z]+/g, match => match[0].toUpperCase())
          }).join('-')
          return sr.originalOrder === processedBaseId
        }).map(sr => sr.shipmentNumber)
        
        if (numbers.length > 0) {
          groupedNumbers[baseOrderId] = numbers
        }
      })

      setShipmentNumbers(groupedNumbers)
    } catch (error) {
      console.error('Failed to generate shipment numbers:', error)
    }
  }, [results])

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

  // Helper function to get product type summary with proper type assertion
  const getProductTypeSummary = (orders: any[]): string => {
    const productCounts: Record<string, number> = {}
    
    // Count products
    orders.forEach(order => {
      const productType = order['Product Type']
      if (productType) {
        productCounts[productType] = (productCounts[productType] || 0) + 1
      }
    })

    // Format the summary
    return Object.keys(productCounts)
      .map(type => productCounts[type] > 1 ? `${productCounts[type]} ${type}` : type)
      .join(', ')
  }

  // Helper function to get ALL P.Order#s from processed orders
  const getAllPOrderNumbers = (result: OptimizationResult): string => {
    // Try to get from processedOrders first
    const processedPOrders = result.processedOrders
      ?.map(order => order.processedOrder['P. Order #'])
      .filter(pOrder => pOrder && pOrder.trim() !== '')
      .filter((pOrder, index, self) => self.indexOf(pOrder) === index) // Remove duplicates
    
    if (processedPOrders && processedPOrders.length > 0) {
      return processedPOrders.join('\n')
    }
    
    // Fallback to originalOrders
    const originalPOrders = result.originalOrders
      .map(order => order['P. Order #'])
      .filter(pOrder => pOrder && pOrder.trim() !== '')
      .filter((pOrder, index, self) => self.indexOf(pOrder) === index) // Remove duplicates
    
    return originalPOrders.length > 0 ? originalPOrders.join('\n') : 'N/A'
  }

  // Helper function to get product summary for a specific package
  const getPackageProductSummary = (pkg: any): string => {
    const productCounts: Record<string, number> = {}
    
    // Count products in this package
    pkg.items.forEach((item: any) => {
      const productType = item.productType || item.product?.product_type || 'Unknown'
      const size = item.euSize || item.product?.size || 'N/A'
      const key = `${productType} (${size})`
      productCounts[key] = (productCounts[key] || 0) + (item.quantity || 1)
    })

    // Format the summary
    return Object.keys(productCounts)
      .map(type => productCounts[type] > 1 ? `${productCounts[type]} ${type}` : type)
      .join(', ')
  }

  // Helper function to clean order number (remove -S1, -S2 suffixes)
  const getCleanOrderNumber = (orderId: string): string => {
    return orderId.replace(/-S\d+.*$/, '')
  }

  // Helper function to get base order ID (without split suffixes)
  const getBaseOrderId = (orderId: string): string => {
    return orderId.replace(/-S\d+$/, '')
  }

  return (
    <div className="space-y-4">
      <CyberCard title="Packages & Shipping Results">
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
                    <th className="text-left p-3 text-gray-400 font-medium">Shipment #</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Items</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Product Type</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Optimal Carrier</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Cost</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Status</th>
                    <th className="text-left p-3 text-gray-400 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.flatMap((result) => {
                    const baseId = getBaseOrderId(result.orderId)
                    const numbers = shipmentNumbers[baseId]
                    
                    // If there's no optimal configuration, show error row
                    if (!result.optimalConfiguration || result.errors.length > 0) {
                      return (
                        <tr 
                          key={result.orderId} 
                          className="border-b border-gray-700/50 hover:bg-gray-800/20 cursor-pointer"
                          onClick={() => toggleRowExpansion(result.orderId)}
                        >
                          <td className="p-3 text-gray-300 font-mono text-xs">{baseId}</td>
                          <td className="p-3 text-gray-300 font-mono text-xs">{result.originalOrders[0]?.['Shipping Country'] || 'N/A'}</td>
                          <td className="p-3">
                            <SmartTooltip 
                              text={getAllPOrderNumbers(result)}
                              maxWidth="150px"
                              className="text-gray-300 text-xs"
                            />
                          </td>
                          <td className="p-3">
                            {numbers ? (
                              <SmartTooltip 
                                text={numbers.join('\n')}
                                maxWidth="150px"
                                className="text-gray-300 text-xs font-mono"
                              />
                            ) : (
                              <span className="text-gray-500 text-xs">Generating...</span>
                            )}
                          </td>
                          <td className="p-3 text-gray-300">{result.originalOrders.length}</td>
                          <td className="p-3">
                            <SmartTooltip 
                              text={getProductTypeSummary(result.originalOrders)}
                              maxWidth="120px"
                              className="text-gray-300 text-xs"
                            />
                          </td>
                          <td className="p-3 text-red-400 font-medium">Error</td>
                          <td className="p-3 text-red-400 font-mono">$0.00</td>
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
                      )
                    }
                    
                    // Show one row per package in the optimal configuration
                    return result.optimalConfiguration.packages.map((pkg, packageIndex) => {
                      const isFirstPackage = packageIndex === 0
                      const packageCarrier = result.optimalConfiguration!.carrierBreakdown.find(cb => cb.packageId === pkg.id)
                      const packageCost = result.optimalConfiguration!.individualPackageCosts[packageIndex] || 0
                      
                      // Get package-specific product summary
                      const packageProductSummary = getPackageProductSummary(pkg)
                      
                      return (
                        <tr 
                          key={`${result.orderId}-pkg-${packageIndex}`}
                          className={`border-b border-gray-700/50 hover:bg-gray-800/20 cursor-pointer ${
                            isFirstPackage ? '' : 'bg-gray-900/30'
                          }`}
                          onClick={() => toggleRowExpansion(result.orderId)}
                        >
                          {/* Order # - only show for first package */}
                          <td className="p-3 text-gray-300 font-mono text-xs">
                            {isFirstPackage ? baseId : ''}
                          </td>
                          
                          {/* Country - only show for first package */}
                          <td className="p-3 text-gray-300 font-mono text-xs">
                            {isFirstPackage ? (result.originalOrders[0]?.['Shipping Country'] || 'N/A') : ''}
                          </td>
                          
                          {/* P.Order# - only show for first package */}
                          <td className="p-3">
                            {isFirstPackage ? (
                              <SmartTooltip 
                                text={getAllPOrderNumbers(result)}
                                maxWidth="150px"
                                className="text-gray-300 text-xs"
                              />
                            ) : null}
                          </td>
                          
                          {/* Shipment # - show package-specific shipment number */}
                          <td className="p-3">
                            {numbers && numbers[packageIndex] ? (
                              <span className="text-gray-300 text-xs font-mono">
                                {numbers[packageIndex]}
                              </span>
                            ) : (
                              <span className="text-gray-500 text-xs">Generating...</span>
                            )}
                          </td>
                          
                          {/* Items - show package-specific item count */}
                          <td className="p-3 text-gray-300">
                            {pkg.items.length}
                          </td>
                          
                          {/* Product Type - show package-specific products */}
                          <td className="p-3">
                            <SmartTooltip 
                              text={packageProductSummary}
                              maxWidth="120px"
                              className="text-gray-300 text-xs"
                            />
                          </td>
                          
                          {/* Optimal Carrier - show package-specific carrier */}
                          <td className="p-3 text-cyan-400 font-medium">
                            {packageCarrier ? `${packageCarrier.carrier} (${packageCarrier.method})` : getOptimalCarrier(result)}
                          </td>
                          
                          {/* Cost - show package-specific cost */}
                          <td className="p-3 text-white font-mono">
                            {formatCurrency(packageCost)}
                          </td>
                          
                          {/* Status - only show for first package */}
                          <td className="p-3">
                            {isFirstPackage ? getStatusBadge(result) : null}
                          </td>
                          
                          {/* Actions - only show for first package */}
                          <td className="p-3">
                            {isFirstPackage ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setActiveDropdown(result.orderId)
                                }}
                                className="px-3 py-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white text-xs rounded-lg transition-colors font-medium"
                              >
                                Analyze
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      )
                    })
                  })}
                  {filteredResults.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-gray-400">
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
      </CyberCard>

      {/* Revolutionary Action Dropdown - Rendered as Portal */}
      {activeDropdown && typeof window !== 'undefined' && createPortal(
        <RevolutionaryActionDropdown
          result={results.find(r => r.orderId === activeDropdown)!}
          onClose={() => setActiveDropdown(null)}
        />,
        document.body
      )}
    </div>
  )
}