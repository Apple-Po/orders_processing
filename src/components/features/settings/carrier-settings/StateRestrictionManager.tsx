'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { useCarrierSettingsStore, CarrierRule } from '@/stores/carrier-settings-store'
import { 
  PlusIcon,
  MapIcon,
  ListBulletIcon,
  ExclamationTriangleIcon,
  CheckIcon
} from '@heroicons/react/24/outline'

interface CarrierInfo {
  name: string
  shippingMethods: string[]
  countries: string[]
  hasStateSpecific: boolean
}

const US_STATES = [
  { code: 'AK', name: 'Alaska', special: true },
  { code: 'HI', name: 'Hawaii', special: true },
  { code: 'PR', name: 'Puerto Rico', special: true },
  { code: 'VI', name: 'Virgin Islands', special: true },
  { code: 'AA', name: 'Armed Forces Americas', special: true },
  { code: 'AE', name: 'Armed Forces Europe', special: true },
  { code: 'AP', name: 'Armed Forces Pacific', special: true },
  { code: 'AL', name: 'Alabama', special: false },
  { code: 'AR', name: 'Arkansas', special: false },
  { code: 'AZ', name: 'Arizona', special: false },
  { code: 'CA', name: 'California', special: false },
  { code: 'CO', name: 'Colorado', special: false },
  { code: 'CT', name: 'Connecticut', special: false },
  { code: 'DE', name: 'Delaware', special: false },
  { code: 'FL', name: 'Florida', special: false },
  { code: 'GA', name: 'Georgia', special: false },
  { code: 'IA', name: 'Iowa', special: false },
  { code: 'ID', name: 'Idaho', special: false },
  { code: 'IL', name: 'Illinois', special: false },
  { code: 'IN', name: 'Indiana', special: false },
  { code: 'KS', name: 'Kansas', special: false },
  { code: 'KY', name: 'Kentucky', special: false },
  { code: 'LA', name: 'Louisiana', special: false },
  { code: 'MA', name: 'Massachusetts', special: false },
  { code: 'MD', name: 'Maryland', special: false },
  { code: 'ME', name: 'Maine', special: false },
  { code: 'MI', name: 'Michigan', special: false },
  { code: 'MN', name: 'Minnesota', special: false },
  { code: 'MO', name: 'Missouri', special: false },
  { code: 'MS', name: 'Mississippi', special: false },
  { code: 'MT', name: 'Montana', special: false },
  { code: 'NC', name: 'North Carolina', special: false },
  { code: 'ND', name: 'North Dakota', special: false },
  { code: 'NE', name: 'Nebraska', special: false },
  { code: 'NH', name: 'New Hampshire', special: false },
  { code: 'NJ', name: 'New Jersey', special: false },
  { code: 'NM', name: 'New Mexico', special: false },
  { code: 'NV', name: 'Nevada', special: false },
  { code: 'NY', name: 'New York', special: false },
  { code: 'OH', name: 'Ohio', special: false },
  { code: 'OK', name: 'Oklahoma', special: false },
  { code: 'OR', name: 'Oregon', special: false },
  { code: 'PA', name: 'Pennsylvania', special: false },
  { code: 'RI', name: 'Rhode Island', special: false },
  { code: 'SC', name: 'South Carolina', special: false },
  { code: 'SD', name: 'South Dakota', special: false },
  { code: 'TN', name: 'Tennessee', special: false },
  { code: 'TX', name: 'Texas', special: false },
  { code: 'UT', name: 'Utah', special: false },
  { code: 'VA', name: 'Virginia', special: false },
  { code: 'VT', name: 'Vermont', special: false },
  { code: 'WA', name: 'Washington', special: false },
  { code: 'WI', name: 'Wisconsin', special: false },
  { code: 'WV', name: 'West Virginia', special: false },
  { code: 'WY', name: 'Wyoming', special: false }
]

export const StateRestrictionManager: React.FC = () => {
  const { rules, addRule } = useCarrierSettingsStore()
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map')
  const [quickRuleBuilder, setQuickRuleBuilder] = useState({
    isOpen: false,
    selectedCarriers: [] as string[],
    selectedMethods: [] as string[],
    selectedStates: [] as string[],
    reason: ''
  })
  const [carriersData, setCarriersData] = useState<CarrierInfo[]>([])
  const [loadingCarriers, setLoadingCarriers] = useState(true)

  // Load carriers data from API
  useEffect(() => {
    const loadCarriers = async () => {
      try {
        setLoadingCarriers(true)
        const response = await fetch('/api/data/carriers')
        const data = await response.json()
        
        if (data.success) {
          setCarriersData(data.carriers)
        } else {
          console.error('Failed to load carriers:', data.error)
          setCarriersData([])
        }
      } catch (error) {
        console.error('Error loading carriers:', error)
        setCarriersData([])
      } finally {
        setLoadingCarriers(false)
      }
    }
    
    loadCarriers()
  }, [])

  // Get state restrictions from existing rules
  const stateRestrictions = useMemo(() => {
    const restrictions = new Map<string, Array<{
      carrier: string
      method?: string
      reason: string
      ruleId: string
      ruleName: string
    }>>()

    rules
      .filter(rule => rule.active && rule.type === 'state_restriction' && rule.conditions.states)
      .forEach(rule => {
        rule.conditions.states?.forEach(state => {
          if (!restrictions.has(state)) {
            restrictions.set(state, [])
          }
          
          const carriers = rule.conditions.carriers || ['All']
          const methods = rule.conditions.shippingMethods || ['All']
          
          carriers.forEach(carrier => {
            methods.forEach(method => {
              restrictions.get(state)?.push({
                carrier,
                method: method === 'All' ? undefined : method,
                reason: rule.action.reason || 'Restricted',
                ruleId: rule.id,
                ruleName: rule.name
              })
            })
          })
        })
      })

    return restrictions
  }, [rules])

  // Quick rule creation
  const handleQuickRuleCreate = async () => {
    const { selectedCarriers, selectedMethods, selectedStates, reason } = quickRuleBuilder

    if (selectedCarriers.length === 0 || selectedStates.length === 0) return

    const ruleName = `Block ${selectedCarriers.join('/')} for ${selectedStates.join(', ')}`
    
    const newRule: Omit<CarrierRule, 'id' | 'createdAt' | 'updatedAt'> = {
      name: ruleName,
      description: `Auto-generated rule blocking ${selectedCarriers.join(' and ')} shipping to ${selectedStates.join(', ')}`,
      type: 'state_restriction',
      active: true,
      priority: 100,
      conditions: {
        carriers: selectedCarriers,
        shippingMethods: selectedMethods.length > 0 ? selectedMethods : undefined,
        states: selectedStates
      },
      action: {
        type: 'block',
        reason: reason || 'State not supported'
      }
    }

    await addRule(newRule)
    
    // Reset form
    setQuickRuleBuilder({
      isOpen: false,
      selectedCarriers: [],
      selectedMethods: [],
      selectedStates: [],
      reason: ''
    })
  }

  // Toggle selection helpers
  // Get available shipping methods based on selected carriers
  const availableShippingMethods = useMemo(() => {
    const selectedCarriers = quickRuleBuilder.selectedCarriers
    if (selectedCarriers.length === 0) return []
    
    const methodsSet = new Set<string>()
    selectedCarriers.forEach(carrierName => {
      const carrier = carriersData.find(c => c.name === carrierName)
      if (carrier) {
        carrier.shippingMethods.forEach(method => methodsSet.add(method))
      }
    })
    
    return Array.from(methodsSet).sort()
  }, [carriersData, quickRuleBuilder.selectedCarriers])

  const toggleSelection = <T,>(array: T[], value: T): T[] => {
    return array.includes(value) 
      ? array.filter(item => item !== value)
      : [...array, value]
  }

  const getStateStatus = (stateCode: string) => {
    const restrictions = stateRestrictions.get(stateCode)
    if (!restrictions || restrictions.length === 0) return 'available'
    
    const hasBlockingRules = restrictions.some(r => r.carrier !== 'All' || r.method)
    return hasBlockingRules ? 'restricted' : 'limited'
  }

  return (
    <div className="space-y-6">
      <CyberCard title="State Restriction Manager" glow>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 space-y-4 lg:space-y-0">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1 bg-cyber-dark/30 p-1 rounded-lg">
              <button
                onClick={() => setViewMode('map')}
                className={`flex items-center space-x-2 px-3 py-1 rounded transition-colors ${
                  viewMode === 'map' ? 'bg-cyber-blue text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span>Map View</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`flex items-center space-x-2 px-3 py-1 rounded transition-colors ${
                  viewMode === 'list' ? 'bg-cyber-blue text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                <ListBulletIcon className="w-4 h-4" />
                <span>List View</span>
              </button>
            </div>
          </div>
          
          <CyberButton 
            onClick={() => setQuickRuleBuilder({ ...quickRuleBuilder, isOpen: true })}
            className="flex items-center space-x-2"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Quick State Rule</span>
          </CyberButton>
        </div>

        {/* Map View */}
        {viewMode === 'map' && (
          <div className="space-y-4">
            <div className="flex items-center space-x-6 text-sm">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-green-500 rounded"></div>
                <span>Available ({US_STATES.filter(s => getStateStatus(s.code) === 'available').length})</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                <span>Limited ({US_STATES.filter(s => getStateStatus(s.code) === 'limited').length})</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 bg-red-500 rounded"></div>
                <span>Restricted ({US_STATES.filter(s => getStateStatus(s.code) === 'restricted').length})</span>
              </div>
            </div>
            
            <div className="grid grid-cols-3 md:grid-cols-6 lg:grid-cols-8 gap-2">
              {US_STATES.map((state) => {
                const status = getStateStatus(state.code)
                const restrictions = stateRestrictions.get(state.code)
                
                return (
                  <div
                    key={state.code}
                    className={`p-2 rounded border cursor-pointer transition-colors ${
                      status === 'available' ? 'bg-green-900/20 border-green-500/30 hover:border-green-500/50' :
                      status === 'limited' ? 'bg-yellow-900/20 border-yellow-500/30 hover:border-yellow-500/50' :
                      'bg-red-900/20 border-red-500/30 hover:border-red-500/50'
                    }`}
                    title={`${state.name}: ${restrictions?.length || 0} restrictions`}
                  >
                    <div className="text-center">
                      <div className={`font-bold text-xs ${
                        status === 'available' ? 'text-green-400' :
                        status === 'limited' ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {state.code}
                      </div>
                      <div className="text-xs text-gray-400 truncate">
                        {state.name}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* List View */}
        {viewMode === 'list' && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left py-3 px-2">State</th>
                    <th className="text-left py-3 px-2">Status</th>
                    <th className="text-left py-3 px-2">Restrictions</th>
                    <th className="text-left py-3 px-2">Affected Carriers</th>
                  </tr>
                </thead>
                <tbody>
                  {US_STATES.map((state) => {
                    const restrictions = stateRestrictions.get(state.code)
                    const status = getStateStatus(state.code)
                    const affectedCarriers = restrictions 
                      ? Array.from(new Set(restrictions.map(r => r.carrier))).join(', ')
                      : 'None'
                    
                    return (
                      <tr key={state.code} className="border-b border-gray-700/50 hover:bg-gray-700/20">
                        <td className="py-3 px-2">
                          <div>
                            <span className="font-medium text-white">{state.name}</span>
                            <span className="text-gray-400 ml-2">({state.code})</span>
                            {state.special && (
                              <span className="ml-2 px-2 py-0.5 bg-blue-900/50 text-blue-300 text-xs rounded">
                                Special Territory
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            status === 'available' ? 'bg-green-100 text-green-800' :
                            status === 'limited' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {status === 'available' ? 'Available' :
                             status === 'limited' ? 'Limited' : 'Restricted'}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          <span className="text-white">{restrictions?.length || 0}</span>
                        </td>
                        <td className="py-3 px-2">
                          <span className="text-gray-300">{affectedCarriers}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CyberCard>

      {/* Quick Rule Builder Modal */}
      {quickRuleBuilder.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="max-w-2xl w-full mx-4">
            <CyberCard className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-400">
                  Quick State Restriction
                </h3>
                <button
                  onClick={() => setQuickRuleBuilder({ ...quickRuleBuilder, isOpen: false })}
                  className="text-gray-400 hover:text-white"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-6">
                {/* Carriers */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    Select Carriers to Block *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {loadingCarriers ? (
                      <div className="col-span-2 text-center py-4 text-gray-400">
                        Loading carriers...
                      </div>
                    ) : carriersData.length === 0 ? (
                      <div className="col-span-2 text-center py-4 text-red-400">
                        No carriers found
                      </div>
                    ) : (
                      carriersData.map((carrier) => (
                        <label key={carrier.name} className="flex items-center space-x-2 cursor-pointer p-2 rounded border border-gray-600 hover:border-magenta-500/50">
                          <input
                            type="checkbox"
                            checked={quickRuleBuilder.selectedCarriers.includes(carrier.name)}
                            onChange={() => setQuickRuleBuilder(prev => ({
                              ...prev,
                              selectedCarriers: toggleSelection(prev.selectedCarriers, carrier.name)
                            }))}
                            className="h-4 w-4 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                          />
                          <span className="text-white">{carrier.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                {/* Methods */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    Shipping Methods (Optional - All if none selected)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {availableShippingMethods.length === 0 ? (
                      <div className="col-span-2 text-center py-4 text-gray-400">
                        {quickRuleBuilder.selectedCarriers.length ? 'No shipping methods found' : 'Select carriers first'}
                      </div>
                    ) : (
                      availableShippingMethods.map((method) => (
                        <label key={method} className="flex items-center space-x-2 cursor-pointer p-2 rounded border border-gray-600 hover:border-magenta-500/50">
                          <input
                            type="checkbox"
                            checked={quickRuleBuilder.selectedMethods.includes(method)}
                            onChange={() => setQuickRuleBuilder(prev => ({
                              ...prev,
                              selectedMethods: toggleSelection(prev.selectedMethods, method)
                            }))}
                            className="h-4 w-4 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                          />
                          <span className="text-white">{method}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                {/* States */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    Select States to Restrict *
                  </label>
                  <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                    {US_STATES.map((state) => (
                      <label key={state.code} className="flex items-center space-x-1 cursor-pointer p-1 rounded border border-gray-600 hover:border-magenta-500/50">
                        <input
                          type="checkbox"
                          checked={quickRuleBuilder.selectedStates.includes(state.code)}
                          onChange={() => setQuickRuleBuilder(prev => ({
                            ...prev,
                            selectedStates: toggleSelection(prev.selectedStates, state.code)
                          }))}
                          className="h-3 w-3 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                        />
                        <span className="text-xs text-white">{state.code}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Reason */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={quickRuleBuilder.reason}
                    onChange={(e) => setQuickRuleBuilder(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="e.g., Remote area not supported, Special handling required"
                    className="w-full px-3 py-2 bg-gray-900/50 border border-magenta-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-magenta-500/50"
                  />
                </div>

                {/* Preview */}
                {quickRuleBuilder.selectedCarriers.length > 0 && quickRuleBuilder.selectedStates.length > 0 && (
                  <div className="p-4 bg-blue-900/20 border border-blue-500/50 rounded-lg">
                    <h4 className="text-blue-400 font-medium mb-2">Rule Preview</h4>
                    <p className="text-blue-300 text-sm">
                      Block {quickRuleBuilder.selectedCarriers.join(' and ')} 
                      {quickRuleBuilder.selectedMethods.length > 0 && 
                        ` (${quickRuleBuilder.selectedMethods.join(', ')})`
                      } shipping to {quickRuleBuilder.selectedStates.join(', ')}
                      {quickRuleBuilder.reason && ` - ${quickRuleBuilder.reason}`}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-6 mt-6 border-t border-gray-700">
                <CyberButton 
                  variant="outline" 
                  onClick={() => setQuickRuleBuilder({ ...quickRuleBuilder, isOpen: false })}
                >
                  Cancel
                </CyberButton>
                
                <CyberButton 
                  onClick={handleQuickRuleCreate}
                  disabled={quickRuleBuilder.selectedCarriers.length === 0 || quickRuleBuilder.selectedStates.length === 0}
                  glow
                  className="flex items-center space-x-2"
                >
                  <CheckIcon className="w-4 h-4" />
                  <span>Create Rule</span>
                </CyberButton>
              </div>
            </CyberCard>
          </div>
        </div>
      )}
    </div>
  )
} 