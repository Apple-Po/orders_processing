'use client'

import React, { useState, useEffect } from 'react'
import { useSettingsStore } from '@/stores/settings-store'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'

import { 
  TruckIcon, 
  CheckCircleIcon, 
  XCircleIcon,
  InformationCircleIcon 
} from '@heroicons/react/24/outline'

interface CarrierInfo {
  key: keyof typeof carrierNames
  name: string
  description: string
  color: string
  bgColor: string
}

const carrierNames = {
  'china-post': 'China Post',
  'dhl': 'DHL',
  'sf-express': 'SF Express', 
  'yun': 'YUN',
  '4px': '4PX'
} as const

const carrierInfos: CarrierInfo[] = [
  {
    key: 'china-post',
    name: 'China Post',
    description: 'Standard shipping with good coverage and competitive rates',
    color: 'text-green-400',
    bgColor: 'bg-green-400/20'
  },
  {
    key: 'dhl',
    name: 'DHL',
    description: 'Express shipping with fastest delivery times',
    color: 'text-yellow-400', 
    bgColor: 'bg-yellow-400/20'
  },
  {
    key: 'sf-express',
    name: 'SF Express',
    description: 'Reliable express shipping with good tracking',
    color: 'text-red-400',
    bgColor: 'bg-red-400/20'
  },
  {
    key: 'yun',
    name: 'YUN',
    description: 'Cost-effective shipping with multiple service options',
    color: 'text-blue-400',
    bgColor: 'bg-blue-400/20'
  },
  {
    key: '4px',
    name: '4PX',
    description: 'International logistics with comprehensive coverage',
    color: 'text-purple-400',
    bgColor: 'bg-purple-400/20'
  }
]

export function CarrierAvailabilitySettings() {
  const { carrier_preferences, updateSetting, isLoading } = useSettingsStore()
  const [localSettings, setLocalSettings] = useState(carrier_preferences.enabled_carriers)
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    setLocalSettings(carrier_preferences.enabled_carriers)
    setHasChanges(false)
  }, [carrier_preferences.enabled_carriers])

  const handleCarrierToggle = (carrierKey: keyof typeof carrierNames, enabled: boolean) => {
    const newSettings = {
      ...localSettings,
      [carrierKey]: enabled
    }
    setLocalSettings(newSettings)
    setHasChanges(JSON.stringify(newSettings) !== JSON.stringify(carrier_preferences.enabled_carriers))
  }

  const handleSave = async () => {
    try {
      await updateSetting('carrier_preferences', {
        enabled_carriers: localSettings
      })
      setHasChanges(false)
    } catch (error) {
      console.error('Failed to save carrier preferences:', error)
    }
  }

  const handleReset = () => {
    setLocalSettings(carrier_preferences.enabled_carriers)
    setHasChanges(false)
  }

  const enabledCount = Object.values(localSettings).filter(Boolean).length
  const disabledCarriers = carrierInfos.filter(info => !localSettings[info.key])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-cyber-blue/20">
            <TruckIcon className="h-6 w-6 text-cyber-blue" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white">Carrier Availability</h2>
            <p className="text-gray-400">
              Enable or disable carriers for order optimization
            </p>
          </div>
        </div>
        
        <div className="text-right">
          <div className="text-sm text-gray-400">Active Carriers</div>
          <div className="text-2xl font-bold text-cyber-blue">
            {enabledCount}/{carrierInfos.length}
          </div>
        </div>
      </div>

      {/* Warning when too few carriers enabled */}
      {enabledCount < 2 && (
        <CyberCard className="border-yellow-500/30 bg-yellow-500/10">
          <div className="flex items-start space-x-3">
            <InformationCircleIcon className="h-5 w-5 text-yellow-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <div className="font-medium text-yellow-400 mb-1">
                Limited Optimization Options
              </div>
              <div className="text-gray-300">
                With only {enabledCount} carrier{enabledCount !== 1 ? 's' : ''} enabled, 
                the system has limited options for cost optimization. Consider enabling 
                more carriers for better shipping rates.
              </div>
            </div>
          </div>
        </CyberCard>
      )}

      {/* Carrier Toggle List */}
      <CyberCard>
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-white">Carrier Settings</h3>
          
          <div className="space-y-3">
            {carrierInfos.map((carrier) => {
              const isEnabled = localSettings[carrier.key]
              
              return (
                <div 
                  key={carrier.key}
                  className={`
                    p-4 rounded-lg border transition-colors
                    ${isEnabled 
                      ? 'border-green-500/30 bg-green-500/10' 
                      : 'border-gray-600 bg-gray-800/50'
                    }
                  `}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg ${carrier.bgColor}`}>
                        {isEnabled ? (
                          <CheckCircleIcon className={`h-5 w-5 ${carrier.color}`} />
                        ) : (
                          <XCircleIcon className="h-5 w-5 text-gray-400" />
                        )}
                      </div>
                      
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-medium text-white">{carrier.name}</h4>
                          <div className={`
                            px-2 py-1 rounded-full text-xs font-medium
                            ${isEnabled 
                              ? 'bg-green-500/20 text-green-400' 
                              : 'bg-gray-600/20 text-gray-400'
                            }
                          `}>
                            {isEnabled ? 'Active' : 'Disabled'}
                          </div>
                        </div>
                        <p className="text-sm text-gray-400 mt-1">
                          {carrier.description}
                        </p>
                      </div>
                    </div>
                    
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={isEnabled}
                        onChange={(e) => handleCarrierToggle(carrier.key, e.target.checked)}
                        disabled={isLoading}
                      />
                      <div className={`
                        w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer 
                        peer-checked:after:translate-x-full peer-checked:after:border-white 
                        after:content-[''] after:absolute after:top-[2px] after:left-[2px] 
                        after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all 
                        peer-checked:bg-cyber-blue
                        ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
                      `}></div>
                    </label>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CyberCard>

      {/* Disabled Carriers Summary */}
      {disabledCarriers.length > 0 && (
        <CyberCard className="border-red-500/30 bg-red-500/10">
          <div className="space-y-3">
            <h3 className="text-lg font-medium text-red-400">Disabled Carriers</h3>
            <p className="text-sm text-gray-300">
              The following carriers will not be considered during order optimization:
            </p>
            <div className="flex flex-wrap gap-2">
              {disabledCarriers.map((carrier) => (
                <div 
                  key={carrier.key}
                  className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-sm font-medium"
                >
                  {carrier.name}
                </div>
              ))}
            </div>
          </div>
        </CyberCard>
      )}

      {/* Action Buttons */}
      {hasChanges && (
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-700">
          <CyberButton
            variant="outline"
            onClick={handleReset}
            disabled={isLoading}
          >
            Reset
          </CyberButton>
          <CyberButton
            onClick={handleSave}
            disabled={isLoading}
            loading={isLoading}
          >
            Save Changes
          </CyberButton>
        </div>
      )}
    </div>
  )
}
