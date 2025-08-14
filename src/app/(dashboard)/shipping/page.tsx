'use client'

import { useState, useEffect } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import { useDataStore } from '@/stores/data-store'
import { Truck, Package, DollarSign, Globe, Scale, Clock, AlertTriangle, CheckCircle } from 'lucide-react'

interface CarrierInfo {
  name: string
  code: string
  description: string
  color: string
  features: string[]
  countries: number
  avgCost: number
  speedDays: string
  trackingIncluded: boolean
  icon: string
}

const CARRIER_INFO: CarrierInfo[] = [
  {
    name: 'DHL Express',
    code: 'DHL',
    description: 'Premium international express delivery service',
    color: 'text-yellow-400',
    features: ['Express delivery', 'Global coverage', 'Real-time tracking', 'Insurance included'],
    countries: 220,
    avgCost: 45.50,
    speedDays: '3-5',
    trackingIncluded: true,
    icon: '🚀'
  },
  {
    name: 'SF Express',
    code: 'SF',
    description: 'Fast and reliable express delivery for Asia-Pacific',
    color: 'text-red-400',
    features: ['Regional express', 'Asia-Pacific focus', 'Cost-effective', 'Reliable tracking'],
    countries: 48,
    avgCost: 28.75,
    speedDays: '5-8',
    trackingIncluded: true,
    icon: '⚡'
  },
  {
    name: 'China Post',
    code: 'CP',
    description: 'Economical shipping solution for standard deliveries',
    color: 'text-green-400',
    features: ['E-packet service', 'Cost-effective', 'Wide coverage', 'Standard delivery'],
    countries: 180,
    avgCost: 15.25,
    speedDays: '10-20',
    trackingIncluded: true,
    icon: '📦'
  },
  {
    name: 'YUN Express',
    code: 'YUN',
    description: 'Specialized e-commerce logistics solutions',
    color: 'text-purple-400',
    features: ['E-commerce focus', 'Flexible options', 'Competitive rates', 'Special handling'],
    countries: 85,
    avgCost: 22.90,
    speedDays: '7-14',
    trackingIncluded: true,
    icon: '🌟'
  },
  {
    name: '4PX Express',
    code: '4PX',
    description: 'International cross-border e-commerce logistics',
    color: 'text-orange-400',
    features: ['Cross-border focus', 'E-commerce optimized', 'Multiple destinations', 'Reliable service'],
    countries: 45,
    avgCost: 18.75,
    speedDays: '8-15',
    trackingIncluded: true,
    icon: '🌍'
  }
]

export default function ShippingPage() {
  const { carriers, isLoading, error, loadAllData } = useDataStore()
  const [selectedCarrier, setSelectedCarrier] = useState<string>('all')
  const [selectedCountry, setSelectedCountry] = useState<string>('all')
  const [weightRange, setWeightRange] = useState<string>('all')
  const [sortBy, setSortBy] = useState<string>('cost')

  useEffect(() => {
    loadAllData()
  }, [loadAllData])

  const getCarrierData = (carrierCode: string) => {
    if (!carriers || typeof carriers !== 'object') return []
    
    switch (carrierCode) {
      case 'DHL':
      case 'dhl':
        return carriers.dhl || []
      case 'SF':
      case 'sf':
        return carriers['sf-express'] || []
      case 'CP':
      case 'china_post':
        return carriers['china-post'] || []
      case 'YUN':
      case 'yun':
        return carriers.yun || []
      case '4PX':
      case '4px':
        return carriers['4px'] || []
      default:
        return carriers.all || []
    }
  }

  const getAllCountries = () => {
    if (!carriers || typeof carriers !== 'object') return []
    
    const countries = new Set<string>()
    Object.values(carriers).forEach((carrierData: any) => {
      if (Array.isArray(carrierData)) {
        carrierData.forEach((item: any) => {
          if (item.country) countries.add(item.country)
        })
      }
    })
    
    return Array.from(countries).sort()
  }

  const getFilteredData = () => {
    let data = selectedCarrier === 'all' ? getCarrierData('all') : getCarrierData(selectedCarrier)
    
    if (selectedCountry !== 'all') {
      data = data.filter((item: any) => item.country === selectedCountry)
    }
    
    if (weightRange !== 'all') {
      const [min, max] = weightRange.split('-').map(Number)
      data = data.filter((item: any) => {
        const weight = item.max_weight || item.maxWeight || 0
        return weight >= min && weight <= max
      })
    }
    
    // Sort data
    return data.sort((a: any, b: any) => {
      switch (sortBy) {
        case 'cost':
          return (a.shipping_cost || a.shippingCost || 0) - (b.shipping_cost || b.shippingCost || 0)
        case 'weight':
          return (a.max_weight || a.maxWeight || 0) - (b.max_weight || b.maxWeight || 0)
        case 'country':
          return (a.country || '').localeCompare(b.country || '')
        default:
          return 0
      }
    })
  }

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
            Shipping & Carriers
          </h1>
          <p className="text-gray-400 text-lg">Loading carrier data...</p>
        </div>
        <div className="flex justify-center">
          <CyberSpinner size="lg" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto p-6 space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
            Shipping & Carriers
          </h1>
          <CyberCard>
            <div className="text-center space-y-4">
              <AlertTriangle className="w-16 h-16 text-red-400 mx-auto" />
              <p className="text-red-400 text-lg">{error}</p>
              <CyberButton onClick={loadAllData}>
                Retry Loading
              </CyberButton>
            </div>
          </CyberCard>
        </div>
      </div>
    )
  }

  const filteredData = getFilteredData()
  const countries = getAllCountries()

  return (
    <div className="container mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
          Shipping & Carriers
        </h1>
        <p className="text-gray-400 text-lg">
          Manage shipping methods and analyze carrier performance
        </p>
      </div>

      {/* Carrier Overview */}
      <CyberCard title="Carrier Overview" glow>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CARRIER_INFO.map((carrier) => (
            <div 
              key={carrier.code}
              className="p-6 bg-cyber-dark/30 rounded-[12px] border border-gray-700 hover:border-cyber-blue/50 transition-all duration-300"
            >
              <div className="text-center space-y-4">
                <div className="text-4xl">{carrier.icon}</div>
                <div>
                  <h3 className={`text-lg font-semibold ${carrier.color} mb-2`}>
                    {carrier.name}
                  </h3>
                  <p className="text-sm text-gray-400 mb-4">
                    {carrier.description}
                  </p>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-400">Countries</span>
                    <span className="text-xs text-white">{carrier.countries}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-400">Avg Cost</span>
                    <span className="text-xs text-white">${carrier.avgCost}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-xs text-gray-400">Speed</span>
                    <span className="text-xs text-white">{carrier.speedDays} days</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-600">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-400">Tracking</span>
                    {carrier.trackingIncluded ? (
                      <CheckCircle className="w-4 h-4 text-green-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-400" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CyberCard>

      {/* Filters */}
      <CyberCard title="Shipping Rate Filters">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Carrier
            </label>
            <select
              value={selectedCarrier}
              onChange={(e) => setSelectedCarrier(e.target.value)}
              className="w-full px-3 py-2 bg-cyber-dark border border-cyber-blue/30 rounded-[8px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue/50"
            >
              <option value="all">All Carriers</option>
              <option value="dhl">DHL Express</option>
              <option value="sf">SF Express</option>
              <option value="china_post">China Post</option>
              <option value="yun">YUN Express</option>
              <option value="4px">4PX Express</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Country
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full px-3 py-2 bg-cyber-dark border border-cyber-blue/30 rounded-[8px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue/50"
            >
              <option value="all">All Countries</option>
              {countries.map(country => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Weight Range (kg)
            </label>
            <select
              value={weightRange}
              onChange={(e) => setWeightRange(e.target.value)}
              className="w-full px-3 py-2 bg-cyber-dark border border-cyber-blue/30 rounded-[8px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue/50"
            >
              <option value="all">All Weights</option>
              <option value="0-0.5">0 - 0.5 kg</option>
              <option value="0.5-1">0.5 - 1 kg</option>
              <option value="1-2">1 - 2 kg</option>
              <option value="2-5">2 - 5 kg</option>
              <option value="5-10">5+ kg</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 bg-cyber-dark border border-cyber-blue/30 rounded-[8px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue/50"
            >
              <option value="cost">Cost (Low to High)</option>
              <option value="weight">Weight Limit</option>
              <option value="country">Country</option>
            </select>
          </div>
        </div>
      </CyberCard>

      {/* Shipping Rates Table */}
      <CyberCard title={`Shipping Rates (${filteredData.length} results)`} glow>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-600">
                <th className="text-left p-3 text-gray-400">Carrier</th>
                <th className="text-left p-3 text-gray-400">Country</th>
                <th className="text-left p-3 text-gray-400">Weight Range</th>
                <th className="text-left p-3 text-gray-400">Shipping Cost</th>
                <th className="text-left p-3 text-gray-400">Dealing Fee</th>
                <th className="text-left p-3 text-gray-400">Extra Fee</th>
                <th className="text-left p-3 text-gray-400">Total</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.slice(0, 100).map((item: any, index: number) => {
                const shippingCost = item.shipping_cost || item.shippingCost || 0
                const dealingFee = item.dealing_fee || item.dealingFee || 0
                const extraFee = item.extra_fee || item.extraFee || 0
                const total = shippingCost + dealingFee + extraFee
                
                return (
                  <tr key={index} className="border-b border-gray-800 hover:bg-cyber-dark/20">
                    <td className="p-3">
                      <span className="px-2 py-1 bg-cyber-blue/20 text-cyber-blue rounded-[4px] text-xs uppercase">
                        {item.shipping_method || selectedCarrier}
                      </span>
                    </td>
                    <td className="p-3 text-gray-300">{item.country}</td>
                    <td className="p-3 text-gray-300">
                      {item.min_weight || item.minWeight || 0} - {item.max_weight || item.maxWeight || 0} kg
                    </td>
                    <td className="p-3 text-gray-300">${shippingCost.toFixed(2)}</td>
                    <td className="p-3 text-gray-300">${dealingFee.toFixed(2)}</td>
                    <td className="p-3 text-gray-300">${extraFee.toFixed(2)}</td>
                    <td className="p-3 font-semibold text-cyber-blue">${total.toFixed(2)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        
        {filteredData.length > 100 && (
          <div className="mt-4 text-center">
            <p className="text-sm text-gray-400">
              Showing first 100 results. Use filters to narrow down the search.
            </p>
          </div>
        )}

        {filteredData.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            No shipping rates found for the selected criteria.
          </div>
        )}
      </CyberCard>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <CyberCard variant="glass" glow>
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-cyber-blue/20 rounded-cyber-lg flex items-center justify-center">
              <Truck className="w-6 h-6 text-cyber-blue" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Total Rates</p>
              <p className="text-2xl font-bold text-white">{filteredData.length}</p>
            </div>
          </div>
        </CyberCard>

        <CyberCard variant="glass" glow>
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-green-500/20 rounded-cyber-lg flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Avg Cost</p>
              <p className="text-2xl font-bold text-white">
                ${filteredData.length > 0 ? (filteredData.reduce((sum: number, item: any) => 
                  sum + (item.shipping_cost || item.shippingCost || 0), 0) / filteredData.length).toFixed(2) : '0.00'}
              </p>
            </div>
          </div>
        </CyberCard>

        <CyberCard variant="glass" glow>
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-cyber-magenta/20 rounded-cyber-lg flex items-center justify-center">
              <Globe className="w-6 h-6 text-cyber-magenta" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Countries</p>
              <p className="text-2xl font-bold text-white">{countries.length}</p>
            </div>
          </div>
        </CyberCard>

        <CyberCard variant="glass" glow>
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-yellow-400/20 rounded-cyber-lg flex items-center justify-center">
              <Scale className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Max Weight</p>
              <p className="text-2xl font-bold text-white">
                {filteredData.length > 0 ? Math.max(...filteredData.map((item: any) => 
                  item.max_weight || item.maxWeight || 0)).toFixed(1) : '0'}kg
              </p>
            </div>
          </div>
        </CyberCard>
      </div>
    </div>
  )
} 