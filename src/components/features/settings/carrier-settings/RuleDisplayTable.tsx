'use client'

import React, { useState, useMemo } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CarrierRule } from '@/stores/carrier-settings-store'
import { 
  PencilIcon, 
  TrashIcon, 
  EyeIcon, 
  EyeSlashIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronUpIcon,
  ChevronDownIcon
} from '@heroicons/react/24/outline'

interface RuleDisplayTableProps {
  rules: CarrierRule[]
  title: string
  onEditRule?: (rule: CarrierRule) => void
  onToggleRule?: (id: string) => void
  onDeleteRule?: (id: string) => void
  showInactive?: boolean
}

type SortField = 'name' | 'type' | 'priority' | 'createdAt' | 'updatedAt'
type SortDirection = 'asc' | 'desc'

export const RuleDisplayTable: React.FC<RuleDisplayTableProps> = ({
  rules,
  title,
  onEditRule,
  onToggleRule,
  onDeleteRule,
  showInactive = false
}) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [sortField, setSortField] = useState<SortField>('priority')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  // Filter and search rules
  const filteredRules = useMemo(() => {
    return rules.filter(rule => {
      // Filter by active status
      if (!showInactive && !rule.active) return false
      
      // Filter by search term
      if (searchTerm && !rule.name.toLowerCase().includes(searchTerm.toLowerCase()) && 
          !rule.description?.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false
      }
      
      // Filter by type
      if (filterType !== 'all' && rule.type !== filterType) {
        return false
      }
      
      return true
    })
  }, [rules, searchTerm, filterType, showInactive])

  // Sort rules
  const sortedRules = useMemo(() => {
    return [...filteredRules].sort((a, b) => {
      let aValue: any = a[sortField]
      let bValue: any = b[sortField]
      
      // Handle date sorting
      if (sortField === 'createdAt' || sortField === 'updatedAt') {
        aValue = new Date(aValue).getTime()
        bValue = new Date(bValue).getTime()
      }
      
      if (sortDirection === 'asc') {
        return aValue > bValue ? 1 : -1
      } else {
        return aValue < bValue ? 1 : -1
      }
    })
  }, [filteredRules, sortField, sortDirection])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date))
  }

  const getRuleTypeDisplay = (type: string) => {
    const typeMap: Record<string, { label: string; color: string }> = {
      'state_restriction': { label: 'State Restriction', color: 'text-red-400' },
      'country_exception': { label: 'Country Exception', color: 'text-orange-400' },
      'surcharge_modifier': { label: 'Surcharge', color: 'text-blue-400' },
      'carrier_priority': { label: 'Priority', color: 'text-green-400' }
    }
    return typeMap[type] || { label: type, color: 'text-gray-400' }
  }

  const getConditionsSummary = (rule: CarrierRule) => {
    const conditions = []
    
    if (rule.conditions.carriers?.length) {
      conditions.push(`Carriers: ${rule.conditions.carriers.join(', ')}`)
    }
    
    if (rule.conditions.states?.length) {
      conditions.push(`States: ${rule.conditions.states.join(', ')}`)
    }
    
    if (rule.conditions.countries?.length) {
      conditions.push(`Countries: ${rule.conditions.countries.join(', ')}`)
    }
    

    
    return conditions.join(' | ') || 'No conditions'
  }

  const getActionDisplay = (rule: CarrierRule) => {
    switch (rule.action.type) {
      case 'block':
        return `Block${rule.action.reason ? `: ${rule.action.reason}` : ''}`
      case 'surcharge':
        return `Add ${rule.action.value}% surcharge`
      case 'redirect':
        return `Redirect to ${rule.action.alternativeCarrier}`
      case 'prioritize':
        return 'Prioritize carrier'
      default:
        return rule.action.type
    }
  }

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center space-x-1 text-left hover:text-cyber-blue transition-colors"
    >
      <span>{children}</span>
      {sortField === field && (
        sortDirection === 'asc' ? 
        <ChevronUpIcon className="w-4 h-4" /> : 
        <ChevronDownIcon className="w-4 h-4" />
      )}
    </button>
  )

  return (
    <CyberCard title={title} glow>
      {/* Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
        <div className="flex items-center space-x-4">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search rules..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            />
          </div>
          
          <div className="relative">
            <FunnelIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="pl-10 pr-8 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 appearance-none"
            >
              <option value="all">All Types</option>
              <option value="state_restriction">State Restrictions</option>
              <option value="country_exception">Country Exceptions</option>
              <option value="surcharge_modifier">Surcharges</option>
              <option value="carrier_priority">Priority Rules</option>
            </select>
          </div>
        </div>
        
        <div className="text-sm text-gray-400">
          Showing {sortedRules.length} of {rules.length} rules
        </div>
      </div>

      {/* Rules Table */}
      {sortedRules.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <FunnelIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>No rules found matching your criteria</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-3 px-2">
                  <SortButton field="name">Name</SortButton>
                </th>
                <th className="text-left py-3 px-2">
                  <SortButton field="type">Type</SortButton>
                </th>
                <th className="text-left py-3 px-2">
                  <SortButton field="priority">Priority</SortButton>
                </th>
                <th className="text-left py-3 px-2">Conditions</th>
                <th className="text-left py-3 px-2">Action</th>
                <th className="text-left py-3 px-2">Status</th>
                <th className="text-left py-3 px-2">
                  <SortButton field="updatedAt">Updated</SortButton>
                </th>
                <th className="text-right py-3 px-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedRules.map((rule) => {
                const ruleType = getRuleTypeDisplay(rule.type)
                return (
                  <tr 
                    key={rule.id} 
                    className={`border-b border-gray-700/50 hover:bg-gray-700/20 transition-colors ${
                      !rule.active ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-4 px-2">
                      <div>
                        <div className="font-medium text-white">{rule.name}</div>
                        <div className="text-sm text-gray-400">{rule.description}</div>
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <span className={`text-sm font-medium ${ruleType.color}`}>
                        {ruleType.label}
                      </span>
                    </td>
                    <td className="py-4 px-2">
                      <span className="text-white font-mono">{rule.priority}</span>
                    </td>
                    <td className="py-4 px-2">
                      <div className="text-sm text-gray-300 max-w-xs truncate" title={getConditionsSummary(rule)}>
                        {getConditionsSummary(rule)}
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <div className="text-sm text-gray-300">
                        {getActionDisplay(rule)}
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        rule.active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {rule.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 px-2">
                      <div className="text-sm text-gray-400">
                        {formatDate(rule.updatedAt)}
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <div className="flex items-center justify-end space-x-2">
                        {onEditRule && (
                          <button
                            onClick={() => onEditRule(rule)}
                            className="p-1 text-cyber-blue hover:text-cyan-300 transition-colors"
                            title="Edit rule"
                          >
                            <PencilIcon className="w-4 h-4" />
                          </button>
                        )}
                        
                        {onToggleRule && (
                          <button
                            onClick={() => onToggleRule(rule.id)}
                            className={`p-1 transition-colors ${
                              rule.active
                                ? 'text-yellow-400 hover:text-yellow-300'
                                : 'text-green-400 hover:text-green-300'
                            }`}
                            title={rule.active ? 'Deactivate rule' : 'Activate rule'}
                          >
                            {rule.active ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                          </button>
                        )}
                        
                        {onDeleteRule && (
                          <button
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to delete "${rule.name}"?`)) {
                                onDeleteRule(rule.id)
                              }
                            }}
                            className="p-1 text-red-400 hover:text-red-300 transition-colors"
                            title="Delete rule"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </CyberCard>
  )
} 