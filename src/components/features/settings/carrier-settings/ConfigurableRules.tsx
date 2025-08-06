'use client'

import React, { useState, useEffect } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { PencilIcon, CheckIcon, XMarkIcon } from '@heroicons/react/24/outline'

interface ConfigurableRule {
  id: string
  name: string
  description: string
  active: boolean
  type: string
  category: 'configurable'
  icon?: string
  value: number
  unit: string
  min: number
  max: number
  step: number
  conditions: any
  action: any
  updatedAt: string
  formats?: {
    [carrierName: string]: {
      format_pattern: string
      separator: string
      total_digits: number
    }
  }
}

interface ConfigurableRulesProps {
  onRuleUpdate?: () => void
}

export const ConfigurableRules: React.FC<ConfigurableRulesProps> = ({ onRuleUpdate }) => {
  const [rules, setRules] = useState<ConfigurableRule[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [tempValue, setTempValue] = useState<number>(0)
  const [editingHSFormats, setEditingHSFormats] = useState<{[carrierName: string]: {format_pattern: string, separator: string, total_digits: number}} | null>(null)

  // Load configurable rules on mount
  useEffect(() => {
    loadRules()
  }, [])

  const loadRules = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/configurable-rules')
      if (response.ok) {
        const data = await response.json()
        setRules(data)
      } else {
        setError('Failed to load configurable rules')
      }
    } catch (error) {
      console.error('Error loading configurable rules:', error)
      setError('Failed to load configurable rules')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (rule: ConfigurableRule) => {
    setEditingId(rule.id)
    setTempValue(rule.value)
    
    // Special handling for HS code formats
    if (rule.type === 'hs_code_formats' && rule.formats) {
      setEditingHSFormats({ ...rule.formats })
    }
  }

  const handleSave = async (ruleId: string) => {
    const rule = rules.find(r => r.id === ruleId)
    if (!rule) return

    try {
      let updatedRule: ConfigurableRule

      if (rule.type === 'hs_code_formats' && editingHSFormats) {
        // Special handling for HS code formats
        updatedRule = { 
          ...rule, 
          value: tempValue,
          formats: editingHSFormats,
          updatedAt: new Date().toISOString()
        }
      } else {
        // Standard validation for other rules
        if (tempValue < rule.min || tempValue > rule.max) {
          setError(`Value must be between ${rule.min} and ${rule.max}`)
          return
        }
        updatedRule = { ...rule, value: tempValue, updatedAt: new Date().toISOString() }
      }
      
      const response = await fetch('/api/configurable-rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRule)
      })

      if (response.ok) {
        // Update local state
        setRules(prev => prev.map(r => 
          r.id === ruleId ? updatedRule : r
        ))
        setEditingId(null)
        setEditingHSFormats(null)
        setError(null)
        
        // Notify parent component of update
        onRuleUpdate?.()
      } else {
        const result = await response.json()
        setError(result.error || 'Failed to save rule')
      }
    } catch (error) {
      console.error('Error saving rule:', error)
      setError('Failed to save rule')
    }
  }

  const handleCancel = () => {
    setEditingId(null)
    setTempValue(0)
    setEditingHSFormats(null)
    setError(null)
  }

  const formatLastUpdated = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  if (loading) {
    return (
      <CyberCard title="Configurable Rules">
        <div className="flex items-center justify-center p-8">
          <div className="animate-spin h-6 w-6 border-2 border-cyan-500 border-t-transparent rounded-full"></div>
          <span className="ml-2 text-cyan-300">Loading rules...</span>
        </div>
      </CyberCard>
    )
  }

  return (
    <CyberCard title="System Configuration Rules">
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-500/30 rounded-md">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        {rules.map((rule) => (
          <div key={rule.id} className="bg-gray-800/50 border border-gray-600 rounded-lg p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3 flex-1">
                {rule.icon && (
                  <div className="text-2xl mt-1">{rule.icon}</div>
                )}
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <h4 className="text-lg font-semibold text-white">{rule.name}</h4>
                    <span className="px-2 py-1 bg-green-600 text-white text-xs rounded font-medium">
                      ACTIVE
                    </span>
                  </div>
                  <p className="text-gray-300 text-sm mb-3">{rule.description}</p>
                  
                  {rule.type === 'hs_code_formats' ? (
                    // Special UI for HS Code Format rule
                    <div className="space-y-3">
                      {editingId === rule.id && editingHSFormats ? (
                        // HS Format Editing UI
                        <div className="space-y-4">
                          {Object.entries(editingHSFormats).map(([carrierName, format]) => (
                            <div key={carrierName} className="p-3 bg-gray-900/30 border border-gray-600 rounded-lg">
                              <h5 className="text-cyan-200 font-medium mb-2">{carrierName === 'default' ? 'Default Format' : carrierName}</h5>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-xs text-gray-400 mb-1">Format Pattern</label>
                                  <input
                                    type="text"
                                    value={format.format_pattern}
                                    onChange={(e) => setEditingHSFormats(prev => prev ? {
                                      ...prev,
                                      [carrierName]: { ...format, format_pattern: e.target.value }
                                    } : null)}
                                    className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-cyan-100 text-sm focus:outline-none focus:border-cyan-500"
                                    placeholder="XXXX.XX.XX"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs text-gray-400 mb-1">Separator</label>
                                  <input
                                    type="text"
                                    value={format.separator}
                                    onChange={(e) => setEditingHSFormats(prev => prev ? {
                                      ...prev,
                                      [carrierName]: { ...format, separator: e.target.value }
                                    } : null)}
                                    className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-cyan-100 text-sm focus:outline-none focus:border-cyan-500"
                                    placeholder="."
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs text-gray-400 mb-1">Total Digits</label>
                                  <input
                                    type="number"
                                    min="6"
                                    max="12"
                                    value={format.total_digits}
                                    onChange={(e) => setEditingHSFormats(prev => prev ? {
                                      ...prev,
                                      [carrierName]: { ...format, total_digits: parseInt(e.target.value) || 8 }
                                    } : null)}
                                    className="w-full px-2 py-1 bg-gray-800 border border-gray-600 rounded text-cyan-100 text-sm focus:outline-none focus:border-cyan-500"
                                  />
                                </div>
                              </div>
                              <div className="mt-2 p-2 bg-gray-800 rounded border border-gray-700">
                                <span className="text-xs text-gray-400">Preview: </span>
                                <span className="text-cyan-400 font-mono text-sm">
                                  {format.format_pattern?.replace(/X/g, '6').substring(0, 12) || '6404.19.90'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        // HS Format Display UI
                        <div className="space-y-2">
                          <span className="text-gray-400 text-sm">Configured formats:</span>
                          <div className="flex flex-wrap gap-2">
                            {rule.formats && Object.entries(rule.formats).map(([carrierName, format]) => (
                              <div key={carrierName} className="px-2 py-1 bg-gray-700 rounded text-xs">
                                <span className="text-cyan-300">{carrierName === 'default' ? 'Default' : carrierName}:</span>
                                <span className="text-cyan-100 ml-1 font-mono">
                                  {format.format_pattern?.replace(/X/g, '6').substring(0, 12) || 'N/A'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    // Standard UI for other rules
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-2">
                        <span className="text-gray-400 text-sm">Value:</span>
                        {editingId === rule.id ? (
                        <div className="flex items-center space-x-2">
                          {rule.unit === '' && rule.max === 1 ? (
                            // Toggle switch for boolean rules like DHL bracket pricing
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={tempValue === 1}
                                onChange={(e) => setTempValue(e.target.checked ? 1 : 0)}
                                className="sr-only peer"
                              />
                              <div className="w-11 h-6 bg-gray-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-cyan-300/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                              <span className="ml-2 text-cyan-400 text-sm">{tempValue === 1 ? 'Enabled' : 'Disabled'}</span>
                            </label>
                          ) : (
                            // Numeric input for percentage/value rules
                            <>
                              <input
                                type="number"
                                min={rule.min}
                                max={rule.max}
                                step={rule.step}
                                value={tempValue}
                                onChange={(e) => setTempValue(Number(e.target.value))}
                                className="w-20 px-2 py-1 bg-gray-900/50 border border-cyan-500/30 rounded text-cyan-100 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500/50"
                                autoFocus
                              />
                              <span className="text-cyan-400 text-sm">{rule.unit}</span>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          {rule.unit === '' && rule.max === 1 ? (
                            // Display for boolean rules
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              rule.value === 1 ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'
                            }`}>
                              {rule.value === 1 ? 'Enabled' : 'Disabled'}
                            </span>
                          ) : (
                            // Display for numeric rules
                            <>
                              <span className="text-cyan-400 font-mono text-lg">{rule.value}</span>
                              <span className="text-cyan-400 text-sm">{rule.unit}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    
                  </div>
                  )}
                  
                  {/* Last updated info */}
                  
                  <div className="text-gray-500 text-xs mt-2">
                    Last updated: {formatLastUpdated(rule.updatedAt)}
                  </div>
                </div>
              </div>
              
              {/* Edit Actions */}
              <div className="flex items-center space-x-2 ml-4">
                {editingId === rule.id ? (
                  <>
                    <CyberButton
                      onClick={() => handleSave(rule.id)}
                      className="text-green-400 border-green-500/30 hover:border-green-500/50 px-2 py-1 text-xs"
                      variant="outline"
                    >
                      <CheckIcon className="w-4 h-4" />
                    </CyberButton>
                    <CyberButton
                      onClick={handleCancel}
                      className="text-red-400 border-red-500/30 hover:border-red-500/50 px-2 py-1 text-xs"
                      variant="outline"
                    >
                      <XMarkIcon className="w-4 h-4" />
                    </CyberButton>
                  </>
                ) : (
                  <CyberButton
                    onClick={() => handleEdit(rule)}
                    className="text-cyan-400 border-cyan-500/30 hover:border-cyan-500/50 px-2 py-1 text-xs"
                    variant="outline"
                  >
                    <PencilIcon className="w-4 h-4" />
                  </CyberButton>
                )}
              </div>
            </div>
          </div>
        ))}

        {rules.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            <p>No configurable rules found.</p>
          </div>
        )}
      </div>
    </CyberCard>
  )
} 