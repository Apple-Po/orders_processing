'use client'

import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import TableControls from '@/components/ui/TableControls'
import { OrderRow } from '@/types'

export interface ValidationIssue {
  orderId: string
  pOrderNumber?: string
  type: 'error' | 'warning' | 'info'
  category: 'contact' | 'address' | 'product' | 'shipping' | 'general'
  field: string
  message: string
  suggestion?: string
  canAutoFix?: boolean
}

export interface ValidationResult {
  orderId: string
  pOrderNumber?: string
  issues: ValidationIssue[]
  hasErrors: boolean
  hasWarnings: boolean
  canProceed: boolean
}

export interface ValidationSummary {
  totalOrders: number
  ordersWithIssues: number
  totalIssues: number
  errorCount: number
  warningCount: number
  canProceedToOptimization: boolean
  results: ValidationResult[]
}

interface ValidationResultsPanelProps {
  validationSummary: ValidationSummary
  orders: OrderRow[]
  onOrdersUpdated: (orders: OrderRow[]) => void
  onAutoFix: () => void
  onProceedToOptimization: () => void
  isAutoFixing: boolean
}

const ISSUE_TYPE_COLORS = {
  error: 'border-red-500/30 bg-red-500/10',
  warning: 'border-yellow-500/30 bg-yellow-500/10',
  info: 'border-blue-500/30 bg-blue-500/10'
}

const CATEGORY_ICONS = {
  contact: '📞',
  address: '📍',
  product: '📦', 
  shipping: '🚚',
  general: '⚠️'
}

export default function ValidationResultsPanel({
  validationSummary,
  orders,
  onOrdersUpdated,
  onAutoFix,
  onProceedToOptimization,
  isAutoFixing
}: ValidationResultsPanelProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'error' | 'warning'>('all')
  const [filterCategory, setFilterCategory] = useState<'all' | 'contact' | 'address' | 'product' | 'shipping'>('all')
  const [tableHeight, setTableHeight] = useState(384) // Default height
  const [isResizing, setIsResizing] = useState(false)

  // Flatten all issues into a single array for display
  const filteredIssues = useMemo(() => {
    const allIssues = validationSummary.results.flatMap(result => result.issues)
    
    return allIssues
      .filter(issue => {
        const matchesSearch = searchTerm === '' || 
          issue.orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (issue.pOrderNumber && issue.pOrderNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
          issue.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
          issue.field.toLowerCase().includes(searchTerm.toLowerCase())
        
        const matchesType = filterType === 'all' || issue.type === filterType
        const matchesCategory = filterCategory === 'all' || issue.category === filterCategory
        
        return matchesSearch && matchesType && matchesCategory
      })
      .sort((a, b) => {
        // Sort by type (errors first), then by order ID
        if (a.type !== b.type) {
          if (a.type === 'error') return -1
          if (b.type === 'error') return 1
          if (a.type === 'warning') return -1
          if (b.type === 'warning') return 1
        }
        return a.orderId.localeCompare(b.orderId)
      })
  }, [validationSummary.results, searchTerm, filterType, filterCategory])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
    
    const startY = e.clientY
    const startHeight = tableHeight
    
    const handleMouseMove = (e: MouseEvent) => {
      const deltaY = e.clientY - startY
      const newHeight = Math.max(200, Math.min(800, startHeight + deltaY))
      setTableHeight(newHeight)
    }
    
    const handleMouseUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
    
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [tableHeight])

  // Add/remove global cursor style during resize
  useEffect(() => {
    if (isResizing) {
      document.body.style.cursor = 'row-resize'
    } else {
      document.body.style.cursor = ''
    }
    
    return () => {
      document.body.style.cursor = ''
    }
  }, [isResizing])

  if (!validationSummary) {
    return (
      <CyberCard title="Data Validation Results" className="text-center py-8">
        <div className="text-gray-400">
          <div className="text-2xl mb-2">🔍</div>
          <p>No validation data available</p>
        </div>
      </CyberCard>
    )
  }

  const autoFixableIssues = validationSummary.results
    .flatMap(result => result.issues)
    .filter(issue => issue.canAutoFix).length

  return (
    <CyberCard title="Data Validation Results" className={isResizing ? 'cursor-row-resize' : ''}>
      <div className="space-y-6">
        {/* Action Buttons */}
        <div className="flex gap-4">
          {autoFixableIssues > 0 && (
            <CyberButton
              onClick={onAutoFix}
              disabled={isAutoFixing}
              variant="outline"
            >
              {isAutoFixing ? 'Auto-Fixing...' : `Auto-Fix ${autoFixableIssues} Issues`}
            </CyberButton>
          )}
          <CyberButton
            onClick={onProceedToOptimization}
            disabled={!validationSummary.canProceedToOptimization}
          >
            {validationSummary.canProceedToOptimization ? 'Proceed to Optimization' : 'Fix Errors First'}
          </CyberButton>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
            <div className="text-2xl font-bold text-cyber-blue">
              {validationSummary.totalOrders}
            </div>
            <div className="text-sm text-gray-400">Total Orders</div>
          </div>
          <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
            <div className="text-2xl font-bold text-purple-400">
              {validationSummary.ordersWithIssues}
            </div>
            <div className="text-sm text-gray-400">Orders with Issues</div>
          </div>
          <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
            <div className="text-2xl font-bold text-red-400">
              {validationSummary.errorCount}
            </div>
            <div className="text-sm text-gray-400">Errors</div>
          </div>
          <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
            <div className="text-2xl font-bold text-yellow-400">
              {validationSummary.warningCount}
            </div>
            <div className="text-sm text-gray-400">Warnings</div>
          </div>
          <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
            <div className="text-2xl font-bold text-green-400">
              {autoFixableIssues}
            </div>
            <div className="text-sm text-gray-400">Auto-fixable</div>
          </div>
        </div>

        {/* Error Alert */}
        {validationSummary.errorCount > 0 && (
          <div className="bg-red-900/20 border border-red-500/30 rounded-[12px] p-4">
            <div className="flex items-center gap-2 text-red-400 mb-2">
              <span className="text-lg">⚠️</span>
              <span className="font-semibold">Action Required</span>
            </div>
            <p className="text-sm text-gray-300">
              {validationSummary.errorCount} error{validationSummary.errorCount !== 1 ? 's' : ''} must be fixed before proceeding to optimization.
              Please review and correct the issues below.
            </p>
          </div>
        )}

        {/* Search and Filter Controls */}
        <TableControls
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="Search orders, P.Order#, or issues..."
          filterValue={filterType}
          onFilterChange={(value) => setFilterType(value as 'all' | 'error' | 'warning')}
          filterOptions={[
            { value: 'all', label: 'All Types' },
            { value: 'error', label: 'Errors Only' },
            { value: 'warning', label: 'Warnings Only' }
          ]}
          resultCount={filteredIssues.length}
          totalCount={validationSummary.totalIssues}
          additionalFilters={
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as any)}
              className="bg-gray-800/50 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-cyber-blue focus:outline-none"
            >
              <option value="all">All Categories</option>
              <option value="contact">Contact</option>
              <option value="address">Address</option>
              <option value="product">Product</option>
              <option value="shipping">Shipping</option>
            </select>
          }
        />

        {/* Issues List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-lg font-semibold text-white">
              All Validation Issues ({filteredIssues.length})
            </h4>
            <div className="flex items-center gap-4 text-sm text-gray-400">
              <span>❌ {validationSummary.errorCount} Errors</span>
              <span>⚠️ {validationSummary.warningCount} Warnings</span>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <div className="relative">
              {filteredIssues.length === 0 ? (
                <div className="text-center text-gray-400 py-8">
                  <div className="text-2xl mb-2">✅</div>
                  <p>No validation issues found with current filters</p>
                </div>
              ) : (
                <div 
                  className="space-y-2 overflow-y-auto border border-gray-600 rounded-[12px] bg-gray-900/20 p-4"
                  style={{ height: `${tableHeight}px` }}
                >
                  {filteredIssues.map((issue, index) => (
                    <div key={index} className={`border rounded-lg p-3 ${ISSUE_TYPE_COLORS[issue.type]}`}>
                      <div className="flex items-start gap-3">
                        <span className="text-base flex-shrink-0 mt-0.5">{CATEGORY_ICONS[issue.category]}</span>
                        <div className="flex-1 min-w-0">
                          {/* Compact Header */}
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="font-semibold text-white text-sm">
                              {issue.orderId}
                            </span>
                            {issue.pOrderNumber && (
                              <span className="text-xs text-gray-400">
                                {issue.pOrderNumber}
                              </span>
                            )}
                            <span className={`px-1.5 py-0.5 rounded text-xs uppercase font-bold ${
                              issue.type === 'error' ? 'bg-red-500 text-white' :
                              issue.type === 'warning' ? 'bg-yellow-500 text-black' :
                              'bg-blue-500 text-white'
                            }`}>
                              {issue.type}
                            </span>
                            {issue.canAutoFix && (
                              <span className="bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded text-xs">
                                Auto-fix
                              </span>
                            )}
                          </div>
                          
                          {/* Compact Issue Details */}
                          <div className="space-y-1">
                            <div className="text-sm">
                              <span className="font-medium text-gray-300">{issue.field}:</span>
                              <span className="text-gray-300 ml-1">{issue.message}</span>
                            </div>
                            {issue.suggestion && (
                              <div className="text-xs text-gray-400 italic">
                                💡 {issue.suggestion}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Resize Handle - Same as P.Order# table */}
              <div 
                className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyber-blue/20 hover:bg-cyber-blue/40 rounded-tl-lg border-l-2 border-t-2 border-cyber-blue/50 transition-colors ${
                  isResizing ? 'bg-cyber-blue/60' : ''
                }`}
                onMouseDown={handleMouseDown}
                title="Drag to resize panel height"
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-2 border-r-2 border-b-2 border-cyber-blue/70 transform rotate-45"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CyberCard>
  )
}