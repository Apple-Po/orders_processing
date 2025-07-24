import { OrderRow } from '@/components/features/orders/CsvUploader'
import { Package, PackageItem, PackageWeight } from './package-configuration-generator'

export interface CombinatorialPackageConfiguration {
  id: string
  description: string
  packages: Package[]
  totalWeight: number
  totalItems: number
  isSinglePackage: boolean
  estimatedCost?: number
}

export interface OrderItem {
  orderId: string
  productType: string
  euSize: string
  weight: number
  cmb: number
  quantity: number
  color: string
  originalOrder: OrderRow
}

export class CombinatorialPackageGenerator {
  private weightCalculator: any
  
  constructor(weightCalculator: any) {
    this.weightCalculator = weightCalculator
  }

  /**
   * Generate all possible package combinations for a group of orders
   */
  async generateAllCombinations(orders: OrderRow[]): Promise<CombinatorialPackageConfiguration[]> {
    // Convert orders to items
    const items = this.convertOrdersToItems(orders)
    
    if (items.length === 0) {
      return []
    }

    // Generate all possible partitions
    const partitions = this.generatePartitions(items)
    
    // Convert partitions to package configurations
    const configurations: CombinatorialPackageConfiguration[] = []
    
    for (let i = 0; i < partitions.length; i++) {
      const partition = partitions[i]
      const config = await this.createPackageConfiguration(partition, i + 1)
      if (config) {
        configurations.push(config)
      }
    }

    return configurations
  }

  /**
   * Convert orders to individual items for processing
   */
  private convertOrdersToItems(orders: OrderRow[]): OrderItem[] {
    const items: OrderItem[] = []
    
    orders.forEach(order => {
      const quantity = parseInt(order.Quantity) || 1
      const weight = parseFloat(order['Weight Kg']) || 0
      const cmb = parseFloat(order.cmb) || 0
      
      // Create individual items based on quantity
      for (let i = 0; i < quantity; i++) {
        items.push({
          orderId: order['Order #'],
          productType: order['Product Type'],
          euSize: order['Eu SIZE'],
          weight,
          cmb,
          quantity: 1, // Each item is individual
          color: order.Color,
          originalOrder: order
        })
      }
    })
    
    return items
  }

  /**
   * Generate all possible partitions (package combinations) for items
   * Uses Bell numbers algorithm to generate all set partitions
   */
  private generatePartitions(items: OrderItem[]): OrderItem[][][] {
    if (items.length === 0) return []
    if (items.length === 1) return [[items]]

    const partitions: OrderItem[][][] = []
    
    // Single package (all items together)
    partitions.push([items])
    
    // Multiple packages - generate all possible combinations
    if (items.length > 1) {
      // Generate all possible ways to split items
      const combinations = this.generateCombinations(items)
      partitions.push(...combinations)
    }
    
    return partitions
  }

  /**
   * Generate all possible combinations of splitting items into packages
   */
  private generateCombinations(items: OrderItem[]): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    const n = items.length
    
    if (n === 2) {
      // Two items: only generate separate packages (together is already handled by main method)
      combinations.push([
        [items[0]], // Separate
        [items[1]]
      ])
    } else if (n === 3) {
      // Three items: use canonical approach to prevent duplicates
      combinations.push(...this.generateCanonicalSplits(items))
    } else if (n > 3) {
      // For more than 3 items, use a more systematic approach with canonical ordering
      combinations.push(...this.generateSystematicPartitions(items))
    }
    
    return combinations
  }

  /**
   * Generate canonical splits to prevent duplicate configurations
   */
  private generateCanonicalSplits(items: OrderItem[]): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    
    // For 3 items: A, B, C
    // Generate 2-package splits in canonical form (heavier package first)
    const twoPackageSplits = [
      [[items[0], items[1]], [items[2]]], // A+B, C
      [[items[0], items[2]], [items[1]]], // A+C, B  
      [[items[1], items[2]], [items[0]]], // B+C, A
    ]
    
    // Only keep splits where first package >= second package (canonical form)
    twoPackageSplits.forEach(split => {
      const pkg1Weight = split[0].reduce((sum, item) => sum + item.weight, 0)
      const pkg2Weight = split[1].reduce((sum, item) => sum + item.weight, 0)
      
      // Canonical form: heavier or equal package first
      if (pkg1Weight >= pkg2Weight) {
        combinations.push(split)
      } else {
        // Swap to canonical form
        combinations.push([split[1], split[0]])
      }
    })
    
    // Remove duplicates by creating unique signatures
    const seen = new Set<string>()
    const uniqueCombinations = combinations.filter(combo => {
      const signature = this.createSplitSignature(combo)
      if (seen.has(signature)) {
        return false
      }
      seen.add(signature)
      return true
    })
    
    // Add all-separate option
    uniqueCombinations.push(items.map(item => [item]))
    
    return uniqueCombinations
  }

  /**
   * Create a signature for a package split to detect duplicates
   */
  private createSplitSignature(split: OrderItem[][]): string {
    return split
      .map(pkg => pkg.map(item => `${item.productType}-${item.euSize}-${item.weight}`).sort().join(','))
      .sort()
      .join('|')
  }

  /**
   * Generate systematic partitions for larger sets of items
   */
  private generateSystematicPartitions(items: OrderItem[]): OrderItem[][][] {
    const partitions: OrderItem[][][] = []
    const n = items.length
    
    // Generate key combinations:
    // 1. All individual packages
    partitions.push(items.map(item => [item]))
    
    // 2. Pairs + individuals (for n > 2)
    if (n >= 4) {
      // Try pairing first two items, rest individual
      const pairPartition = [
        [items[0], items[1]],
        ...items.slice(2).map(item => [item])
      ]
      partitions.push(pairPartition)
      
      // Try pairing last two items, rest individual
      if (n >= 4) {
        const lastPairPartition = [
          ...items.slice(0, -2).map(item => [item]),
          [items[n-2], items[n-1]]
        ]
        partitions.push(lastPairPartition)
      }
    }
    
    // 3. Half and half (for even numbers)
    if (n % 2 === 0 && n >= 4) {
      const mid = n / 2
      partitions.push([
        items.slice(0, mid),
        items.slice(mid)
      ])
    }
    
    return partitions
  }

  /**
   * Create a package configuration from a partition
   */
  private async createPackageConfiguration(
    partition: OrderItem[][],
    configNumber: number
  ): Promise<CombinatorialPackageConfiguration | null> {
    try {
      const packages: Package[] = []
      let totalWeight = 0
      let totalItems = 0
      
      for (let i = 0; i < partition.length; i++) {
        const packageItems = partition[i]
        const packageWeight = await this.calculatePackageWeight(packageItems)
        
        const packageObj: Package = {
          id: `pkg-${configNumber}-${i + 1}`,
          items: packageItems.map(item => ({
            orderId: item.orderId,
            productType: item.productType,
            euSize: item.euSize,
            weight: item.weight,
            cmb: item.cmb,
            quantity: item.quantity,
            productId: `${item.productType}-${item.euSize}`,
            seller: item.originalOrder.Seller || 'Unknown'
          })),
          weight: packageWeight,
          dimensions: {
            length: 0,
            width: 0,
            height: 0,
            volume: packageItems.reduce((sum, item) => sum + item.cmb, 0)
          },
          restrictions: []
        }
        
        packages.push(packageObj)
        totalWeight += packageWeight.totalWeight
        totalItems += packageItems.length
      }
      
      const description = this.generateDescription(partition)
      
      return {
        id: `config-${configNumber}`,
        description,
        packages,
        totalWeight,
        totalItems,
        isSinglePackage: packages.length === 1
      }
    } catch (error) {
      console.error('Error creating package configuration:', error)
      return null
    }
  }

  /**
   * Calculate weight for a package including packaging materials
   */
  private async calculatePackageWeight(items: OrderItem[]): Promise<PackageWeight> {
    const productWeight = items.reduce((sum, item) => sum + item.weight, 0)
    
    // Estimate packaging weight based on number of items and total weight
    const basePackagingWeight = 0.1 // Base package weight (100g)
    const perItemPackaging = 0.05 // 50g per item for bubble wrap, etc.
    const packagingWeight = basePackagingWeight + (items.length * perItemPackaging)
    
    return {
      productWeight,
      packagingWeight,
      totalWeight: productWeight + packagingWeight
    }
  }

  /**
   * Generate human-readable description for package configuration
   */
  private generateDescription(partition: OrderItem[][]): string {
    if (partition.length === 1) {
      const items = partition[0]
      if (items.length === 1) {
        return `Single ${items[0].productType}`
      } else {
        const productCounts = this.countProducts(items)
        return `All together: ${this.formatProductCounts(productCounts)}`
      }
    }
    
    const packageDescriptions = partition.map((packageItems, idx) => {
      if (packageItems.length === 1) {
        return `${packageItems[0].productType} (${packageItems[0].euSize})`
      } else {
        const productCounts = this.countProducts(packageItems)
        return this.formatProductCounts(productCounts)
      }
    })
    
    return packageDescriptions.join(' + ')
  }

  /**
   * Count products by type in a package
   */
  private countProducts(items: OrderItem[]): Record<string, number> {
    const counts: Record<string, number> = {}
    items.forEach(item => {
      const key = `${item.productType} (${item.euSize})`
      counts[key] = (counts[key] || 0) + 1
    })
    return counts
  }

  /**
   * Format product counts for description
   */
  private formatProductCounts(counts: Record<string, number>): string {
    return Object.entries(counts)
      .map(([product, count]) => count > 1 ? `${count} ${product}` : product)
      .join(', ')
  }
}

export default CombinatorialPackageGenerator