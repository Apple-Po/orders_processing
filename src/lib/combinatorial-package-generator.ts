import { OrderRow } from '@/components/features/orders/CsvUploader'
import { Package } from './package-configuration-generator'
import { PackageWeightResult } from './package-weight-calculator'
import { productsService } from './storage/products'

interface PackageWeight {
  productWeight: number
  packagingWeight: number
  totalWeight: number
}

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
  private packageInserts: Set<string> = new Set() // Track orders with package inserts

  constructor(weightCalculator: any) {
    this.weightCalculator = weightCalculator
  }

  /**
   * Generate all possible package combinations for a group of orders
   */
  async generateAllCombinations(orders: OrderRow[]): Promise<CombinatorialPackageConfiguration[]> {
    // Clear package inserts from previous runs
    this.packageInserts.clear()
    
    // Convert orders to items
    const items = await this.convertOrdersToItems(orders)
    
    if (items.length === 0) {
      return []
    }

    // Generate all possible partitions
    const partitions = this.generatePartitions(items)
    
    // Convert partitions to package configurations
    const configurations: CombinatorialPackageConfiguration[] = []
    const seenSignatures = new Set<string>()
    
    console.log(`🔍 [DEDUP DEBUG] Processing ${partitions.length} partitions for deduplication`)
    
    for (let i = 0; i < partitions.length; i++) {
      const partition = partitions[i]
      
      // Create canonical form of partition for deduplication
      const canonicalPartition = this.createCanonicalPartition(partition)
      const signature = this.createPartitionSignature(canonicalPartition)
      
      console.log(`🔍 [DEDUP DEBUG] Partition ${i + 1}: signature = "${signature}"`)
      
      // Skip if we've already seen this configuration
      if (seenSignatures.has(signature)) {
        console.log(`🔍 [DEDUP DEBUG] ❌ Partition ${i + 1} SKIPPED - duplicate signature`)
        continue
      }
      
      seenSignatures.add(signature)
      console.log(`🔍 [DEDUP DEBUG] ✅ Partition ${i + 1} signature accepted`)
      
      const config = await this.createPackageConfiguration(canonicalPartition, configurations.length + 1)
      if (config) {
        configurations.push(config)
        console.log(`🔍 [DEDUP DEBUG] ✅ Configuration ${configurations.length} created successfully`)
      } else {
        console.log(`🔍 [DEDUP DEBUG] ❌ Configuration creation failed for partition ${i + 1}`)
      }
    }
    
    console.log(`🔍 [DEDUP DEBUG] Final result: ${configurations.length} unique configurations generated`)
    
    // Enhanced logging to show what configurations were actually created
    if (configurations.length > 0) {
      console.log(`✅ [CONFIG DEBUG] Successfully generated ${configurations.length} configurations:`)
      configurations.forEach((config, index) => {
        console.log(`   ${index + 1}. ${config.description} (${config.packages.length} packages, ${config.totalWeight}kg total)`)
        config.packages.forEach((pkg, pkgIndex) => {
          console.log(`      Package ${pkgIndex + 1}: ${pkg.items.length} items, ${pkg.weight.totalWeight}kg`)
        })
      })
    } else {
      console.warn(`❌ [CONFIG DEBUG] No configurations generated! Check partition creation and validation logic.`)
      console.log(`🔧 [CONFIG DEBUG] Original items:`, items.map(i => `${i.productType}(${i.euSize})`))
      console.log(`🔧 [CONFIG DEBUG] Total partitions created: ${partitions.length}`)
    }

    return configurations
  }

  /**
   * Convert orders to individual items for processing
   * Separates Stickers as package inserts from regular products
   */
  private async convertOrdersToItems(orders: OrderRow[]): Promise<OrderItem[]> {
    const items: OrderItem[] = []
    
    // First pass: identify orders with Stickers (package inserts)
    const orderGroups = new Map<string, OrderRow[]>()
    orders.forEach(order => {
      const baseOrderId = order['Order #'].replace(/-S\d+$/, '') // Remove split suffixes
      if (!orderGroups.has(baseOrderId)) {
        orderGroups.set(baseOrderId, [])
      }
      orderGroups.get(baseOrderId)!.push(order)
    })
    
    // Check each order group for Stickers
    orderGroups.forEach((groupOrders, baseOrderId) => {
      const hasStickers = groupOrders.some(order => order['Product Type'] === 'Stickers')
      if (hasStickers) {
        this.packageInserts.add(baseOrderId)
        console.log(`🔍 [DEBUG] Order group ${baseOrderId} has package inserts (Stickers)`)
      }
    })
    
    // Second pass: convert non-Sticker orders to items
    for (const order of orders) {
      // Skip Stickers - they become package inserts, not separate items
      if (order['Product Type'] === 'Stickers') {
        console.log(`🔍 [DEBUG] Skipping Stickers order ${order['Order #']} - will be added as package insert`)
        continue
      }
      
      const quantity = parseInt(order.Quantity) || 1
      const cmb = parseFloat(order.cmb || '0') || 0
      
      // Get weight from Product Database instead of CSV
      let weight = 0
      try {
        // First, normalize the product type using the product type mappings
        let normalizedProductType = order['Product Type']
        
        // Apply product type mappings (e.g., "Classicvibecap" → "Classiccaps")
        // Simple hardcoded mappings for common cases - could be expanded
        const productTypeMappings: { [key: string]: string } = {
          'Classicvibecap': 'Classiccaps',
          // Add more mappings as needed
        }
        
        if (productTypeMappings[order['Product Type']]) {
          normalizedProductType = productTypeMappings[order['Product Type']]
          console.log(`🔄 [PackageGen] Mapped product type: "${order['Product Type']}" → "${normalizedProductType}"`)
        }
        
        // Normalize the size (database uses "One size" not "One Size")
        let normalizedSize = order['Eu SIZE']
        if (order['Eu SIZE'] === 'One Size') {
          normalizedSize = 'One size'
          console.log(`🔄 [PackageGen] Normalized size: "${order['Eu SIZE']}" → "${normalizedSize}"`)
        }
        
        // Create product ID from normalized product type and size
        const productId = `${normalizedProductType}${normalizedSize}`
        console.log(`🔍 [PackageGen] Looking up product: "${productId}" (original: "${order['Product Type']}${order['Eu SIZE']}")`)
        
        const product = await productsService.getProduct(productId)
        if (product && product.weight) {
          weight = product.weight // Use Product Database weight in kg
          console.log(`✅ [PackageGen] Found product ${productId}: ${product.weight}kg`)
        } else {
          console.warn(`❌ [PackageGen] Product not found in database: "${productId}", trying variations...`)
          
          // Try comprehensive variations
          const variations = [
            // Original combinations
            `${order['Product Type']}${order['Eu SIZE']}`,
            `${order['Product Type']}${normalizedSize}`,
            `${normalizedProductType}${order['Eu SIZE']}`,
            `${normalizedProductType}${normalizedSize}`,
            // Case variations
            `${order['Product Type'].toLowerCase()}${order['Eu SIZE']}`,
            `${order['Product Type'].toLowerCase()}${normalizedSize}`,
            `${normalizedProductType.toLowerCase()}${order['Eu SIZE']}`,
            `${normalizedProductType.toLowerCase()}${normalizedSize}`,
            // Title case variations
            `${order['Product Type'].charAt(0).toUpperCase() + order['Product Type'].slice(1).toLowerCase()}${order['Eu SIZE']}`,
            `${order['Product Type'].charAt(0).toUpperCase() + order['Product Type'].slice(1).toLowerCase()}${normalizedSize}`,
            `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${order['Eu SIZE']}`,
            `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${normalizedSize}`
          ]
          
          for (const variation of variations) {
            if (variation === productId) continue // Skip the one we already tried
            
            const testProduct = await productsService.getProduct(variation)
            if (testProduct && testProduct.weight) {
              console.log(`💡 [PackageGen] Found alternative: "${variation}" with weight ${testProduct.weight}kg`)
              weight = testProduct.weight
              break
            }
          }
          
          if (weight === 0) {
            console.error(`❌ [PackageGen] All variations failed for "${order['Product Type']}" + "${order['Eu SIZE']}", using CSV weight`)
            // Fallback to CSV weight if product not found
            weight = parseFloat(order['Weight Kg']) || 0
          }
        }
      } catch (error) {
        console.error(`Error getting product weight for ${order['Product Type']} size ${order['Eu SIZE']}:`, error)
        // Fallback to CSV weight on error
        weight = parseFloat(order['Weight Kg']) || 0
      }
      
      // Create individual items based on quantity
      for (let i = 0; i < quantity; i++) {
        items.push({
          orderId: order['Order #'],
          productType: order['Product Type'],
          euSize: order['Eu SIZE'],
          weight,
          cmb,
          quantity: 1, // Each item is individual
          color: order.Color || '',
          originalOrder: order
        })
      }
    }
    
    return items
  }

  /**
   * Generate all possible partitions (package combinations) for items
   * Respects quantity per package constraints from product database
   */
  private generatePartitions(items: OrderItem[]): OrderItem[][][] {
    if (items.length === 0) return []
    if (items.length === 1) return [[items]]

    console.log(`🔍 [PARTITION DEBUG] Generating partitions for ${items.length} items:`, 
      items.map(i => `${i.productType}(${i.euSize}) - OrderID: ${i.orderId}`))

    const partitions: OrderItem[][][] = []
    
    // Check if single package is valid (respects quantity constraints)
    const singlePackageValid = this.isValidPackageConfiguration([items])
    console.log(`🔍 [PARTITION DEBUG] Single package valid: ${singlePackageValid}`)
    console.log(`🔍 [PARTITION DEBUG] Single package validation details:`, {
      itemCount: items.length,
      products: items.map(i => ({ type: i.productType, size: i.euSize, orderId: i.orderId }))
    })
    
    if (singlePackageValid) {
      partitions.push([items])
      console.log(`🔍 [PARTITION DEBUG] ✅ Added single package configuration`)
    } else {
      console.log(`🔍 [PARTITION DEBUG] ❌ Single package configuration REJECTED`)
    }
    
    // Generate constraint-aware combinations
    const validCombinations = this.generateConstraintAwareCombinations(items)
    console.log(`🔍 [PARTITION DEBUG] Generated ${validCombinations.length} additional combinations`)
    
    partitions.push(...validCombinations)
    
    console.log(`🔍 [PARTITION DEBUG] Total partitions generated: ${partitions.length}`)
    partitions.forEach((partition, idx) => {
      console.log(`🔍 [PARTITION DEBUG] Config ${idx + 1}: ${partition.length} packages - ${partition.map(pkg => pkg.length + ' items').join(', ')}`)
    })
    
    return partitions
  }

  /**
   * Generate constraint-aware combinations that respect quantity per package limits
   */
  private generateConstraintAwareCombinations(items: OrderItem[]): OrderItem[][][] {
    console.log(`🔍 [CONSTRAINT DEBUG] Analyzing constraints for ${items.length} items`)
    
    const combinations: OrderItem[][][] = []
    
    // Group items by product type and size to check constraints
    const productGroups = this.groupItemsByProduct(items)
    console.log(`🔍 [CONSTRAINT DEBUG] Product groups:`, 
      Array.from(productGroups.entries()).map(([key, items]) => `${key}: ${items.length} items`))
    
    // Find products that exceed quantity limits and must be split
    const mustSplitProducts = new Set<string>()
    for (const [productKey, productItems] of Array.from(productGroups.entries())) {
      const maxPerPackage = this.getMaxQuantityPerPackage(productItems[0])
      console.log(`🔍 [CONSTRAINT DEBUG] ${productKey}: ${productItems.length} items, max per package: ${maxPerPackage}`)
      
      if (productItems.length > maxPerPackage) {
        mustSplitProducts.add(productKey)
        console.log(`🔍 [CONSTRAINT DEBUG] ${productKey} must be split (${productItems.length} > ${maxPerPackage})`)
      }
    }
    
    console.log(`🔍 [CONSTRAINT DEBUG] Products that must split: ${mustSplitProducts.size}`)
    
    if (mustSplitProducts.size === 0) {
      // No constraints violated, use original logic
      console.log(`🔍 [CONSTRAINT DEBUG] No constraints violated, using generateCombinations`)
      return this.generateCombinations(items)
    }
    
    // Generate combinations that respect quantity constraints
    console.log(`🔍 [CONSTRAINT DEBUG] Using constrained generation logic`)
    return this.generateValidConstraintCombinations(items, productGroups, mustSplitProducts)
  }

  /**
   * Generate all possible combinations of splitting items into packages (legacy method)
   */
  private generateCombinations(items: OrderItem[]): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    const n = items.length
    
    console.log(`🔍 [COMBINATIONS DEBUG] Generating combinations for ${n} items`)
    
    if (n === 2) {
      // Two items: only generate separate packages (together is already handled by main method)
      console.log(`🔍 [COMBINATIONS DEBUG] Two items: generating separate packages only`)
      combinations.push([
        [items[0]], // Separate
        [items[1]]
      ])
      console.log(`🔍 [COMBINATIONS DEBUG] Generated ${combinations.length} configurations for 2 items`)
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
    
    // Check if all items are identical (same product type, size, weight)
    const areAllItemsIdentical = this.areAllItemsIdentical(items)
    
    if (areAllItemsIdentical && items.length === 3) {
      // For 3 identical items, generate meaningful quantity distributions
      return this.generateIdenticalItemCombinations(items)
    }
    
    // For 3 items: A, B, C (non-identical case)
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
   * Check if all items are identical (same product type, size, weight)
   */
  private areAllItemsIdentical(items: OrderItem[]): boolean {
    if (items.length <= 1) return true
    
    const first = items[0]
    return items.every(item => 
      item.productType === first.productType &&
      item.euSize === first.euSize &&
      item.weight === first.weight
    )
  }

  /**
   * Generate combinations for identical items based on quantity distributions
   */
  private generateIdenticalItemCombinations(items: OrderItem[]): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    const n = items.length
    
    // Use integer partition approach to generate unique distributions
    const partitions = this.generateValidIntegerPartitions(n, this.getMaxQuantityPerPackage(items[0]))
    
    // Convert each partition to actual item distributions
    partitions.forEach(partition => {
      let itemIndex = 0
      const configuration: OrderItem[][] = []
      
      partition.forEach(groupSize => {
        const group: OrderItem[] = []
        for (let i = 0; i < groupSize; i++) {
          group.push(items[itemIndex++])
        }
        configuration.push(group)
      })
      
      combinations.push(configuration)
    })
    
    return combinations
  }

  /**
   * Create a signature for a package split to detect duplicates
   * Now includes quantity information to handle identical items properly
   */
  private createSplitSignature(split: OrderItem[][]): string {
    // For identical items, we need to include quantity distribution in the signature
    const packageSignatures = split
      .map(pkg => {
        // Group identical items and count them
        const itemCounts = new Map<string, number>()
        pkg.forEach(item => {
          const itemKey = `${item.productType}-${item.euSize}-${item.weight}`
          itemCounts.set(itemKey, (itemCounts.get(itemKey) || 0) + 1)
        })
        
        // Create signature with quantities: "productType-size-weight:count"
        return Array.from(itemCounts.entries())
          .map(([itemKey, count]) => `${itemKey}:${count}`)
          .sort()
          .join(',')
      })
      .sort() // Sort packages to ensure consistent ordering
    
    // Include the package count distribution for additional uniqueness
    const packageSizes = split.map(pkg => pkg.length).sort()
    const distributionSignature = packageSizes.join('-')
    
    return `${packageSignatures.join('|')}[${distributionSignature}]`
  }

  /**
   * Generate systematic partitions for larger sets of items
   */
  private generateSystematicPartitions(items: OrderItem[]): OrderItem[][][] {
    const partitions: OrderItem[][][] = []
    const n = items.length
    
    // Check if all items are identical
    const areAllItemsIdentical = this.areAllItemsIdentical(items)
    
    if (areAllItemsIdentical) {
      // For identical items, use quantity-based combinations
      return this.generateIdenticalItemCombinations(items)
    }
    
    // Generate key combinations for non-identical items:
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
    
    // 4. All together (single package)
    partitions.push([items])
    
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
      // Validate that this configuration respects quantity constraints
      if (!this.isValidPackageConfiguration(partition)) {
        return null // Reject invalid configurations
      }

      const packages: Package[] = []
      let totalWeight = 0
      let totalItems = 0
      
      for (let i = 0; i < partition.length; i++) {
        const packageItems = partition[i]
        
        // Check if any items in this package have package inserts (Stickers)
        const hasPackageInsert = packageItems.some(item => {
          const baseOrderId = item.orderId.replace(/-S\d+$/, '')
          return this.packageInserts.has(baseOrderId)
        })
        
        const packageWeight = await this.calculatePackageWeightWithInserts(packageItems, hasPackageInsert)
        
        const packageObj: Package = {
          id: `pkg-${configNumber}-${i + 1}`,
          items: packageItems.map(item => ({
            order: item.originalOrder,
            product: {
              id: `${item.productType}${item.euSize}`,
              product_type: item.productType,
              size: item.euSize,
              weight: item.weight,
              air_bubble_bag_size: null,
              string_bag_size: null,
              qty_per_package: this.getMaxQuantityPerPackage(item),
              chinese_name: '',
              hs_code: ''
            },
            quantity: item.quantity,
            // Add flat properties for UI compatibility
            productType: item.productType,
            euSize: item.euSize,
            weight: item.weight,
            orderId: item.orderId
          })),
          weight: {
            productWeight: packageWeight.productWeight,
            packagingWeight: packageWeight.packagingWeight,
            stringBagWeight: 0,
            airBubbleBagWeight: 0,
            packageInsertWeight: hasPackageInsert ? 0.05 : 0, // 50g for package insert (Stickers)
            totalWeight: packageWeight.totalWeight,
            breakdown: {
              items: [],
              packageInsert: hasPackageInsert
            }
          } as PackageWeightResult,
          canShip: true,
          errors: []
        }
        
        if (hasPackageInsert) {
          console.log(`🔍 [DEBUG] Package ${packageObj.id} includes package insert (Stickers) - added 50g`)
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
   * Calculate weight for a package including packaging materials and package inserts
   */
  private async calculatePackageWeightWithInserts(items: OrderItem[], hasPackageInsert: boolean): Promise<PackageWeight> {
    const productWeight = items.reduce((sum, item) => sum + item.weight, 0)
    
    // Estimate packaging weight based on number of items and total weight
    const basePackagingWeight = 0.1 // Base package weight (100g)
    const perItemPackaging = 0.05 // 50g per item for bubble wrap, etc.
    const packagingWeight = basePackagingWeight + (items.length * perItemPackaging)
    
    // Add package insert weight (Stickers = 50g)
    const packageInsertWeight = hasPackageInsert ? 0.05 : 0
    
    return {
      productWeight,
      packagingWeight,
      totalWeight: productWeight + packagingWeight + packageInsertWeight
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

  /**
   * Check if a package configuration is valid (respects quantity constraints)
   */
  private isValidPackageConfiguration(packages: OrderItem[][]): boolean {
    for (const packageItems of packages) {
      if (!this.isValidPackage(packageItems)) {
        return false
      }
    }
    return true
  }

  /**
   * Check if a single package is valid (respects quantity constraints)
   */
  private isValidPackage(packageItems: OrderItem[]): boolean {
    if (packageItems.length === 0) return true
    
    const productGroups = this.groupItemsByProduct(packageItems)
    
    // Check: Each product type must not exceed its own limit
    for (const [productKey, items] of Array.from(productGroups.entries())) {
      const maxPerPackage = this.getMaxQuantityPerPackage(items[0])
      if (items.length > maxPerPackage) {
        return false
      }
    }
    
    // For mixed product packages, we only enforce individual product limits
    // Total package size constraint is removed to allow reasonable mixed packages
    // (e.g., 1 sticker + 2 boots should be valid even if stickers have lower limits)
    
    return true
  }

  /**
   * Group items by product type and size
   */
  private groupItemsByProduct(items: OrderItem[]): Map<string, OrderItem[]> {
    const groups = new Map<string, OrderItem[]>()
    
    items.forEach(item => {
      const key = `${item.productType}-${item.euSize}`
      if (!groups.has(key)) {
        groups.set(key, [])
      }
      groups.get(key)!.push(item)
    })
    
    return groups
  }

  /**
   * Get maximum quantity per package for a product
   */
  private getMaxQuantityPerPackage(item: OrderItem): number {
    if (this.weightCalculator && this.weightCalculator.getMaxQuantityPerPackage) {
      return this.weightCalculator.getMaxQuantityPerPackage(item.productType, item.euSize)
    }
    return 4 // Default fallback
  }

  /**
   * Generate valid combinations that respect quantity constraints
   */
  private generateValidConstraintCombinations(
    items: OrderItem[], 
    productGroups: Map<string, OrderItem[]>, 
    mustSplitProducts: Set<string>
  ): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    
    // Simple approach: Generate key configurations that respect constraints
    combinations.push(...this.generateSimpleMixedProductCombinations(items, productGroups, mustSplitProducts))
    
    return combinations
  }

  /**
   * Generate simple mixed product combinations that respect quantity constraints
   */
  private generateSimpleMixedProductCombinations(
    items: OrderItem[],
    productGroups: Map<string, OrderItem[]>,
    mustSplitProducts: Set<string>
  ): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    
    // Separate constrained and unconstrained products
    const constrainedProducts: [string, OrderItem[]][] = []
    const unconstrainedItems: OrderItem[] = []
    
    for (const [productKey, productItems] of Array.from(productGroups.entries())) {
      if (mustSplitProducts.has(productKey)) {
        constrainedProducts.push([productKey, productItems])
      } else {
        unconstrainedItems.push(...productItems)
      }
    }
    
    if (constrainedProducts.length === 0) {
      // No constrained products, use original logic
      return this.generateCombinations(items)
    }
    
    // Generate all valid ways to partition each constrained product
    const constrainedPartitions = this.generateConstrainedProductPartitions(constrainedProducts)
    
    // For each combination of constrained partitions, distribute unconstrained items
    for (const constrainedPartition of constrainedPartitions) {
      if (unconstrainedItems.length === 0) {
        // Only constrained products
        combinations.push(constrainedPartition)
      } else {
        // Generate all ways to distribute unconstrained items across this partition
        const distributedCombinations = this.distributeUnconstrainedItems(constrainedPartition, unconstrainedItems)
        combinations.push(...distributedCombinations)
      }
    }
    
    return combinations
  }

  /**
   * Generate all valid ways to partition constrained products
   */
  private generateConstrainedProductPartitions(constrainedProducts: [string, OrderItem[]][]): OrderItem[][][] {
    if (constrainedProducts.length === 0) return [[]]
    
    // For now, handle single constrained product case (most common)
    // This can be extended to handle multiple constrained products later
    if (constrainedProducts.length === 1) {
      const [productKey, items] = constrainedProducts[0]
      const maxPerPackage = this.getMaxQuantityPerPackage(items[0])
      return this.generateAllValidPartitions(items, maxPerPackage)
    }
    
    // For multiple constrained products, generate Cartesian product of their partitions
    return this.generateMultipleConstrainedProductPartitions(constrainedProducts)
  }
  
  /**
   * Generate all valid ways to partition a single product type respecting quantity constraints
   */
  private generateAllValidPartitions(items: OrderItem[], maxPerPackage: number): OrderItem[][][] {
    const partitions: OrderItem[][][] = []
    const n = items.length
    
    if (n <= maxPerPackage) {
      // Can fit in single package
      partitions.push([items])
    }
    
    // Generate all valid integer partitions of n with each part <= maxPerPackage
    const validPartitionSizes = this.generateValidIntegerPartitions(n, maxPerPackage)
    
    for (const partitionSizes of validPartitionSizes) {
      if (partitionSizes.length === 1 && partitionSizes[0] === n) {
        continue // Skip single package case, already added above
      }
      
      // Convert partition sizes to actual item partitions
      const itemPartition: OrderItem[][] = []
      let itemIndex = 0
      
      for (const size of partitionSizes) {
        itemPartition.push(items.slice(itemIndex, itemIndex + size))
        itemIndex += size
      }
      
      partitions.push(itemPartition)
    }
    
    return partitions
  }
  
  /**
   * Generate all valid integer partitions of n where each part is <= maxValue
   */
  private generateValidIntegerPartitions(n: number, maxValue: number): number[][] {
    const partitions: number[][] = []
    
    const generatePartitionsRecursive = (remaining: number, maxPart: number, currentPartition: number[]) => {
      if (remaining === 0) {
        partitions.push([...currentPartition])
        return
      }
      
      // Try all possible values for the next part
      for (let part = Math.min(remaining, maxPart, maxValue); part >= 1; part--) {
        currentPartition.push(part)
        generatePartitionsRecursive(remaining - part, part, currentPartition)
        currentPartition.pop()
      }
    }
    
    generatePartitionsRecursive(n, maxValue, [])
    
    // Remove duplicates by converting to strings, using Set, then back to arrays
    const uniquePartitions = Array.from(
      new Set(partitions.map(p => p.join(',')))
    ).map(s => s.split(',').map(Number))
    
    return uniquePartitions
  }
  
  /**
   * Generate partitions for multiple constrained products (Cartesian product approach)
   */
  private generateMultipleConstrainedProductPartitions(constrainedProducts: [string, OrderItem[]][]): OrderItem[][][] {
    // Generate partitions for each constrained product
    const allProductPartitions: OrderItem[][][][] = []
    
    for (const [productKey, items] of constrainedProducts) {
      const maxPerPackage = this.getMaxQuantityPerPackage(items[0])
      const productPartitions = this.generateAllValidPartitions(items, maxPerPackage)
      allProductPartitions.push(productPartitions)
    }
    
    // Generate Cartesian product of all partition combinations
    const combinations: OrderItem[][][] = []
    this.generateCartesianProduct(allProductPartitions, 0, [], combinations)
    
    return combinations
  }
  
  /**
   * Generate Cartesian product of partition combinations
   */
  private generateCartesianProduct(
    allPartitions: OrderItem[][][][], 
    index: number, 
    current: OrderItem[][], 
    result: OrderItem[][][]
  ): void {
    if (index === allPartitions.length) {
      result.push([...current])
      return
    }
    
    for (const partition of allPartitions[index]) {
      current.push(...partition)
      this.generateCartesianProduct(allPartitions, index + 1, current, result)
      // Remove the added packages
      current.splice(current.length - partition.length, partition.length)
    }
  }

  /**
   * Distribute unconstrained items across existing packages and new packages
   */
  private distributeUnconstrainedItems(
    constrainedPackages: OrderItem[][],
    unconstrainedItems: OrderItem[]
  ): OrderItem[][][] {
    const combinations: OrderItem[][][] = []
    
    if (unconstrainedItems.length === 0) {
      return [constrainedPackages]
    }
    
    // Generate all possible ways to distribute unconstrained items
    const distributionOptions = this.generateUnconstrainedDistributions(unconstrainedItems, constrainedPackages.length)
    
    for (const distribution of distributionOptions) {
      const config = constrainedPackages.map(pkg => [...pkg])
      let isValid = true
      
      // Apply the distribution
      for (let i = 0; i < distribution.length; i++) {
        const { packageIndex, items } = distribution[i]
        
        if (packageIndex === -1) {
          // Create new package
          config.push(items)
        } else {
          // Add to existing package
          config[packageIndex].push(...items)
        }
        
        // Validate the package
        const targetPackage = packageIndex === -1 ? config[config.length - 1] : config[packageIndex]
        if (!this.isValidPackage(targetPackage)) {
          isValid = false
          break
        }
      }
      
      if (isValid) {
        combinations.push(config)
      }
    }
    
    return combinations
  }
  
  /**
   * Generate all possible ways to distribute unconstrained items
   */
  private generateUnconstrainedDistributions(
    unconstrainedItems: OrderItem[], 
    numConstrainedPackages: number
  ): Array<Array<{ packageIndex: number, items: OrderItem[] }>> {
    const distributions: Array<Array<{ packageIndex: number, items: OrderItem[] }>> = []
    
    // Strategy 1: All unconstrained items in separate new packages
    distributions.push(
      unconstrainedItems.map(item => ({ packageIndex: -1, items: [item] }))
    )
    
    // Strategy 2: All unconstrained items together in one new package
    if (unconstrainedItems.length > 1) {
      distributions.push([{ packageIndex: -1, items: unconstrainedItems }])
    }
    
    // Strategy 3: Add all unconstrained items to each existing constrained package (one at a time)
    for (let pkgIndex = 0; pkgIndex < numConstrainedPackages; pkgIndex++) {
      distributions.push([{ packageIndex: pkgIndex, items: unconstrainedItems }])
    }
    
    // Strategy 4: Distribute individual unconstrained items across existing packages
    if (numConstrainedPackages > 1 && unconstrainedItems.length > 1) {
      // Round-robin distribution
      const roundRobinDistribution: Array<{ packageIndex: number, items: OrderItem[] }> = []
      for (let i = 0; i < unconstrainedItems.length; i++) {
        const targetPackage = i % numConstrainedPackages
        const existingEntry = roundRobinDistribution.find(d => d.packageIndex === targetPackage)
        if (existingEntry) {
          existingEntry.items.push(unconstrainedItems[i])
        } else {
          roundRobinDistribution.push({ packageIndex: targetPackage, items: [unconstrainedItems[i]] })
        }
      }
      distributions.push(roundRobinDistribution)
    }
    
    // Strategy 5: Mix of existing packages and new packages
    if (unconstrainedItems.length >= 2) {
      // Put first item in first constrained package, rest in new packages
      const mixedDistribution = [
        { packageIndex: 0, items: [unconstrainedItems[0]] },
        ...unconstrainedItems.slice(1).map(item => ({ packageIndex: -1, items: [item] }))
      ]
      distributions.push(mixedDistribution)
      
      // Put last item in first constrained package, rest in new packages
      if (unconstrainedItems.length > 2) {
        const mixedDistribution2 = [
          ...unconstrainedItems.slice(0, -1).map(item => ({ packageIndex: -1, items: [item] })),
          { packageIndex: 0, items: [unconstrainedItems[unconstrainedItems.length - 1]] }
        ]
        distributions.push(mixedDistribution2)
      }
    }
    
    return distributions
  }

  /**
   * Create canonical form of a partition (sorted packages with sorted items)
   */
  private createCanonicalPartition(partition: OrderItem[][]): OrderItem[][] {
    // Sort items within each package by product type, then size
    const sortedPackages = partition.map(pkg => 
      [...pkg].sort((a, b) => {
        const typeCompare = a.productType.localeCompare(b.productType)
        if (typeCompare !== 0) return typeCompare
        return a.euSize.toString().localeCompare(b.euSize.toString())
      })
    )
    
    // Sort packages by: 1) number of items (desc), 2) total weight (desc), 3) first item type
    return sortedPackages.sort((a, b) => {
      // First by item count
      if (a.length !== b.length) return b.length - a.length
      
      // Then by total weight
      const weightA = a.reduce((sum, item) => sum + item.weight, 0)
      const weightB = b.reduce((sum, item) => sum + item.weight, 0)
      if (Math.abs(weightA - weightB) > 0.01) return weightB - weightA
      
      // Finally by first item type for consistency
      if (a.length > 0 && b.length > 0) {
        return a[0].productType.localeCompare(b[0].productType)
      }
      
      return 0
    })
  }

  /**
   * Create a unique signature for a partition
   */
  private createPartitionSignature(partition: OrderItem[][]): string {
    const packageSignatures = partition.map(pkg => {
      // Count items by type and size
      const itemCounts = new Map<string, number>()
      pkg.forEach(item => {
        const key = `${item.productType}-${item.euSize}`
        itemCounts.set(key, (itemCounts.get(key) || 0) + 1)
      })
      
      // Create package signature with item counts
      return Array.from(itemCounts.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, count]) => `${count}x${key}`)
        .join('+')
    })
    
    // Join package signatures with | separator
    return packageSignatures.join('|')
  }
}

export default CombinatorialPackageGenerator