'use client'

import React, { useState, useEffect } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CarrierRuleBuilder } from '@/components/features/settings/carrier-settings/CarrierRuleBuilder'
import { StateRestrictionManager } from '@/components/features/settings/carrier-settings/StateRestrictionManager'
import { ConfigurableRules } from '@/components/features/settings/carrier-settings/ConfigurableRules'
import { RuleDisplayTable } from '@/components/features/settings/carrier-settings/RuleDisplayTable'
import { CarrierAvailabilitySettings } from '@/components/features/settings/carrier-settings/CarrierAvailabilitySettings'
import { useCarrierSettingsStore } from '@/stores/carrier-settings-store'
import { useSettingsStore } from '@/stores/settings-store'
import { 
  Cog6ToothIcon, 
  TruckIcon, 
  ShieldCheckIcon, 
  PlusIcon,
  ExclamationTriangleIcon,
  ChartBarIcon 
} from '@heroicons/react/24/outline'
import Link from 'next/link'

export default function CarrierSettingsPage() {
  const [activeView, setActiveView] = useState<'overview' | 'carrier-availability' | 'rule-builder' | 'state-restrictions' | 'advanced'>('overview')
  const [isRuleBuilderOpen, setIsRuleBuilderOpen] = useState(false)
  const [configurableRules, setConfigurableRules] = useState<any[]>([])
  
  const carrierSettings = useCarrierSettingsStore()

  const {
    rules,
    activeRulesCount,
    loadRules,
    isLoading,
    error,
    getRuleStats
  } = carrierSettings

  // Load configurable rules for Quick Settings display
  const loadConfigurableRules = async () => {
    try {
      const response = await fetch('/api/configurable-rules')
      if (response.ok) {
        const data = await response.json()
        setConfigurableRules(data)
      }
    } catch (error) {
      console.error('Failed to load configurable rules:', error)
    }
  }

  useEffect(() => {
    loadRules()
    loadConfigurableRules()
  }, [loadRules])

  // Get values from configurable rules
  const dhlSurchargeRule = configurableRules.find(rule => rule.id === 'dhl_fuel_surcharge')
  const packageSplitRule = configurableRules.find(rule => rule.id === 'package_split_threshold')

  const ruleStats = getRuleStats()

  const quickSettingsCards = [
    {
      title: 'Package Split',
      value: `${packageSplitRule?.value || 20}%`,
      description: 'Threshold for package splitting optimization',
      color: 'text-cyber-blue',
      bgColor: 'bg-cyber-blue/20'
    },
    {
      title: 'DHL Surcharge',
      value: `${dhlSurchargeRule?.value || 0}%`,
      description: 'Additional surcharge for DHL shipments',
      color: 'text-cyber-magenta',
      bgColor: 'bg-cyber-magenta/20'
    },
    {
      title: 'Active Rules',
      value: activeRulesCount.toString(),
      description: 'Currently active carrier restriction rules',
      color: 'text-green-400',
      bgColor: 'bg-green-400/20'
    },
    {
      title: 'State Restrictions',
      value: ruleStats.stateRestrictions.toString(),
      description: 'States with specific carrier limitations',
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-400/20'
    }
  ]

  const viewTabs = [
    { id: 'overview', label: 'Overview', icon: ChartBarIcon },
    { id: 'carrier-availability', label: 'Carrier Availability', icon: TruckIcon },
    { id: 'rule-builder', label: 'Rule Builder', icon: PlusIcon },
    { id: 'state-restrictions', label: 'State Manager', icon: ShieldCheckIcon },
    { id: 'advanced', label: 'Advanced', icon: Cog6ToothIcon }
  ]

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center space-x-2 mb-2">
            <Link 
              href="/settings" 
              className="text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              Settings
            </Link>
            <span className="text-gray-500">/</span>
            <span className="text-white">Carrier Settings</span>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
            Carrier Settings & Rules
          </h1>
          <p className="text-gray-400 text-lg mt-2">
            Manage carrier-specific rules, state restrictions, and shipping optimization
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <CyberButton 
            variant="outline" 
            onClick={() => carrierSettings.exportRules()}
            disabled={rules.length === 0}
          >
            Export Rules
          </CyberButton>
          <CyberButton 
            onClick={() => setIsRuleBuilderOpen(true)}
            glow
          >
            <PlusIcon className="w-5 h-5 mr-2" />
            New Rule
          </CyberButton>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <CyberCard className="border-red-500/50 bg-red-900/20">
          <div className="flex items-center space-x-2 text-red-400">
            <ExclamationTriangleIcon className="w-5 h-5" />
            <span>Error loading rules: {error}</span>
          </div>
        </CyberCard>
      )}

      {/* Quick Settings Overview */}
      <CyberCard title="Quick Settings" glow>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickSettingsCards.map((card, index) => (
            <div 
              key={index}
              className="text-center p-4 bg-cyber-dark/30 rounded-[8px] border border-gray-700"
            >
              <div className={`text-2xl font-bold ${card.color} mb-1`}>
                {card.value}
              </div>
              <div className="text-sm font-medium text-white mb-1">
                {card.title}
              </div>
              <div className="text-xs text-gray-400">
                {card.description}
              </div>
            </div>
          ))}
        </div>
      </CyberCard>

      {/* View Tabs */}
      <div className="flex space-x-1 bg-cyber-dark/30 p-1 rounded-lg">
        {viewTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveView(tab.id as any)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-md transition-all duration-200 ${
              activeView === tab.id
                ? 'bg-cyber-blue text-white shadow-lg shadow-cyber-blue/25'
                : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content Views */}
      <div className="space-y-6">
        {activeView === 'overview' && (
          <>
            {/* Configurable System Rules */}
            <ConfigurableRules onRuleUpdate={loadConfigurableRules} />

            {/* Rules Summary */}
            <CyberCard title="Rules Summary" glow>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <h4 className="text-lg font-semibold text-cyber-blue">State Restrictions</h4>
                  <div className="text-3xl font-bold text-white">{ruleStats.stateRestrictions}</div>
                  <p className="text-sm text-gray-400">
                    Rules blocking specific states from certain carriers
                  </p>
                </div>
                <div className="space-y-3">
                  <h4 className="text-lg font-semibold text-cyber-magenta">Surcharge Rules</h4>
                  <div className="text-3xl font-bold text-white">{ruleStats.surchargeRules}</div>
                  <p className="text-sm text-gray-400">
                    Rules adding extra fees to specific carriers
                  </p>
                </div>
                <div className="space-y-3">
                  <h4 className="text-lg font-semibold text-green-400">Priority Rules</h4>
                  <div className="text-3xl font-bold text-white">{ruleStats.priorityRules}</div>
                  <p className="text-sm text-gray-400">
                    Rules affecting carrier selection order
                  </p>
                </div>
              </div>
            </CyberCard>

            {/* Active Rules Table */}
            <RuleDisplayTable 
              rules={rules.filter(rule => rule.active)} 
              title="Active Rules"
              onEditRule={(rule) => {
                carrierSettings.selectRuleForEdit(rule.id)
                setIsRuleBuilderOpen(true)
              }}
              onToggleRule={carrierSettings.toggleRule}
              onDeleteRule={carrierSettings.deleteRule}
            />
          </>
        )}

        {activeView === 'carrier-availability' && (
          <CarrierAvailabilitySettings />
        )}

        {activeView === 'rule-builder' && (
          <CarrierRuleBuilder 
            isOpen={true}
            onClose={() => setActiveView('overview')}
            onSave={(rule) => {
              carrierSettings.addRule(rule)
              setActiveView('overview')
            }}
          />
        )}

        {activeView === 'state-restrictions' && (
          <StateRestrictionManager />
        )}

        {activeView === 'advanced' && (
          <div className="space-y-6">
            <CyberCard title="Advanced Settings" glow>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-cyber-dark/30 rounded-lg">
                  <div>
                    <h4 className="text-lg font-semibold text-white">Rule Conflict Detection</h4>
                    <p className="text-sm text-gray-400">Automatically detect and warn about conflicting rules</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" defaultChecked />
                    <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyber-blue"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-cyber-dark/30 rounded-lg">
                  <div>
                    <h4 className="text-lg font-semibold text-white">Rule Priority Enforcement</h4>
                    <p className="text-sm text-gray-400">Strictly enforce rule priority order during execution</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" defaultChecked />
                    <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyber-blue"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-cyber-dark/30 rounded-lg">
                  <div>
                    <h4 className="text-lg font-semibold text-white">Debug Rule Execution</h4>
                    <p className="text-sm text-gray-400">Log detailed rule execution information for debugging</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyber-blue"></div>
                  </label>
                </div>
              </div>
            </CyberCard>

            {/* Import/Export */}
            <CyberCard title="Data Management" glow>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CyberButton variant="outline" className="p-4 h-auto text-left">
                  <div className="space-y-2">
                    <div className="font-medium text-white">Import Rules</div>
                    <div className="text-xs text-gray-400">Upload carrier rules from JSON file</div>
                  </div>
                </CyberButton>
                <CyberButton variant="outline" className="p-4 h-auto text-left">
                  <div className="space-y-2">
                    <div className="font-medium text-white">Export Rules</div>
                    <div className="text-xs text-gray-400">Download current rules as JSON backup</div>
                  </div>
                </CyberButton>
                <CyberButton variant="outline" className="p-4 h-auto text-left">
                  <div className="space-y-2">
                    <div className="font-medium text-white">Reset All Rules</div>
                    <div className="text-xs text-gray-400">Clear all carrier rules and start fresh</div>
                  </div>
                </CyberButton>
                <CyberButton variant="outline" className="p-4 h-auto text-left">
                  <div className="space-y-2">
                    <div className="font-medium text-white">Validate Configuration</div>
                    <div className="text-xs text-gray-400">Check for rule conflicts and issues</div>
                  </div>
                </CyberButton>
              </div>
            </CyberCard>
          </div>
        )}
      </div>

      {/* Rule Builder Modal */}
      {isRuleBuilderOpen && (
        <CarrierRuleBuilder
          isOpen={isRuleBuilderOpen}
          onClose={() => setIsRuleBuilderOpen(false)}
          onSave={(rule) => {
            carrierSettings.addRule(rule)
            setIsRuleBuilderOpen(false)
          }}
          editingRule={carrierSettings.editingRule}
        />
      )}
    </div>
  )
} 