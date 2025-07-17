'use client'

import { useState } from 'react'
import { OptimizationResult } from '@/lib/cost-optimization-engine'
import { CombinatorialPackageConfiguration } from '@/lib/combinatorial-package-generator'
import { CarrierAvailability } from '@/lib/carrier-availability-engine'

interface ShippingAnalysis {
  combination: CombinatorialPackageConfiguration
  carrierOptions: {
    carrier: string
    service: string
    cost: number
    estimatedDays: string
    restrictions: string[]
    isOptimal: boolean
  }[]
  totalCost: number
  savings: number
  savingsPercentage: number
  isSelected: boolean
}

interface RevolutionaryActionDropdownProps {
  result: OptimizationResult
  onClose: () => void
}

type ViewMode = 'summary' | 'detailed' | 'comparison'

const RevolutionaryActionDropdown = ({ result, onClose }: RevolutionaryActionDropdownProps) => {
  const [viewMode, setViewMode] = useState<ViewMode>('summary')
  
  // Mock shipping analysis data (will be populated by real data)
  const shippingAnalyses: ShippingAnalysis[] = result.configurations.map((config, idx) => ({
    combination: {
      id: config.id,
      description: generateHumanDescription(config),
      packages: config.packages,
      totalWeight: config.totalWeight,
      totalItems: config.totalItems,
      isSinglePackage: config.isSinglePackage
    },
    carrierOptions: generateCarrierOptions(config),
    totalCost: config.estimatedCost || 0,
    savings: idx === 0 ? 0 : (result.configurations[0].estimatedCost || 0) - (config.estimatedCost || 0),
    savingsPercentage: idx === 0 ? 0 : (((result.configurations[0].estimatedCost || 0) - (config.estimatedCost || 0)) / (result.configurations[0].estimatedCost || 1)) * 100,
    isSelected: result.optimalConfiguration?.id === config.id
  }))

  const optimalAnalysis = shippingAnalyses.find(a => a.isSelected) || shippingAnalyses[0]

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-600 rounded-[16px] max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div>
            <h3 className="text-xl font-bold text-white">Package Optimization Analysis</h3>
            <p className="text-gray-400 text-sm">
              Order: {result.orderId} • {result.originalOrders.length} items • {result.configurations.length} configurations analyzed
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xl font-bold w-8 h-8 flex items-center justify-center"
          >
            ×
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-600">
          <TabButton
            active={viewMode === 'summary'}
            onClick={() => setViewMode('summary')}
            icon="📦"
            label="Summary"
            description="Quick overview"
          />
          <TabButton
            active={viewMode === 'detailed'}
            onClick={() => setViewMode('detailed')}
            icon="🔍"
            label="Detailed"
            description="Complete breakdown"
          />
          <TabButton
            active={viewMode === 'comparison'}
            onClick={() => setViewMode('comparison')}
            icon="⚖️"
            label="Compare All"
            description="Side-by-side analysis"
          />
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {viewMode === 'summary' && <SummaryView analysis={optimalAnalysis} result={result} />}
          {viewMode === 'detailed' && <DetailedView analysis={optimalAnalysis} result={result} />}
          {viewMode === 'comparison' && <ComparisonView analyses={shippingAnalyses} />}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-between items-center p-6 border-t border-gray-600 bg-gray-800/50">
          <div className="text-sm text-gray-400">
            💡 Tip: Click "Compare All" to see why this configuration was selected
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
            >
              Close
            </button>
            <button className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white rounded-lg transition-colors">
              Export Details
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Tab Button Component
const TabButton = ({ active, onClick, icon, label, description }: {
  active: boolean
  onClick: () => void
  icon: string
  label: string
  description: string
}) => (
  <button
    onClick={onClick}
    className={`flex-1 p-4 text-left transition-colors border-b-2 ${
      active
        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400'
        : 'border-transparent hover:bg-gray-800/50 text-gray-400 hover:text-gray-300'
    }`}
  >
    <div className="flex items-center gap-2 mb-1">
      <span className="text-lg">{icon}</span>
      <span className="font-medium">{label}</span>
    </div>
    <div className="text-xs opacity-75">{description}</div>
  </button>
)

// Summary View Component
const SummaryView = ({ analysis, result }: { analysis: ShippingAnalysis; result: OptimizationResult }) => (
  <div className="space-y-6">
    {/* Key Metrics */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <MetricCard
        title="Total Cost"
        value={`$${analysis.totalCost.toFixed(2)}`}
        subtitle="Best price found"
        color="text-cyan-400"
        bgColor="bg-cyan-900/20"
      />
      <MetricCard
        title="Savings"
        value={`$${analysis.savings.toFixed(2)}`}
        subtitle={`${analysis.savingsPercentage.toFixed(1)}% vs most expensive`}
        color="text-green-400"
        bgColor="bg-green-900/20"
      />
      <MetricCard
        title="Packages"
        value={analysis.combination.packages.length.toString()}
        subtitle={analysis.combination.isSinglePackage ? "Single package" : "Multi-package"}
        color="text-purple-400"
        bgColor="bg-purple-900/20"
      />
    </div>

    {/* Package Visualization */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">📦 Package Configuration</h4>
      <PackageVisualization combination={analysis.combination} />
    </div>

    {/* Selected Shipping Option */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">🚚 Selected Shipping</h4>
      <ShippingOptionCard option={analysis.carrierOptions.find(o => o.isOptimal) || analysis.carrierOptions[0]} />
    </div>

    {/* Smart Insights */}
    <SmartInsights analysis={analysis} result={result} />
  </div>
)

// Detailed View Component
const DetailedView = ({ analysis, result }: { analysis: ShippingAnalysis; result: OptimizationResult }) => (
  <div className="space-y-6">
    {/* Package Details */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">📋 Complete Package Breakdown</h4>
      <div className="space-y-4">
        {analysis.combination.packages.map((pkg, idx) => (
          <PackageDetailCard key={pkg.id} package={pkg} index={idx + 1} />
        ))}
      </div>
    </div>

    {/* All Shipping Options */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">🚛 All Available Carriers</h4>
      <div className="space-y-3">
        {analysis.carrierOptions.map((option, idx) => (
          <DetailedShippingCard key={idx} option={option} />
        ))}
      </div>
    </div>

    {/* Cost Breakdown */}
    <CostBreakdownSection analysis={analysis} />
  </div>
)

// Comparison View Component
const ComparisonView = ({ analyses }: { analyses: ShippingAnalysis[] }) => (
  <div className="space-y-6">
    <h4 className="text-lg font-semibold text-white mb-4">⚖️ All Configurations Compared</h4>
    <div className="space-y-4">
      {analyses.map((analysis, idx) => (
        <ComparisonCard key={idx} analysis={analysis} rank={idx + 1} />
      ))}
    </div>
  </div>
)

// Helper Components
const MetricCard = ({ title, value, subtitle, color, bgColor }: {
  title: string
  value: string
  subtitle: string
  color: string
  bgColor: string
}) => (
  <div className={`p-4 rounded-lg border border-gray-600 ${bgColor}`}>
    <div className="text-sm text-gray-400 mb-1">{title}</div>
    <div className={`text-2xl font-bold ${color} mb-1`}>{value}</div>
    <div className="text-xs text-gray-500">{subtitle}</div>
  </div>
)

const PackageVisualization = ({ combination }: { combination: CombinatorialPackageConfiguration }) => (
  <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-600">
    <div className="flex items-center gap-4 mb-3">
      <div className="text-cyan-400 font-medium">{combination.description}</div>
      <div className="text-sm text-gray-400">
        {combination.totalWeight.toFixed(2)}kg total
      </div>
    </div>
    <div className="flex gap-3 flex-wrap">
      {combination.packages.map((pkg, idx) => (
        <div key={pkg.id} className="border-2 border-cyan-400/50 rounded-lg p-3 bg-cyan-900/10">
          <div className="text-xs text-cyan-400 font-bold mb-2">Package {idx + 1}</div>
          <div className="text-xs text-gray-400 mb-2">{pkg.weight.totalWeight.toFixed(2)}kg</div>
          <div className="flex flex-wrap gap-1">
            {pkg.items.map((item, itemIdx) => (
              <span key={itemIdx} className="bg-gray-700 px-2 py-1 rounded text-xs text-white">
                {item.productType} ({item.euSize})
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
)

const ShippingOptionCard = ({ option }: { option: any }) => (
  <div className="bg-green-900/20 border border-green-500/30 rounded-lg p-4">
    <div className="flex justify-between items-start mb-2">
      <div>
        <div className="text-green-400 font-semibold">{option.carrier}</div>
        <div className="text-sm text-gray-400">{option.service}</div>
      </div>
      <div className="text-right">
        <div className="text-xl font-bold text-green-400">${option.cost.toFixed(2)}</div>
        <div className="text-sm text-gray-400">{option.estimatedDays}</div>
      </div>
    </div>
    {option.restrictions.length > 0 && (
      <div className="text-xs text-yellow-400">
        ⚠️ {option.restrictions.join(', ')}
      </div>
    )}
  </div>
)

const SmartInsights = ({ analysis, result }: { analysis: ShippingAnalysis; result: OptimizationResult }) => {
  const insights = []
  
  if (analysis.savings > 5) {
    insights.push({
      icon: '💰',
      type: 'success',
      title: 'Great Savings!',
      message: `You're saving $${analysis.savings.toFixed(2)} (${analysis.savingsPercentage.toFixed(1)}%) with this configuration.`
    })
  }
  
  if (analysis.combination.packages.length > 1) {
    insights.push({
      icon: '📦',
      type: 'info',
      title: 'Multi-Package Shipping',
      message: 'Splitting items into multiple packages often reduces total shipping costs.'
    })
  }
  
  if (result.errors.length > 0) {
    insights.push({
      icon: '⚠️',
      type: 'warning',
      title: 'Processing Issues',
      message: `${result.errors.length} issues were found during optimization.`
    })
  }

  return (
    <div className="space-y-3">
      <h4 className="text-lg font-semibold text-white">💡 Smart Insights</h4>
      {insights.map((insight, idx) => (
        <div key={idx} className={`p-3 rounded-lg border ${
          insight.type === 'success' ? 'bg-green-900/20 border-green-500/30' :
          insight.type === 'warning' ? 'bg-yellow-900/20 border-yellow-500/30' :
          'bg-blue-900/20 border-blue-500/30'
        }`}>
          <div className="flex items-start gap-3">
            <span className="text-lg">{insight.icon}</span>
            <div>
              <div className="font-medium text-white">{insight.title}</div>
              <div className="text-sm text-gray-300">{insight.message}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Additional helper components would go here...
const PackageDetailCard = ({ package: pkg, index }: { package: any; index: number }) => (
  <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-600">
    <div className="flex justify-between items-center mb-3">
      <h5 className="text-cyan-400 font-medium">Package {index}</h5>
      <div className="text-sm text-gray-400">{pkg.weight.totalWeight.toFixed(2)}kg</div>
    </div>
    <div className="space-y-2">
      {pkg.items.map((item: any, idx: number) => (
        <div key={idx} className="flex justify-between text-sm">
          <span className="text-gray-300">{item.productType} (Size: {item.euSize})</span>
          <span className="text-gray-400">{item.weight}kg</span>
        </div>
      ))}
    </div>
  </div>
)

const DetailedShippingCard = ({ option }: { option: any }) => (
  <div className={`p-3 rounded-lg border ${
    option.isOptimal ? 'bg-green-900/20 border-green-500/30' : 'bg-gray-800/50 border-gray-600'
  }`}>
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-3">
        <span className={`font-medium ${option.isOptimal ? 'text-green-400' : 'text-white'}`}>
          {option.carrier}
        </span>
        <span className="text-sm text-gray-400">{option.service}</span>
        {option.isOptimal && (
          <span className="px-2 py-1 bg-green-600 text-white text-xs rounded font-medium">
            ✓ SELECTED
          </span>
        )}
      </div>
      <div className="text-right">
        <div className={`font-bold ${option.isOptimal ? 'text-green-400' : 'text-white'}`}>
          ${option.cost.toFixed(2)}
        </div>
        <div className="text-xs text-gray-400">{option.estimatedDays}</div>
      </div>
    </div>
  </div>
)

const CostBreakdownSection = ({ analysis }: { analysis: ShippingAnalysis }) => (
  <div>
    <h4 className="text-lg font-semibold text-white mb-4">💰 Cost Analysis</h4>
    <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-600">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-sm text-gray-400">Base Shipping</div>
          <div className="text-lg font-bold text-white">${(analysis.totalCost * 0.9).toFixed(2)}</div>
        </div>
        <div>
          <div className="text-sm text-gray-400">Fees & Surcharges</div>
          <div className="text-lg font-bold text-white">${(analysis.totalCost * 0.1).toFixed(2)}</div>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-600">
        <div className="flex justify-between">
          <span className="text-white font-medium">Total Cost</span>
          <span className="text-xl font-bold text-cyan-400">${analysis.totalCost.toFixed(2)}</span>
        </div>
      </div>
    </div>
  </div>
)

const ComparisonCard = ({ analysis, rank }: { analysis: ShippingAnalysis; rank: number }) => (
  <div className={`p-4 rounded-lg border ${
    analysis.isSelected 
      ? 'bg-green-900/20 border-green-500/30' 
      : rank <= 3 
        ? 'bg-blue-900/20 border-blue-500/30' 
        : 'bg-gray-800/50 border-gray-600'
  }`}>
    <div className="flex justify-between items-start mb-3">
      <div className="flex items-center gap-3">
        <span className={`text-sm px-2 py-1 rounded ${
          rank === 1 ? 'bg-yellow-600 text-white' :
          rank === 2 ? 'bg-gray-500 text-white' :
          rank === 3 ? 'bg-orange-600 text-white' :
          'bg-gray-700 text-gray-300'
        }`}>
          #{rank}
        </span>
        <span className="font-medium text-white">{analysis.combination.description}</span>
        {analysis.isSelected && (
          <span className="px-2 py-1 bg-green-600 text-white text-xs rounded font-medium">
            ✓ SELECTED
          </span>
        )}
      </div>
      <div className="text-right">
        <div className="text-lg font-bold text-white">${analysis.totalCost.toFixed(2)}</div>
        {analysis.savings > 0 && (
          <div className="text-sm text-green-400">Save ${analysis.savings.toFixed(2)}</div>
        )}
      </div>
    </div>
    <div className="text-sm text-gray-400">
      {analysis.combination.packages.length} package{analysis.combination.packages.length > 1 ? 's' : ''} • 
      {analysis.combination.totalWeight.toFixed(2)}kg • 
      {analysis.carrierOptions.find(o => o.isOptimal)?.carrier || 'Unknown carrier'}
    </div>
  </div>
)

// Helper functions
function generateHumanDescription(config: any): string {
  if (config.packages.length === 1) {
    return `All ${config.totalItems} items together`
  }
  return `Split into ${config.packages.length} packages`
}

function generateCarrierOptions(config: any): any[] {
  // Mock carrier options - will be replaced with real data
  return [
    {
      carrier: 'YUN',
      service: 'Standard',
      cost: config.estimatedCost || 35.00,
      estimatedDays: '7-10 days',
      restrictions: [],
      isOptimal: true
    },
    {
      carrier: 'China Post',
      service: 'Surface Mail',
      cost: (config.estimatedCost || 35.00) + 10,
      estimatedDays: '15-30 days',
      restrictions: ['Slower delivery'],
      isOptimal: false
    }
  ]
}

export default RevolutionaryActionDropdown