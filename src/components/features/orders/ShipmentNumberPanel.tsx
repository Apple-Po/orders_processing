import { useState, useCallback } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
import { ShipmentNumberGenerator } from '@/lib/shipment-number-generator'
import { OrderRow } from '@/types'
import { OptimizationResult, OptimizedConfiguration } from '@/lib/cost-optimization-engine'

// Map shipping methods to carrier codes
const SHIPPING_METHOD_MAP = {
  'SF EXDCD': 'SF EXDCD',
  'EXDCD': 'SF EXDCD',  // Add this mapping for actual method name
  'SF e-packet': 'SF e-packet',
  'Yun': 'Yun',
  'Yun Island': 'Yun Island',
  'Yun A01': 'Yun A01',
  'CP e-packet': 'CP e-packet',
  'DHL': 'DHL'
} as const

type ShippingMethod = keyof typeof SHIPPING_METHOD_MAP

interface ShipmentNumberPanelProps {
  optimizationResults: OptimizationResult[]
  onShipmentNumbersGenerated: (shipmentNumbers: any[]) => void
  isProcessing?: boolean
}

export default function ShipmentNumberPanel({
  optimizationResults,
  onShipmentNumbersGenerated,
  isProcessing = false
}: ShipmentNumberPanelProps) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [shipmentNumbers, setShipmentNumbers] = useState<any[]>([])
  const [errors, setErrors] = useState<string[]>([])

  const generateShipmentNumbers = useCallback(async () => {
    if (!optimizationResults.length || isGenerating) return

    setIsGenerating(true)
    setErrors([])

    try {
      const generator = new ShipmentNumberGenerator()
      
      // Convert optimization results to package groups
      const packageGroups = optimizationResults.flatMap(result => {
        const { orderId, optimalConfiguration, originalOrders } = result
        if (!optimalConfiguration) return []

        return optimalConfiguration.packages.map(pkg => {
          // Get the shipping method from the selected shipping option
          const shippingMethod = pkg.selectedShipping?.method
          if (!shippingMethod || !(shippingMethod in SHIPPING_METHOD_MAP)) {
            throw new Error(`Invalid shipping method: ${shippingMethod}`)
          }

          return {
            originalOrder: orderId,
            items: originalOrders,
            weight: pkg.weight.totalWeight,
            shippingMethod: shippingMethod as ShippingMethod
          }
        })
      })

      // Generate shipment numbers
      const results = generator.generateShipmentNumbers(packageGroups)
      
      // Validate the generated numbers
      const validationErrors = generator.validateShipmentNumbers(results)
      if (validationErrors.length > 0) {
        setErrors(validationErrors)
      }

      setShipmentNumbers(results)
      onShipmentNumbersGenerated(results)

    } catch (error) {
      console.error('Failed to generate shipment numbers:', error)
      setErrors([error instanceof Error ? error.message : 'Unknown error occurred'])
    } finally {
      setIsGenerating(false)
    }
  }, [optimizationResults, onShipmentNumbersGenerated])

  return (
    <div className="space-y-6">
      {/* Shipment Number Generation Control */}
      <CyberCard title="Shipment Number Generation">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">Ready to Generate</h3>
              <p className="text-gray-400">
                {optimizationResults.length} orders ready for shipment number generation
              </p>
            </div>
            <CyberButton
              onClick={generateShipmentNumbers}
              disabled={!optimizationResults.length || isGenerating || isProcessing}
              className="px-8 py-3"
            >
              {isGenerating ? (
                <div className="flex items-center gap-2">
                  <CyberSpinner size="sm" />
                  <span>GENERATING...</span>
                </div>
              ) : (
                'GENERATE SHIPMENT #s'
              )}
            </CyberButton>
          </div>

          {(!optimizationResults.length || isProcessing) && (
            <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-[12px] p-4">
              <p className="text-yellow-400 text-sm">
                {!optimizationResults.length ? '⚠️ Please complete package optimization first' : '⚠️ Processing in progress...'}
              </p>
            </div>
          )}
        </div>
      </CyberCard>

      {/* Results Display */}
      {shipmentNumbers.length > 0 && (
        <CyberCard title="Generated Shipment Numbers">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {shipmentNumbers.map((result, index) => (
                <div key={index} className="bg-gray-800/50 rounded-[12px] p-4 border border-gray-700/50">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Original Order:</span>
                      <span className="font-mono text-cyber-blue">{result.originalOrder}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Shipment #:</span>
                      <span className="font-mono text-cyber-magenta">{result.shipmentNumber}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Package:</span>
                      <span className="font-mono text-cyan-400">{result.packageSequence} of {shipmentNumbers.filter(r => r.originalOrder === result.originalOrder).length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Weight:</span>
                      <span className="font-mono text-green-400">{result.weight.toFixed(2)} kg</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CyberCard>
      )}

      {/* Errors Display */}
      {errors.length > 0 && (
        <CyberCard title="Generation Errors">
          <div className="space-y-3">
            {errors.map((error, index) => (
              <div key={index} className="bg-red-900/20 border border-red-500/30 rounded-[12px] p-4">
                <p className="text-red-400">{error}</p>
              </div>
            ))}
          </div>
        </CyberCard>
      )}
    </div>
  )
} 