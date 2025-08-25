import { OrderRow } from '@/components/features/orders/CsvUploader'
import { productMappingsService } from './storage/product-mappings'
import { productsService } from './storage/products'

// Weight constants from documentation
const BAG_WEIGHTS = {
  string_bag: {
    small: 0.02,   // kg
    medium: 0.027, // kg
    large: 0.027   // kg (same as medium, no large mentioned)
  },
  air_bubble_bag: {
    small: 0.033,  // kg
    medium: 0.04,  // kg
    large: 0.052   // kg
  }
}

const PACKAGE_INSERT_WEIGHT = 0.05 // kg per package

interface ProductData {
  id: string
  product_type: string
  size: string | number
  weight: number
  air_bubble_bag_size: string | null
  string_bag_size: string | null
  qty_per_package: number
  chinese_name: string
  hs_code: string
}

interface SellerData {
  seller: string
  alias: string
  has_package_insert: boolean
}

interface PackageItem {
  order: OrderRow
  product: ProductData
  quantity: number
}

interface PackageWeightResult {
  productWeight: number
  stringBagWeight: number
  airBubbleBagWeight: number
  packageInsertWeight: number
  totalWeight: number
  breakdown: {
    items: Array<{
      productType: string
      size: string
      quantity: number
      unitWeight: number
      totalWeight: number
      stringBagWeight: number
      airBubbleBagWeight: number
    }>
    packageInsert: boolean
  }
}

export class PackageWeightCalculator {
  private productDatabase: ProductData[]
  private sellerDatabase: SellerData[]
  private mappingsInitialized = false

  constructor(productDatabase: ProductData[], sellerDatabase: SellerData[]) {
    this.productDatabase = productDatabase
    this.sellerDatabase = sellerDatabase
  }

  /**
   * Initialize product mappings (called automatically when needed)
   */
  private async initializeMappings(): Promise<void> {
    if (!this.mappingsInitialized) {
      try {
        await productMappingsService.loadMappings()
        this.mappingsInitialized = true
      } catch (error) {
        console.warn('Failed to load product mappings, using direct lookups only:', error)
      }
    }
  }

  /**
   * Calculate total weight for a package containing multiple items
   */
  calculatePackageWeight(packageItems: PackageItem[], seller: string): PackageWeightResult {
    let productWeight = 0
    let stringBagWeight = 0
    let airBubbleBagWeight = 0
    let packageInsertWeight = 0
    
    const breakdown: PackageWeightResult['breakdown'] = {
      items: [],
      packageInsert: false
    }

    // Calculate weights for each item type
    packageItems.forEach(item => {
      const { product, quantity } = item
      
      // Product weight
      const itemProductWeight = product.weight * quantity
      productWeight += itemProductWeight
      
      // String bag weight (for footwear only)
      const itemStringBagWeight = this.calculateStringBagWeight(product, quantity)
      stringBagWeight += itemStringBagWeight
      
      // Air bubble bag weight (one per item)
      const itemAirBubbleBagWeight = this.calculateAirBubbleBagWeight(product, quantity)
      airBubbleBagWeight += itemAirBubbleBagWeight
      
      // Add to breakdown
      breakdown.items.push({
        productType: product.product_type,
        size: product.size.toString(),
        quantity,
        unitWeight: product.weight,
        totalWeight: itemProductWeight,
        stringBagWeight: itemStringBagWeight,
        airBubbleBagWeight: itemAirBubbleBagWeight
      })
    })

    // Package insert weight (once per package)
    const sellerData = this.getSellerData(seller)
    if (sellerData && sellerData.has_package_insert) {
      packageInsertWeight = PACKAGE_INSERT_WEIGHT
      breakdown.packageInsert = true
    }

    const totalWeight = productWeight + stringBagWeight + airBubbleBagWeight + packageInsertWeight

    return {
      productWeight,
      stringBagWeight,
      airBubbleBagWeight,
      packageInsertWeight,
      totalWeight,
      breakdown
    }
  }

  /**
   * Calculate string bag weight for a product
   */
  private calculateStringBagWeight(product: ProductData, quantity: number): number {
    if (!product.string_bag_size) {
      return 0 // No string bag for this product
    }
    
    const bagSize = product.string_bag_size as keyof typeof BAG_WEIGHTS.string_bag
    const unitWeight = BAG_WEIGHTS.string_bag[bagSize] || 0
    
    return unitWeight * quantity
  }

  /**
   * Calculate air bubble bag weight for a product
   */
  private calculateAirBubbleBagWeight(product: ProductData, quantity: number): number {
    if (!product.air_bubble_bag_size) {
      return 0 // No air bubble bag for this product
    }
    
    const bagSize = product.air_bubble_bag_size as keyof typeof BAG_WEIGHTS.air_bubble_bag
    const unitWeight = BAG_WEIGHTS.air_bubble_bag[bagSize] || 0
    
    return unitWeight * quantity
  }

  /**
   * Get product data from database with automatic product type normalization
   */
  async getProductData(productType: string, size: string | number): Promise<ProductData | null> {
    try {
      // First, normalize the product type using basic mappings
      let normalizedProductType = productType
      const productTypeMappings: { [key: string]: string } = {
        'Classicvibecap': 'Classiccaps',
        // Add more mappings as needed
      }
      
      if (productTypeMappings[productType]) {
        normalizedProductType = productTypeMappings[productType]
        console.log(`🔄 [PackageWeightCalc] Mapped product type: "${productType}" → "${normalizedProductType}"`)
      }
      
      // Normalize the size (database uses "One size" not "One Size")
      let normalizedSize = size.toString()
      if (size.toString() === 'One Size') {
        normalizedSize = 'One size'
        console.log(`🔄 [PackageWeightCalc] Normalized size: "${size}" → "${normalizedSize}"`)
      }
      
      // Create product ID from normalized product type and size
      const productId = `${normalizedProductType}${normalizedSize}`
      console.log(`🔍 [PackageWeightCalc] Looking up product: "${productId}" (original: "${productType}${size}")`)
      
      const product = await productsService.getProduct(productId)
      
      if (product && product.weight) {
        console.log(`✅ [PackageWeightCalc] Found product ${productId}: ${product.weight}kg`)
        // Convert Product to ProductData format
        return {
          id: product.id,
          product_type: product.product_type,
          size: product.size,
          weight: product.weight,
          air_bubble_bag_size: product.air_bubble_bag_size,
          string_bag_size: product.string_bag_size,
          qty_per_package: product.qty_per_package,
          chinese_name: product.chinese_name,
          hs_code: product.hs_code
        }
      } else {
        console.warn(`❌ [PackageWeightCalc] Product not found in database: "${productId}", trying variations...`)
        
        // Try comprehensive variations
        const variations = [
          // Original combinations
          `${productType}${size}`,
          `${productType}${normalizedSize}`,
          `${normalizedProductType}${size}`,
          `${normalizedProductType}${normalizedSize}`,
          // Case variations
          `${productType.toLowerCase()}${size}`,
          `${productType.toLowerCase()}${normalizedSize}`,
          `${normalizedProductType.toLowerCase()}${size}`,
          `${normalizedProductType.toLowerCase()}${normalizedSize}`,
          // Title case variations
          `${productType.charAt(0).toUpperCase() + productType.slice(1).toLowerCase()}${size}`,
          `${productType.charAt(0).toUpperCase() + productType.slice(1).toLowerCase()}${normalizedSize}`,
          `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${size}`,
          `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${normalizedSize}`
        ]
        
        for (const variation of variations) {
          if (variation === productId) continue // Skip the one we already tried
          
          const testProduct = await productsService.getProduct(variation)
          if (testProduct && testProduct.weight) {
            console.log(`💡 [PackageWeightCalc] Found alternative: "${variation}" with weight ${testProduct.weight}kg`)
            return {
              id: testProduct.id,
              product_type: testProduct.product_type,
              size: testProduct.size,
              weight: testProduct.weight,
              air_bubble_bag_size: testProduct.air_bubble_bag_size,
              string_bag_size: testProduct.string_bag_size,
              qty_per_package: testProduct.qty_per_package,
              chinese_name: testProduct.chinese_name,
              hs_code: testProduct.hs_code
            }
          }
        }
        
        console.error(`❌ [PackageWeightCalc] All variations failed for "${productType}" + "${size}"`)
        return null
      }
    } catch (error) {
      console.error(`Error getting product data for ${productType} ${size}:`, error)
      return null
    }
  }

  /**
   * Get seller data from database
   */
  getSellerData(seller: string): SellerData | null {
    return this.sellerDatabase.find(s => s.seller === seller) || null
  }

  /**
   * Validate that all required products exist in database with enhanced error reporting
   */
  async validateProductsExist(orders: OrderRow[]): Promise<{ 
    valid: boolean; 
    missingProducts: string[];
    suggestions?: { [key: string]: string[] };
  }> {
    const missingProducts: string[] = []
    const suggestions: { [key: string]: string[] } = {}
    
    for (const order of orders) {
      const productData = await this.getProductData(order['Product Type'], order['Eu SIZE'])
      if (!productData) {
        const productId = `${order['Product Type']} size ${order['Eu SIZE']}`
        if (!missingProducts.includes(productId)) {
          missingProducts.push(productId)
          
          // Provide suggestions if mappings are available
          if (this.mappingsInitialized) {
            const similarTypes = productMappingsService.searchProductTypes(order['Product Type'])
            if (similarTypes.length > 0) {
              suggestions[productId] = similarTypes
            }
          }
        }
      }
    }
    
    return {
      valid: missingProducts.length === 0,
      missingProducts,
      ...(Object.keys(suggestions).length > 0 && { suggestions })
    }
  }

  /**
   * Get maximum quantity per package for a product
   */
  async getMaxQuantityPerPackage(productType: string, size: string | number): Promise<number> {
    const productData = await this.getProductData(productType, size)
    return productData ? productData.qty_per_package : 1
  }

  /**
   * Calculate weight for a single item (for estimation purposes)
   */
  async calculateSingleItemWeight(order: OrderRow, seller: string): Promise<number> {
    const productData = await this.getProductData(order['Product Type'], order['Eu SIZE'])
    if (!productData) {
      return 0
    }

    const packageItems: PackageItem[] = [{
      order,
      product: productData,
      quantity: parseInt(order.Quantity)
    }]

    const result = this.calculatePackageWeight(packageItems, seller)
    return result.totalWeight
  }

  /**
   * Get weight breakdown summary for display
   */
  getWeightBreakdownSummary(result: PackageWeightResult): string {
    const lines = [
      `Product Weight: ${result.productWeight.toFixed(3)}kg`,
      `String Bags: ${result.stringBagWeight.toFixed(3)}kg`,
      `Air Bubble Bags: ${result.airBubbleBagWeight.toFixed(3)}kg`,
      `Package Insert: ${result.packageInsertWeight.toFixed(3)}kg`,
      `Total: ${result.totalWeight.toFixed(3)}kg`
    ]
    
    return lines.join('\n')
  }

  /**
   * Convert weight to grams for export
   */
  convertToGrams(weightInKg: number): number {
    return Math.round(weightInKg * 1000)
  }

  /**
   * Get all unique product types from orders
   */
  getUniqueProductTypes(orders: OrderRow[]): string[] {
    const productTypes = new Set<string>()
    orders.forEach(order => {
      productTypes.add(order['Product Type'])
    })
    return Array.from(productTypes)
  }

  /**
   * Group orders by product type and size
   */
  groupOrdersByProduct(orders: OrderRow[]): Map<string, OrderRow[]> {
    const groups = new Map<string, OrderRow[]>()
    
    orders.forEach(order => {
      const key = `${order['Product Type']}-${order['Eu SIZE']}`
      if (!groups.has(key)) {
        groups.set(key, [])
      }
      groups.get(key)!.push(order)
    })
    
    return groups
  }

  /**
   * Calculate total quantity for a group of orders
   */
  calculateTotalQuantity(orders: OrderRow[]): number {
    return orders.reduce((total, order) => total + parseInt(order.Quantity), 0)
  }

  /**
   * Check if items can fit in a single package
   */
  canFitInSinglePackage(orders: OrderRow[]): boolean {
    const productGroups = this.groupOrdersByProduct(orders)
    
    for (const productKey of Array.from(productGroups.keys())) {
      const groupOrders = productGroups.get(productKey)!
      const firstOrder = groupOrders[0]
      const maxPerPackage = this.getMaxQuantityPerPackage(firstOrder['Product Type'], firstOrder['Eu SIZE'])
      const totalQuantity = this.calculateTotalQuantity(groupOrders)
      
      if (totalQuantity > maxPerPackage) {
        return false
      }
    }
    
    return true
  }
}

// Load databases and create calculator instance
let cachedCalculator: PackageWeightCalculator | null = null

export function clearPackageWeightCalculatorCache(): void {
  cachedCalculator = null
}

export async function createPackageWeightCalculator(forceRefresh: boolean = false): Promise<PackageWeightCalculator> {
  if (cachedCalculator && !forceRefresh) {
    return cachedCalculator
  }

  try {
    // Load product database with cache-busting
    const timestamp = new Date().getTime()
    const productResponse = await fetch(`/api/data/products?t=${timestamp}`)
    const productData = await productResponse.json()
    const productDatabase: ProductData[] = productData.productDatabase || []

    // Load seller database (from mappings)
    const sellerResponse = await fetch(`/api/data/mappings?t=${timestamp}`)
    const mappingsData = await sellerResponse.json()
    const sellerDatabase: SellerData[] = mappingsData.sellerAliases || []

    cachedCalculator = new PackageWeightCalculator(productDatabase, sellerDatabase)
    
    // Initialize product mappings automatically
    await cachedCalculator['initializeMappings']()
    
    return cachedCalculator
  } catch (error) {
    console.error('Failed to create package weight calculator:', error)
    throw new Error('Failed to initialize package weight calculator')
  }
}

export type { PackageWeightResult, PackageItem, ProductData, SellerData } 