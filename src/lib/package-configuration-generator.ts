import { OrderRow } from '@/components/features/orders/CsvUploader'
import { PackageWeightCalculator, PackageItem, ProductData, PackageWeightResult } from './package-weight-calculator'

interface PackageConfiguration {
  id: string
  packages: Package[]
  totalWeight: number
  totalItems: number
  isSinglePackage: boolean
  estimatedCost?: number
  savings?: number
  savingsPercentage?: number
}

interface Package {
  id: string
  items: PackageItem[]
  weight: PackageWeightResult
  canShip: boolean
  errors: string[]
}

interface ConfigurationGeneratorOptions {
  maxPackages?: number
  allowMixedProducts?: boolean
  respectQuantityLimits?: boolean
  generateAllCombinations?: boolean
}

export class PackageConfigurationGenerator {
  private weightCalculator: PackageWeightCalculator
  private options: ConfigurationGeneratorOptions

  constructor(weightCalculator: PackageWeightCalculator, options: ConfigurationGeneratorOptions = {}) {
    this.weightCalculator = weightCalculator
    this.options = {
      maxPackages: 10,
      allowMixedProducts: true,
      respectQuantityLimits: true,
      generateAllCombinations: false,
      ...options
    }
  }

  /**
   * Generate all valid package configurations for a set of orders
   */
  async generateConfigurations(orders: OrderRow[], seller: string): Promise<PackageConfiguration[]> {
    // Convert orders to package items
    const packageItems = await this.convertOrdersToPackageItems(orders, seller)
    
    if (packageItems.length === 0) {
      return []
    }

    // Check if all items can fit in a single package
    const canFitInSingle = this.canFitInSinglePackage(packageItems)
    
    const configurations: PackageConfiguration[] = []
    
    // Generate single package configuration if possible
    if (canFitInSingle) {
      const singlePackageConfig = this.createSinglePackageConfiguration(packageItems, seller)
      configurations.push(singlePackageConfig)
    }

    // Generate multi-package configurations
    const multiPackageConfigs = this.generateMultiPackageConfigurations(packageItems, seller)
    configurations.push(...multiPackageConfigs)

    // Sort configurations by estimated cost (if available)
    return configurations.sort((a, b) => {
      if (a.estimatedCost && b.estimatedCost) {
        return a.estimatedCost - b.estimatedCost
      }
      return a.totalWeight - b.totalWeight
    })
  }

  /**
   * Create a single package configuration
   */
  private createSinglePackageConfiguration(packageItems: PackageItem[], seller: string): PackageConfiguration {
    const packageId = 'single-package'
    const weight = this.weightCalculator.calculatePackageWeight(packageItems, seller)
    
    const singlePackage: Package = {
      id: packageId,
      items: packageItems,
      weight,
      canShip: weight.totalWeight > 0,
      errors: weight.totalWeight === 0 ? ['Package has no weight'] : []
    }

    return {
      id: 'single-package-config',
      packages: [singlePackage],
      totalWeight: weight.totalWeight,
      totalItems: packageItems.reduce((sum, item) => sum + item.quantity, 0),
      isSinglePackage: true
    }
  }

  /**
   * Generate multiple package configurations
   */
  private generateMultiPackageConfigurations(packageItems: PackageItem[], seller: string): PackageConfiguration[] {
    const configurations: PackageConfiguration[] = []
    
    // Group items by product type for easier management
    const productGroups = this.groupItemsByProduct(packageItems)
    
    // Generate configurations for each product group
    for (const productType of Array.from(productGroups.keys())) {
      const items = productGroups.get(productType)!
      const configurations = this.generateConfigurationsForProduct(items, seller)
      configurations.push(...configurations)
    }

    // Generate mixed product configurations if allowed
    if (this.options.allowMixedProducts) {
      const mixedConfigs = this.generateMixedProductConfigurations(packageItems, seller)
      configurations.push(...mixedConfigs)
    }

    return configurations
  }

  /**
   * Generate configurations for a specific product type
   */
  private generateConfigurationsForProduct(items: PackageItem[], seller: string): PackageConfiguration[] {
    if (items.length === 0) {
      return []
    }

    const configurations: PackageConfiguration[] = []
    const firstItem = items[0]
    const maxPerPackage = firstItem.product.qty_per_package
    
    // Calculate total quantity needed
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
    
    // Generate different package split options
    const splitOptions = this.generatePackageSplitOptions(totalQuantity, maxPerPackage)
    
    splitOptions.forEach((splitOption, index) => {
      const packages = this.createPackagesFromSplit(items, splitOption, seller)
      
      if (packages.length > 0) {
        const totalWeight = packages.reduce((sum, pkg) => sum + pkg.weight.totalWeight, 0)
        const totalItems = packages.reduce((sum, pkg) => sum + pkg.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0)
        
        configurations.push({
          id: `${firstItem.product.product_type}-split-${index}`,
          packages,
          totalWeight,
          totalItems,
          isSinglePackage: packages.length === 1
        })
      }
    })

    return configurations
  }

  /**
   * Generate mixed product configurations
   */
  private generateMixedProductConfigurations(packageItems: PackageItem[], seller: string): PackageConfiguration[] {
    const configurations: PackageConfiguration[] = []
    
    // This is a simplified approach - in a full implementation, you'd want to explore
    // more sophisticated combinations based on weight, size, and cost optimization
    
    // Try to create packages with 2 items each (if possible)
    const pairs = this.createItemPairs(packageItems)
    
    pairs.forEach((pair, index) => {
      const weight = this.weightCalculator.calculatePackageWeight(pair, seller)
      
      const mixedPackage: Package = {
        id: `mixed-${index}`,
        items: pair,
        weight,
        canShip: weight.totalWeight > 0,
        errors: []
      }
      
      configurations.push({
        id: `mixed-config-${index}`,
        packages: [mixedPackage],
        totalWeight: weight.totalWeight,
        totalItems: pair.reduce((sum, item) => sum + item.quantity, 0),
        isSinglePackage: true
      })
    })

    return configurations
  }

  /**
   * Generate package split options for a given quantity
   */
  private generatePackageSplitOptions(totalQuantity: number, maxPerPackage: number): number[][] {
    const options: number[][] = []
    
    // If can fit in single package
    if (totalQuantity <= maxPerPackage) {
      options.push([totalQuantity])
    }
    
    // Generate multi-package options
    const minPackages = Math.ceil(totalQuantity / maxPerPackage)
    const maxPackages = Math.min(totalQuantity, this.options.maxPackages || 10)
    
    for (let numPackages = minPackages; numPackages <= maxPackages; numPackages++) {
      const baseQuantity = Math.floor(totalQuantity / numPackages)
      const remainder = totalQuantity % numPackages
      
      const split: number[] = []
      for (let i = 0; i < numPackages; i++) {
        split.push(baseQuantity + (i < remainder ? 1 : 0))
      }
      
      // Ensure no package exceeds maximum
      const validSplit = split.every(qty => qty <= maxPerPackage)
      if (validSplit) {
        options.push(split)
      }
    }
    
    return options
  }

  /**
   * Create packages from a split configuration
   */
  private createPackagesFromSplit(items: PackageItem[], split: number[], seller: string): Package[] {
    const packages: Package[] = []
    let itemIndex = 0
    
    split.forEach((packageQuantity, packageIndex) => {
      const packageItems: PackageItem[] = []
      let remainingQuantity = packageQuantity
      
      // Distribute items to this package
      while (remainingQuantity > 0 && itemIndex < items.length) {
        const currentItem = items[itemIndex]
        const takeQuantity = Math.min(remainingQuantity, currentItem.quantity)
        
        if (takeQuantity > 0) {
          packageItems.push({
            ...currentItem,
            quantity: takeQuantity
          })
          
          remainingQuantity -= takeQuantity
          currentItem.quantity -= takeQuantity
          
          if (currentItem.quantity === 0) {
            itemIndex++
          }
        } else {
          itemIndex++
        }
      }
      
      if (packageItems.length > 0) {
        const weight = this.weightCalculator.calculatePackageWeight(packageItems, seller)
        
        packages.push({
          id: `package-${packageIndex}`,
          items: packageItems,
          weight,
          canShip: weight.totalWeight > 0,
          errors: []
        })
      }
    })
    
    return packages
  }

  /**
   * Create item pairs for mixed product configurations
   */
  private createItemPairs(packageItems: PackageItem[]): PackageItem[][] {
    const pairs: PackageItem[][] = []
    
    for (let i = 0; i < packageItems.length; i++) {
      for (let j = i + 1; j < packageItems.length; j++) {
        const item1 = packageItems[i]
        const item2 = packageItems[j]
        
        // Check if they can be combined based on quantity limits
        const maxForItem1 = item1.product.qty_per_package
        const maxForItem2 = item2.product.qty_per_package
        
        if (item1.quantity <= maxForItem1 && item2.quantity <= maxForItem2) {
          pairs.push([item1, item2])
        }
      }
    }
    
    return pairs
  }

  /**
   * Convert orders to package items
   */
  private async convertOrdersToPackageItems(orders: OrderRow[], seller: string): Promise<PackageItem[]> {
    const packageItems: PackageItem[] = []
    
    for (const order of orders) {
      const productData = await this.weightCalculator.getProductData(order['Product Type'], order['Eu SIZE'])
      
      if (productData) {
        packageItems.push({
          order,
          product: productData,
          quantity: parseInt(order.Quantity)
        })
      }
    }
    
    return packageItems
  }

  /**
   * Group items by product type
   */
  private groupItemsByProduct(packageItems: PackageItem[]): Map<string, PackageItem[]> {
    const groups = new Map<string, PackageItem[]>()
    
    packageItems.forEach(item => {
      const productType = item.product.product_type
      if (!groups.has(productType)) {
        groups.set(productType, [])
      }
      groups.get(productType)!.push(item)
    })
    
    return groups
  }

  /**
   * Check if items can fit in a single package
   */
  private canFitInSinglePackage(packageItems: PackageItem[]): boolean {
    const productGroups = this.groupItemsByProduct(packageItems)
    
    for (const productType of Array.from(productGroups.keys())) {
      const items = productGroups.get(productType)!
      const maxPerPackage = items[0].product.qty_per_package
      const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
      
      if (totalQuantity > maxPerPackage) {
        return false
      }
    }
    
    return true
  }

  /**
   * Get the optimal configuration based on a threshold
   */
  getOptimalConfiguration(
    configurations: PackageConfiguration[], 
    threshold: number = 0.2
  ): PackageConfiguration | null {
    if (configurations.length === 0) {
      return null
    }

    // Sort by estimated cost if available
    const sortedConfigs = configurations.sort((a, b) => {
      if (a.estimatedCost && b.estimatedCost) {
        return a.estimatedCost - b.estimatedCost
      }
      return a.totalWeight - b.totalWeight
    })

    const cheapestConfig = sortedConfigs[0]
    const singlePackageConfig = configurations.find(c => c.isSinglePackage)

    // If no single package option, return cheapest
    if (!singlePackageConfig) {
      return cheapestConfig
    }

    // If cheapest is single package, return it
    if (cheapestConfig.isSinglePackage) {
      return cheapestConfig
    }

    // Calculate savings
    if (cheapestConfig.estimatedCost && singlePackageConfig.estimatedCost) {
      const savings = singlePackageConfig.estimatedCost - cheapestConfig.estimatedCost
      const savingsPercentage = savings / singlePackageConfig.estimatedCost
      
      // Apply threshold logic
      if (savingsPercentage >= threshold) {
        return {
          ...cheapestConfig,
          savings,
          savingsPercentage
        }
      }
    }

    return singlePackageConfig
  }

  /**
   * Calculate configuration statistics
   */
  getConfigurationStats(configurations: PackageConfiguration[]): {
    totalConfigurations: number
    singlePackageConfigurations: number
    multiPackageConfigurations: number
    averageWeight: number
    averagePackages: number
  } {
    if (configurations.length === 0) {
      return {
        totalConfigurations: 0,
        singlePackageConfigurations: 0,
        multiPackageConfigurations: 0,
        averageWeight: 0,
        averagePackages: 0
      }
    }

    const singlePackageCount = configurations.filter(c => c.isSinglePackage).length
    const multiPackageCount = configurations.length - singlePackageCount
    const averageWeight = configurations.reduce((sum, c) => sum + c.totalWeight, 0) / configurations.length
    const averagePackages = configurations.reduce((sum, c) => sum + c.packages.length, 0) / configurations.length

    return {
      totalConfigurations: configurations.length,
      singlePackageConfigurations: singlePackageCount,
      multiPackageConfigurations: multiPackageCount,
      averageWeight,
      averagePackages
    }
  }

  /**
   * Validate configuration
   */
  validateConfiguration(configuration: PackageConfiguration): { valid: boolean; errors: string[] } {
    const errors: string[] = []
    
    // Check if all packages can ship
    const unshippablePackages = configuration.packages.filter(pkg => !pkg.canShip)
    if (unshippablePackages.length > 0) {
      errors.push(`${unshippablePackages.length} packages cannot ship`)
    }
    
    // Check for package errors
    configuration.packages.forEach(pkg => {
      errors.push(...pkg.errors)
    })
    
    // Check total weight
    if (configuration.totalWeight <= 0) {
      errors.push('Configuration has no weight')
    }
    
    return {
      valid: errors.length === 0,
      errors
    }
  }
}

export type { PackageConfiguration, Package, ConfigurationGeneratorOptions } 