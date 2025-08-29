'use client'

import { useState, useCallback } from 'react'
import { OptimizationResult, OptimizedConfiguration } from '@/lib/cost-optimization-engine'
import { useExchangeRate } from '@/hooks/useExchangeRate'

interface ShippingAnalysis {
  combination: OptimizedConfiguration & {
    // Add any additional UI-specific properties if needed
  }
  carrierOptions: {
    carrier: string
    service: string
    cost: number
    estimatedDays: string
    restrictions: string[]
    isOptimal: boolean
    weightBracket: string
    minWeight: number
    maxWeight: number
  }[]
  totalCost: number
  carrierName: string
  serviceName: string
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
  const { convertRmbToUsd } = useExchangeRate()

  // Helper function to format price display (USD with RMB in brackets)
  const formatPrice = (rmbPrice: number, smallerRmb: boolean = false, baseSize: string = 'text-lg') => {
    const usdPrice = convertRmbToUsd(rmbPrice)
    
    // Map base sizes to their smaller counterparts (0.75 ratio)
    const sizeMap: { [key: string]: string } = {
      'text-2xl': 'text-lg',    // 1.5rem -> 1.125rem
      'text-xl': 'text-base',   // 1.25rem -> 1rem  
      'text-lg': 'text-sm',     // 1.125rem -> 0.875rem
      'text-base': 'text-sm',   // 1rem -> 0.875rem
      'font-bold': 'text-sm'    // fallback for font-bold classes
    }
    
    const smallerSize = sizeMap[baseSize] || 'text-sm'
    
    return {
      usd: usdPrice,
      rmb: rmbPrice,
      display: `$${usdPrice.toFixed(2)} (¥${rmbPrice.toFixed(2)})`,
      displayHtml: smallerRmb 
        ? `$${usdPrice.toFixed(2)} <span class="${smallerSize} opacity-75">(¥${rmbPrice.toFixed(2)})</span>`
        : `$${usdPrice.toFixed(2)} (¥${rmbPrice.toFixed(2)})`
    }
  }
  
  // Convert optimized configurations to shipping analyses, filtering out invalid ones
  const shippingAnalyses: ShippingAnalysis[] = result.configurations
    .filter(config => {
      // Filter out configurations with no shipping cost (failed configurations)
      return config.totalShippingCost > 0 && config.packages.every(pkg => pkg.canShip)
    })
    .map((config, idx) => {
      // Calculate savings compared to the most expensive option
      const allCosts = result.configurations.map(c => c.totalShippingCost).filter(cost => cost > 0)
      const maxCost = Math.max(...allCosts)
      const currentCost = config.totalShippingCost
      const savings = maxCost - currentCost
      const savingsPercentage = maxCost > 0 ? (savings / maxCost) * 100 : 0
    
    return {
      combination: config,
      carrierOptions: (() => {
        // Get all shipping options from all packages
        const allOptions = config.packages.flatMap(pkg => 
          pkg.shippingOptions.map(option => ({
            carrier: option.carrier,
            service: option.method,
            cost: option.totalCost,
            estimatedDays: option.estimatedDays || '7-10 days',
            restrictions: [],
            isOptimal: option === pkg.selectedShipping,
            weightBracket: option.weightBracket || 'N/A',
            minWeight: option.minWeight || 0,
            maxWeight: option.maxWeight || 0
          }))
        )
        
        // Deduplicate by carrier + service + cost + weightBracket
        const unique = allOptions.filter((option, index) => {
          const key = `${option.carrier}-${option.service}-${option.cost}-${option.weightBracket}`
          return allOptions.findIndex(o => 
            `${o.carrier}-${o.service}-${o.cost}-${o.weightBracket}` === key
          ) === index
        })
        
        return unique
      })(),
      totalCost: config.totalShippingCost || 0,
      carrierName: config.carrierBreakdown[0]?.carrier || 'N/A',
      serviceName: config.carrierBreakdown[0]?.method || 'Standard',
      savings: savings || 0,
      savingsPercentage: savingsPercentage || 0,
      isSelected: result.optimalConfiguration?.id === config.id
    }
  })

  const optimalAnalysis = shippingAnalyses.find(a => a.isSelected) || shippingAnalyses[0]

  // Handle case where no valid analyses are available
  if (!optimalAnalysis || shippingAnalyses.length === 0) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-gray-900 border border-gray-600 rounded-[16px] max-w-md w-full p-6">
          <div className="text-center">
            <h3 className="text-xl font-bold text-white mb-4">Analysis Error</h3>
            <p className="text-gray-400 mb-4">
              No valid shipping configurations could be generated for this order.
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )
  }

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
          {viewMode === 'summary' && <SummaryView analysis={optimalAnalysis} result={result} formatPrice={formatPrice} />}
          {viewMode === 'detailed' && <DetailedView analysis={optimalAnalysis} result={result} formatPrice={formatPrice} />}
          {viewMode === 'comparison' && <ComparisonView analyses={shippingAnalyses} formatPrice={formatPrice} />}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-between items-center p-6 border-t border-gray-600 bg-gray-800/50">
          <div className="text-sm text-gray-400">
            💡 Tip: Click &quot;Compare All&quot; to see why this configuration was selected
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
const SummaryView = ({ analysis, result, formatPrice }: { 
  analysis: ShippingAnalysis; 
  result: OptimizationResult;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
}) => {
  // Ensure analysis and totalCost are valid
  const totalCost = analysis?.totalCost || 0
  const savings = analysis?.savings || 0
  const savingsPercentage = analysis?.savingsPercentage || 0
  
  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          title="Total Cost"
          valueHtml={formatPrice(totalCost, true, 'text-2xl').displayHtml}
          subtitle="Best price found"
          color="text-cyan-400"
          bgColor="bg-cyan-900/20"
        />
        <MetricCard
          title="Savings"
          valueHtml={formatPrice(savings, true, 'text-2xl').displayHtml}
          subtitle={`${savingsPercentage.toFixed(1)}% vs most expensive`}
          color="text-green-400"
          bgColor="bg-green-900/20"
        />
        <MetricCard
          title="Packages"
          value={analysis?.combination?.packages?.length?.toString() || '0'}
          subtitle={analysis?.combination?.packages?.length > 1 ? "Multi-package" : "Single package"}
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
        <ShippingOptionCard option={analysis.carrierOptions?.find(o => o.isOptimal) || analysis.carrierOptions?.[0]} formatPrice={formatPrice} smallerRmb={true} />
      </div>

      {/* Smart Insights */}
      <SmartInsights analysis={analysis} result={result} formatPrice={formatPrice} smallerRmb={true} />
    </div>
  )
}

// Detailed View Component
const DetailedView = ({ analysis, result, formatPrice }: { 
  analysis: ShippingAnalysis; 
  result: OptimizationResult;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
}) => (
  <div className="space-y-6">
    {/* Package Details */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">📋 Complete Package Breakdown</h4>
      <div className="space-y-4">
        {analysis.combination.packages.map((pkg, idx) => (
          <PackageDetailCard key={pkg.id} package={pkg} index={idx + 1} formatPrice={formatPrice} />
        ))}
      </div>
    </div>

    {/* All Shipping Options */}
    <div>
      <h4 className="text-lg font-semibold text-white mb-4">🚛 All Available Carriers</h4>
      <div className="space-y-3">
        {analysis.carrierOptions.map((option, idx) => (
          <DetailedShippingCard key={idx} option={option} formatPrice={formatPrice} smallerRmb={true} />
        ))}
      </div>
    </div>

    {/* Cost Breakdown */}
    <CostBreakdownSection analysis={analysis} formatPrice={formatPrice} smallerRmb={true} />
  </div>
)

// Comparison View Component
const ComparisonView = ({ analyses, formatPrice }: { 
  analyses: ShippingAnalysis[];
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
}) => {
  // Sort analyses to put selected/approved one first
  const sortedAnalyses = [...analyses].sort((a, b) => {
    if (a.isSelected) return -1;
    if (b.isSelected) return 1;
    return 0;
  });

  return (
    <div className="space-y-6">
      <h4 className="text-lg font-semibold text-white mb-4">⚖️ All Configurations Compared</h4>
      <div className="space-y-4">
        {sortedAnalyses.map((analysis, idx) => (
          <ComparisonCard key={idx} analysis={analysis} rank={idx + 1} formatPrice={formatPrice} />
        ))}
      </div>
    </div>
  );
}

// Helper Components
const MetricCard = ({ title, value, valueHtml, subtitle, color, bgColor }: {
  title: string
  value?: string
  valueHtml?: string
  subtitle: string
  color: string
  bgColor: string
}) => (
  <div className={`p-4 rounded-lg border border-gray-600 ${bgColor}`}>
    <div className="text-sm text-gray-400 mb-1">{title}</div>
    {valueHtml ? (
      <div className={`text-2xl font-bold ${color} mb-1`} dangerouslySetInnerHTML={{ __html: valueHtml }} />
    ) : (
      <div className={`text-2xl font-bold ${color} mb-1`}>{value}</div>
    )}
    <div className="text-xs text-gray-500">{subtitle}</div>
  </div>
)

const PackageVisualization = ({ combination }: { combination: OptimizedConfiguration }) => (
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

const ShippingOptionCard = ({ option, formatPrice, smallerRmb = false }: { 
  option: any;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
  smallerRmb?: boolean;
}) => (
  <div className="bg-green-900/20 border border-green-500/30 rounded-lg p-4">
    <div className="flex justify-between items-start mb-2">
      <div>
        <div className="text-green-400 font-semibold">{option?.carrier || 'Unknown Carrier'}</div>
        <div className="text-sm text-gray-400">{option?.service || 'Unknown Service'}</div>
      </div>
      <div className="text-right">
        <div className="text-lg font-bold text-green-400">
          {option?.cost ? (
            smallerRmb ? (
              <span dangerouslySetInnerHTML={{ __html: formatPrice(option.cost, true, 'text-lg').displayHtml }} />
            ) : (
              formatPrice(option.cost).display
            )
          ) : (
            smallerRmb ? '$0.00 (¥0.00)' : '$0.00 (¥0.00)'
          )}
        </div>
        <div className="text-sm text-gray-400">{option?.estimatedDays || 'Unknown'}</div>
      </div>
    </div>
    {option?.restrictions && option.restrictions.length > 0 && (
      <div className="text-xs text-yellow-400">
        ⚠️ {option.restrictions.join(', ')}
      </div>
    )}
  </div>
)

const SmartInsights = ({ analysis, result, formatPrice, smallerRmb = false }: { 
  analysis: ShippingAnalysis; 
  result: OptimizationResult;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
  smallerRmb?: boolean;
}) => {
  const insights = []
  
  if ((analysis.savings || 0) > 5) {
    insights.push({
      icon: '💰',
      type: 'success',
      title: 'Great Savings!',
      message: `You're saving ${formatPrice(analysis.savings || 0).display} (${(analysis.savingsPercentage || 0).toFixed(1)}%) with this configuration.`,
      messageHtml: smallerRmb 
        ? `You're saving ${formatPrice(analysis.savings || 0, true, 'text-base').displayHtml} (${(analysis.savingsPercentage || 0).toFixed(1)}%) with this configuration.`
        : undefined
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
              <div className="text-sm text-gray-300">
                {insight.messageHtml ? (
                  <span dangerouslySetInnerHTML={{ __html: insight.messageHtml }} />
                ) : (
                  insight.message
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// Additional helper components would go here...
const PackageDetailCard = ({ package: pkg, index, formatPrice }: { 
  package: any; 
  index: number;
  formatPrice?: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
}) => (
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

const DetailedShippingCard = ({ option, formatPrice, smallerRmb = false }: { 
  option: any;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
  smallerRmb?: boolean;
}) => (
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
          {smallerRmb ? (
            <span dangerouslySetInnerHTML={{ __html: formatPrice(option.cost, true, 'font-bold').displayHtml }} />
          ) : (
            formatPrice(option.cost).display
          )}
        </div>
        <div className="text-xs text-gray-400">{option.estimatedDays}</div>
      </div>
    </div>
  </div>
)

const CostBreakdownSection = ({ analysis, formatPrice, smallerRmb = false }: { 
  analysis: ShippingAnalysis;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
  smallerRmb?: boolean;
}) => (
  <div>
    <h4 className="text-lg font-semibold text-white mb-4">💰 Cost Analysis</h4>
    <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-600">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-sm text-gray-400">Base Shipping</div>
          <div className="text-lg font-bold text-white">
            {smallerRmb ? (
              <span dangerouslySetInnerHTML={{ __html: formatPrice((analysis.totalCost || 0) * 0.9, true, 'text-lg').displayHtml }} />
            ) : (
              formatPrice((analysis.totalCost || 0) * 0.9).display
            )}
          </div>
        </div>
        <div>
          <div className="text-sm text-gray-400">Fees & Surcharges</div>
          <div className="text-lg font-bold text-white">
            {smallerRmb ? (
              <span dangerouslySetInnerHTML={{ __html: formatPrice((analysis.totalCost || 0) * 0.1, true, 'text-lg').displayHtml }} />
            ) : (
              formatPrice((analysis.totalCost || 0) * 0.1).display
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-600">
        <div className="flex justify-between">
          <span className="text-white font-medium">Total Cost</span>
          <span className="text-xl font-bold text-cyan-400">
            {smallerRmb ? (
              <span dangerouslySetInnerHTML={{ __html: formatPrice(analysis.totalCost || 0, true, 'text-xl').displayHtml }} />
            ) : (
              formatPrice(analysis.totalCost || 0).display
            )}
          </span>
        </div>
      </div>
    </div>
  </div>
)

const ComparisonCard = ({ analysis, rank, formatPrice }: { 
  analysis: ShippingAnalysis; 
  rank: number;
  formatPrice: (price: number, smallerRmb?: boolean, baseSize?: string) => { usd: number; rmb: number; display: string; displayHtml: string };
}) => {
  const [showPackageOptions, setShowPackageOptions] = useState<{ [key: number]: boolean }>({})
  const [packageTableHeights, setPackageTableHeights] = useState<{ [key: number]: number }>({})
  const [isResizing, setIsResizing] = useState<{ [key: number]: boolean }>({})
  
  const togglePackageOptions = (packageIndex: number) => {
    setShowPackageOptions(prev => ({
      ...prev,
      [packageIndex]: !prev[packageIndex]
    }))
    // Initialize default height when showing options
    if (!packageTableHeights[packageIndex]) {
      setPackageTableHeights(prev => ({
        ...prev,
        [packageIndex]: 128 // Default height (32 * 4px = 128px for max-h-32)
      }))
    }
  }
  
  const handleMouseDown = useCallback((packageIndex: number) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsResizing(prev => ({ ...prev, [packageIndex]: true }))
    
    const startY = e.clientY
    const startHeight = packageTableHeights[packageIndex] || 128
    
    // Disable text selection during drag
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'ns-resize'
    
    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault()
      const deltaY = e.clientY - startY
      const newHeight = Math.max(80, Math.min(400, startHeight + deltaY)) // Min 80px, max 400px
      
      // Use requestAnimationFrame for smoother updates
      requestAnimationFrame(() => {
        setPackageTableHeights(prev => ({
          ...prev,
          [packageIndex]: newHeight
        }))
      })
    }
    
    const handleMouseUp = () => {
      setIsResizing(prev => ({ ...prev, [packageIndex]: false }))
      
      // Restore default cursor and text selection
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      
      document.removeEventListener('mousemove', handleMouseMove, { capture: true })
      document.removeEventListener('mouseup', handleMouseUp, { capture: true })
    }
    
    // Use capture: true for better event handling in modals
    document.addEventListener('mousemove', handleMouseMove, { capture: true })
    document.addEventListener('mouseup', handleMouseUp, { capture: true })
  }, [packageTableHeights])
  
  return (
    <div className={`p-4 rounded-lg border ${ 
      analysis.isSelected 
        ? 'bg-green-900/20 border-green-500 shadow-[0_0_20px_rgba(34,197,94,0.5)] ring-2 ring-green-500/30' 
        : rank <= 3 
          ? 'bg-blue-900/20 border-blue-500/30' 
          : 'bg-gray-800/50 border-gray-600'
    }`}>
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-3 flex-1">
          <span className={`text-sm px-2 py-1 rounded ${
            analysis.isSelected ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300'
          }`}>
            #{rank}
          </span>
          <h4 className="font-semibold text-white flex-1">{analysis.combination.description}</h4>
          {analysis.isSelected && (
            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          )}
        </div>
        <div className="text-right ml-4">
          <div className="text-lg font-bold text-white">
            <span dangerouslySetInnerHTML={{ __html: formatPrice(analysis.totalCost || 0, true, 'text-lg').displayHtml }} />
          </div>
          {(analysis.savings || 0) > 0 && (
            <div className="text-green-400 text-sm">
              Save <span dangerouslySetInnerHTML={{ __html: formatPrice(analysis.savings || 0, true, 'text-sm').displayHtml }} /> ({(analysis.savingsPercentage || 0).toFixed(1)}%)
            </div>
          )}
        </div>
      </div>

      {/* Compact Package Structure Details */}
      <div className="mb-2">
        <div className="space-y-1">
          {analysis.combination.packages.map((pkg, idx) => {
            // Deduplicate shipping options by carrier, service, and cost
            const uniqueOptionsMap = new Map()
            pkg.shippingOptions.forEach(option => {
              const key = `${option.carrier}-${option.method}-${option.totalCost}-${option.weightBracket || 'N/A'}`
              if (!uniqueOptionsMap.has(key)) {
                uniqueOptionsMap.set(key, option)
              }
            })
            
            const packageOptions = Array.from(uniqueOptionsMap.values()).map(option => ({
              carrier: option.carrier,
              service: option.method,
              cost: option.totalCost,
              estimatedDays: option.estimatedDays || '7-10 days',
              restrictions: [],
              isOptimal: option === pkg.selectedShipping,
              weightBracket: option.weightBracket || 'N/A',
              minWeight: option.minWeight || 0,
              maxWeight: option.maxWeight || 0
            }))
            
            return (
              <div key={pkg.id} className="bg-gray-700/50 rounded-md px-3 py-2">
                {/* Package Info Row */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-cyan-400 font-medium text-sm">Pkg {idx + 1}:</span>
                      <div className="flex flex-wrap items-center gap-1 flex-1">
                        {consolidateItems(pkg.items).slice(0, 2).map((item, itemIdx) => (
                          <span key={itemIdx} className="text-gray-300 text-sm">
                            {item.quantity > 1 && (
                              <span className="text-cyan-300 font-medium">{item.quantity}x </span>
                            )}
                            {item.productType}({item.size}){item.weight.toFixed(2)}kg
                            {itemIdx < Math.min(consolidateItems(pkg.items).length - 1, 1) && <span className="text-gray-500"> + </span>}
                          </span>
                        ))}
                        {consolidateItems(pkg.items).length <= 2 && (
                          <span className="text-cyan-400 ml-2">= {pkg.weight.totalWeight.toFixed(2)}kg</span>
                        )}
                      </div>
                    </div>
                    {consolidateItems(pkg.items).length <= 2 && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => togglePackageOptions(idx)}
                          className="flex items-center gap-1 px-2 py-1 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 rounded text-xs text-cyan-400 transition-colors"
                        >
                          <div className="flex items-center justify-center w-3 h-3">
                            <div className={`w-1.5 h-1.5 border-r-2 border-b-2 border-cyan-400 transition-transform ${
                              showPackageOptions[idx] ? 'transform rotate-225' : 'transform rotate-45'
                            }`}></div>
                          </div>
                          Show All
                        </button>
                        <span className="text-white font-medium text-xs font-mono w-40 text-right">
                          <span dangerouslySetInnerHTML={{ __html: formatPrice(getPackageCost(analysis, idx), true, 'text-sm').displayHtml }} />
                        </span>
                      </div>
                    )}
                  </div>
                  {/* Second row for overflow items */}
                  {consolidateItems(pkg.items).length > 2 && (
                    <div className="flex items-center justify-between mt-1">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-cyan-400 font-medium text-sm opacity-0">Pkg {idx + 1}:</span>
                        <div className="flex flex-wrap items-center gap-1 flex-1">
                          {consolidateItems(pkg.items).slice(2).map((item, itemIdx) => (
                            <span key={itemIdx + 2} className="text-gray-300 text-sm">
                              <span className="text-gray-500">+ </span>
                              {item.quantity > 1 && (
                                <span className="text-cyan-300 font-medium">{item.quantity}x </span>
                              )}
                              {item.productType}({item.size}){item.weight.toFixed(2)}kg
                              {itemIdx < consolidateItems(pkg.items).slice(2).length - 1 && <span className="text-gray-500"> + </span>}
                            </span>
                          ))}
                          <span className="text-cyan-400 ml-2">= {pkg.weight.totalWeight.toFixed(2)}kg</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => togglePackageOptions(idx)}
                          className="flex items-center gap-1 px-2 py-1 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 rounded text-xs text-cyan-400 transition-colors"
                        >
                          <div className="flex items-center justify-center w-3 h-3">
                            <div className={`w-1.5 h-1.5 border-r-2 border-b-2 border-cyan-400 transition-transform ${
                              showPackageOptions[idx] ? 'transform rotate-225' : 'transform rotate-45'
                            }`}></div>
                          </div>
                          Show All
                        </button>
                        <span className="text-white font-medium text-xs font-mono w-40 text-right">
                          <span dangerouslySetInnerHTML={{ __html: formatPrice(getPackageCost(analysis, idx), true, 'text-sm').displayHtml }} />
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Package-Specific Debug Options */}
                {showPackageOptions[idx] && (
                  <div className="mt-2 space-y-1 bg-gray-900/50 rounded-lg p-2 relative">
                    <h6 className="text-cyan-400 font-medium text-xs">Package {idx + 1} Shipping Options ({packageOptions.length} tried):</h6>
                    <div className="relative">
                      <div 
                        className={`space-y-1 overflow-y-auto ${
                          isResizing[idx] ? '' : 'transition-all duration-200'
                        }`}
                        style={{ 
                          height: `${packageTableHeights[idx] || 128}px`,
                          maxHeight: `${packageTableHeights[idx] || 128}px`
                        }}
                      >
                        {packageOptions
                          .sort((a, b) => a.cost - b.cost) // Sort by cost ascending
                          .map((option, optIdx) => (
                            <div key={optIdx} className={`flex items-center justify-between p-2 rounded text-xs ${
                              option.isOptimal 
                                ? 'bg-green-900/30 border border-green-600/30 text-white' 
                                : 'bg-gray-800/50 text-gray-300'
                            }`}>
                              <div className="flex items-center gap-2">
                                {option.isOptimal && <span className="text-green-400">🏆</span>}
                                <span className="font-medium">{option.carrier}</span>
                                <span className="text-gray-400">-</span>
                                <span>{option.service}</span>
                                <span className="text-yellow-400 text-xs font-mono bg-gray-700/50 px-1 rounded">
                                  [{option.weightBracket}]
                                </span>
                                <span className="text-gray-500 text-xs">({option.estimatedDays})</span>
                              </div>
                              <div className="font-mono text-xs">
                                <span className={option.isOptimal ? 'text-green-400' : 'text-gray-400'}>
                                  <span dangerouslySetInnerHTML={{ __html: formatPrice(option.cost, true, 'text-xs').displayHtml }} />
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                      
                      {/* Drag Resize Handle for Shipping Options Table */}
                      {packageOptions.length > 2 && (
                        <div 
                          className={`absolute bottom-0 right-0 w-4 h-4 cursor-ns-resize bg-cyan-500/20 hover:bg-cyan-500/40 rounded-tl-lg border-l-2 border-t-2 border-cyan-500/50 transition-colors ${isResizing[idx] ? 'bg-cyan-500/60' : ''}`}
                          style={{ zIndex: 9999 }}
                          onMouseDown={handleMouseDown(idx)}
                          title="Drag to resize table height"
                        >
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="w-2 h-2 border-r-2 border-b-2 border-cyan-500/70 transform rotate-45"></div>
                          </div>
                        </div>
                      )}
                    </div>
                    {packageOptions.length === 0 && (
                      <div className="text-gray-500 text-xs italic">No shipping options found for this package</div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Package Details */}
      <div className="text-gray-400 text-sm">
        {analysis.combination.packages.length} package{analysis.combination.packages.length > 1 ? 's' : ''} • 
        {analysis.combination.totalWeight.toFixed(2)}kg total • 
        {analysis.carrierName}
      </div>
    </div>
  )
}

// Helper functions
function consolidateItems(items: any[]): any[] {
  const consolidated: { [key: string]: any } = {};
  
  items.forEach(item => {
    // Handle different item structures
    const productType = item['Product Type'] || item.productType || 'Unknown'
    const size = item['Eu SIZE'] || item.euSize || item.size || 'N/A'
    const color = item['Color'] || item.color || 'N/A'
    const weight = parseFloat(item['Weight Kg'] || item.weight || '0')
    
    const key = `${productType}-${size}-${color}`;
    if (consolidated[key]) {
      consolidated[key].quantity += 1;
      consolidated[key].weight += weight;
    } else {
      consolidated[key] = {
        productType,
        size, 
        color,
        weight,
        quantity: 1
      };
    }
  });
  
  return Object.values(consolidated);
}

function getPackageCost(analysis: ShippingAnalysis, packageIndex: number): number {
  // Use real individual package costs from the optimization result
  if (analysis.combination.individualPackageCosts && analysis.combination.individualPackageCosts[packageIndex] !== undefined) {
    return analysis.combination.individualPackageCosts[packageIndex]
  }
  
  // Fallback for legacy data
  const packagesCount = analysis.combination.packages.length;
  return (analysis.totalCost || 0) / packagesCount;
}

export default RevolutionaryActionDropdown