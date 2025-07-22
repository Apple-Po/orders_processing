'use client'

import { useState } from 'react'
import { SettingsPanel } from '@/components/features/settings/settings-panel'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { Settings, Database, Palette, Package, Truck, Download, Upload } from 'lucide-react'

interface SettingsCategory {
  icon: any
  title: string
  description: string
  color: string
  bgColor: string
  href?: string
}

export default function SettingsPage() {
  const [showSettingsPanel, setShowSettingsPanel] = useState(false)

  const settingsCategories: SettingsCategory[] = [
    {
      icon: Package,
      title: 'Package Processing',
      description: 'Configure package split thresholds and processing rules',
      color: 'text-cyber-blue',
      bgColor: 'bg-cyber-blue/20'
    },
    {
      icon: Truck,
      title: 'Carrier Settings',
      description: 'State restrictions, DHL surcharge rates, and carrier rules',
      color: 'text-cyber-magenta',
      bgColor: 'bg-cyber-magenta/20',
      href: '/settings/carriers'
    },
    {
      icon: Palette,
      title: 'UI Preferences',
      description: 'Customize interface settings and user experience',
      color: 'text-green-400',
      bgColor: 'bg-green-400/20'
    },
    {
      icon: Database,
      title: 'Data Management',
      description: 'Backup frequency and data retention policies',
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-400/20'
    }
  ]

  const quickActions = [
    {
      icon: Download,
      title: 'Export Settings',
      description: 'Download current configuration as JSON',
      action: () => {
        // This will be handled by the SettingsPanel
        setShowSettingsPanel(true)
      }
    },
    {
      icon: Upload,
      title: 'Import Settings',
      description: 'Restore configuration from JSON file',
      action: () => {
        // This will be handled by the SettingsPanel
        setShowSettingsPanel(true)
      }
    },
    {
      icon: Settings,
      title: 'Reset to Defaults',
      description: 'Restore all settings to factory defaults',
      action: () => {
        if (confirm('Are you sure you want to reset all settings to defaults? This action cannot be undone.')) {
          // Clear localStorage settings
          localStorage.removeItem('ui_preferences')
          // The SettingsPanel will handle the core settings reset
          setShowSettingsPanel(true)
        }
      }
    }
  ]

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
          Settings & Configuration
        </h1>
        <p className="text-gray-400 text-lg">
          Customize your order processing experience
        </p>
      </div>

      {/* Quick Access */}
      <CyberCard title="Quick Access">
        <div className="text-center">
          <CyberButton 
            onClick={() => setShowSettingsPanel(true)}
            className="mb-4"
            glow
          >
            <Settings className="w-5 h-5 mr-2" />
            Open Settings Panel
          </CyberButton>
          <p className="text-sm text-gray-400">
            Access all configuration options in one place
          </p>
        </div>
      </CyberCard>

      {/* Settings Categories */}
      <CyberCard title="Settings Categories" glow>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {settingsCategories.map((category, index) => (
            <div 
              key={index}
              className="p-6 bg-cyber-dark/30 rounded-[12px] border border-gray-700 hover:border-cyber-blue/50 transition-all duration-300 cursor-pointer"
              onClick={() => {
                if (category.href) {
                  window.open(category.href, '_blank')
                } else {
                  setShowSettingsPanel(true)
                }
              }}
            >
              <div className="flex items-start space-x-4">
                <div className={`w-12 h-12 ${category.bgColor} rounded-[8px] flex items-center justify-center`}>
                  <category.icon className={`w-6 h-6 ${category.color}`} />
                </div>
                <div className="flex-1">
                  <h3 className={`text-lg font-semibold ${category.color} mb-2`}>
                    {category.title}
                    {category.href && (
                      <span className="ml-2 text-xs text-gray-400">↗</span>
                    )}
                  </h3>
                  <p className="text-sm text-gray-400">
                    {category.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CyberCard>

      {/* Quick Actions */}
      <CyberCard title="Quick Actions" glow>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quickActions.map((action, index) => (
            <CyberButton
              key={index}
              variant="outline"
              className="p-4 h-auto text-left"
              onClick={action.action}
            >
              <div className="flex items-start space-x-3">
                <action.icon className="w-5 h-5 text-cyber-blue mt-1" />
                <div>
                  <div className="font-medium text-white mb-1">{action.title}</div>
                  <div className="text-xs text-gray-400">{action.description}</div>
                </div>
              </div>
            </CyberButton>
          ))}
        </div>
      </CyberCard>

      {/* Current Settings Overview */}
      <CyberCard title="Current Settings Overview" glow>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
            <div className="text-2xl font-bold text-cyber-blue">20%</div>
            <div className="text-sm text-gray-400">Package Split Threshold</div>
          </div>
          <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
            <div className="text-2xl font-bold text-cyber-magenta">5%</div>
            <div className="text-sm text-gray-400">DHL Surcharge</div>
          </div>
          <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
            <div className="text-2xl font-bold text-green-400">20</div>
            <div className="text-sm text-gray-400">Items Per Page</div>
          </div>
          <div className="text-center p-4 bg-cyber-dark/30 rounded-[8px]">
            <div className="text-2xl font-bold text-yellow-400">Daily</div>
            <div className="text-sm text-gray-400">Backup Frequency</div>
          </div>
        </div>
      </CyberCard>

      {/* System Information */}
      <CyberCard title="System Information" glow>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h4 className="text-lg font-semibold text-cyber-blue">Application</h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-400">Version</span>
                <span className="text-white">1.0.0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Build</span>
                <span className="text-white">2024.01.15</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Framework</span>
                <span className="text-white">Next.js 15</span>
              </div>
            </div>
          </div>
          
          <div className="space-y-3">
            <h4 className="text-lg font-semibold text-cyber-magenta">Storage</h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-400">IndexedDB</span>
                <span className="text-green-400">Connected</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Local Storage</span>
                <span className="text-green-400">Available</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Data Size</span>
                <span className="text-white">~2.5 MB</span>
              </div>
            </div>
          </div>
        </div>
      </CyberCard>

      {/* Settings Panel */}
      <SettingsPanel 
        isOpen={showSettingsPanel}
        onClose={() => setShowSettingsPanel(false)}
      />
    </div>
  )
} 