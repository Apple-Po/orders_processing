import { OrderRow } from '../types'

// Carrier code mapping for shipment number generation
const CARRIER_CODES = {
  // SF Express methods (actual method names from carrier data)
  'EXDCD': 'sd',
  'SF EXDCD': 'sd', // Keep backward compatibility
  'SF Express': 'sd', // Add direct carrier name mapping
  'SF e-packet': 'se',
  // Yun methods
  'Yun': 'y',
  'YUN': 'y', // Add uppercase variant
  'Yun Island': 'yi',
  'Yun A01': 'ya',
  // Other carriers
  'CP e-packet': 'e',
  'e-packet': 'e', // Raw method name from carrier data
  'China Post': 'e', // Add direct carrier name mapping
  'DHL': 'd',
  // 4PX methods
  '4PX': 'px'
} as const

type CarrierCode = typeof CARRIER_CODES[keyof typeof CARRIER_CODES]

interface PackageGroup {
  originalOrder: string
  originalOrderId?: string // Original order ID with full letters, used for mapping back
  items: OrderRow[]
  weight: number
  shippingMethod: string // Allow any string, will be validated in getCarrierCode
}

interface ShipmentNumberResult {
  shipmentNumber: string
  originalOrder: string
  packageSequence: number
  carrierCode: CarrierCode
  items: OrderRow[]
  weight: number
}

export class ShipmentNumberGenerator {
  /**
   * Processes the order number for shipment number generation:
   * 1. Removes split suffixes (-S1, -S2, etc)
   * 2. For parts with letters, keeps only the first letter
   */
  public processOrderNumber(orderNumber: string): string {
    // Step 1: Remove split suffixes
    const withoutSplit = orderNumber.replace(/-S\d+$/, '')

    // Step 2: Split by hyphens and process each part
    const parts = withoutSplit.split('-')
    
    // Step 3: For each part, if it has letters, keep only the first letter
    const processedParts = parts.map(part => {
      if (!/[a-zA-Z]/.test(part)) {
        return part // Keep numeric parts as is
      }
      // Keep only the first letter of alphabetic parts
      return part.replace(/[a-zA-Z]+/g, match => match[0].toUpperCase())
    })

    // Step 4: Join back with hyphens
    return processedParts.join('-')
  }

  /**
   * Gets the carrier code for a shipping method
   */
  private getCarrierCode(shippingMethod: string): CarrierCode {
    console.log(`🔍 ShipmentGenerator: Looking up carrier code for "${shippingMethod}"`)
    console.log(`🔍 Available CARRIER_CODES:`, Object.keys(CARRIER_CODES))
    
    const code = CARRIER_CODES[shippingMethod as keyof typeof CARRIER_CODES]
    if (!code) {
      console.error(`❌ ShipmentGenerator: Invalid shipping method "${shippingMethod}" - no carrier code found`)
      throw new Error(`Invalid shipping method: ${shippingMethod}`)
    }
    
    console.log(`✅ ShipmentGenerator: Found carrier code "${code}" for method "${shippingMethod}"`)
    return code
  }

  /**
   * Groups packages by processed order number
   */
  private groupPackagesByOrder(packages: PackageGroup[]): Map<string, PackageGroup[]> {
    const orderGroups = new Map<string, PackageGroup[]>()
    
    for (const pkg of packages) {
      const processedOrder = this.processOrderNumber(pkg.originalOrder)
      const existingGroup = orderGroups.get(processedOrder) || []
      existingGroup.push(pkg)
      orderGroups.set(processedOrder, existingGroup)
    }

    return orderGroups
  }

  /**
   * Generates shipment numbers for a set of packages
   */
  public generateShipmentNumbers(packages: PackageGroup[]): ShipmentNumberResult[] {
    const results: ShipmentNumberResult[] = []
    const orderGroups = this.groupPackagesByOrder(packages)

    // Convert Map entries to array for iteration
    const orderEntries = Array.from(orderGroups.entries())
    for (const [processedOrder, packages] of orderEntries) {
      // Sort packages by weight or creation sequence
      const sortedPackages = [...packages].sort((a, b) => b.weight - a.weight)

      // Generate shipment numbers for each package in the group
      sortedPackages.forEach((pkg, index) => {
        const packageSequence = index + 1
        const carrierCode = this.getCarrierCode(pkg.shippingMethod)
        const shipmentNumber = `${processedOrder}-${carrierCode}${packageSequence}`

        results.push({
          shipmentNumber,
          originalOrder: processedOrder,
          packageSequence,
          carrierCode,
          items: pkg.items,
          weight: pkg.weight
        })
      })
    }

    return results
  }

  /**
   * Validates generated shipment numbers for duplicates and format consistency
   */
  public validateShipmentNumbers(results: ShipmentNumberResult[]): string[] {
    const errors: string[] = []
    const seenShipmentNumbers = new Set<string>()

    for (const result of results) {
      // Check for duplicates
      if (seenShipmentNumbers.has(result.shipmentNumber)) {
        errors.push(`Duplicate shipment number found: ${result.shipmentNumber}`)
      }
      seenShipmentNumbers.add(result.shipmentNumber)

      // Validate format - allow flexible order number patterns
      const formatRegex = /^[\d\w-]+-(sd|se|y|yi|ya|e|d|px)\d+$/
      if (!formatRegex.test(result.shipmentNumber)) {
        errors.push(`Invalid shipment number format: ${result.shipmentNumber}`)
      }
    }

    return errors
  }
} 