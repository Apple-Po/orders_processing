import { ProcessedOrder } from '@/types'
import * as XLSX from 'xlsx'
import { productsService } from '../storage/products'
import { storage, STORES } from '../storage/base-storage'

// Dianxiaomi template field structure
export interface DianxiaomiExportField {
  shipment_number: string      // Shipment# (Column A)
  order_number: string         // *订单号
  shop_account: string         // *店铺账号
  p_order_number: string       // P.Order# (Column C)
  sku: string                  // *sku
  attributes: string           // 属性 (可填写SKU尺寸、颜色等)
  quantity: number             // *数量 （大于0的整数）
  unit_price: number           // *单价
  total_shipping: number       // 总运费
  currency: string             // 币种（默认USD）
  buyer_specified_logistics: string // 买家指定物流
  shipping_warehouse: string   // 发货仓库
  buyer_name: string          // *买家姓名
  address1: string            // *地址1
  address2: string            // 地址2
  city: string                // *城市
  province_state: string      // *省/州
  country_code: string        // *国家二字码
  postal_code: string         // *邮编
  phone: string               // 电话
  mobile: string              // 手机
  email: string               // E-mail
  buyer_tax_number: string    // 买家税号
  house_number: string        // 门牌号
  company_name: string        // 公司名
  order_notes: string         // 订单备注
  image_url: string           // 图片网址
  sales_link: string          // 售出链接
  chinese_customs_name: string // 中文报关名
  english_customs_name: string // 英文报关名
  declared_value_usd: number  // 申报金额（USD）
  declared_weight_g: number   // 申报重量（g）
  material: string            // 材质
  purpose: string             // 用途
  hs_code: string             // 海关编码
  customs_attributes: string  // 报关属性
  seller_tax_number_ioss: string // 卖家税号（IOSS）
}

// Carrier code mapping for Dianxiaomi
export const CARRIER_CODE_MAPPING = {
  'YUN': 'YUN',
  'SF Express': 'SF',
  'China Post': 'CP',
  'DHL': 'DHL',
  '4PX': '4PX'
} as const

// Product name mapping for Chinese/English
export const PRODUCT_NAME_MAPPING = {
  // Shoes
  'running': { chinese: '跑步鞋-网布-男鞋', english: 'Running Shoes' },
  'boots': { chinese: '靴子-PU皮-鞋子', english: 'Boots' },
  'sneakers': { chinese: '运动鞋-帆布-休闲鞋', english: 'Sneakers' },
  'sandals': { chinese: '凉鞋-PU皮-女鞋', english: 'Sandals' },
  
  // Clothing
  'shirt': { chinese: '衬衫-棉质-服装', english: 'Shirt' },
  'pants': { chinese: '裤子-棉质-服装', english: 'Pants' },
  'dress': { chinese: '连衣裙-聚酯纤维-服装', english: 'Dress' },
  'jacket': { chinese: '夹克-聚酯纤维-外套', english: 'Jacket' },
  
  // Accessories
  'bag': { chinese: '包包-PU皮-配件', english: 'Bag' },
  'watch': { chinese: '手表-金属-配件', english: 'Watch' },
  'jewelry': { chinese: '首饰-合金-配件', english: 'Jewelry' },
  
  // Default
  'default': { chinese: '商品-混合材料-通用', english: 'Product' }
}

// EU Member States (27 countries) - for IOSS application only
export const EU_MEMBER_STATES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'
]

// European countries configuration (for product value grouping)
export const EUROPEAN_COUNTRIES = [
  // EU Member States
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // Additional European Countries
  'GB', 'NO', 'CH', 'IS', 'AL', 'AD', 'BA', 'BY', 'LI', 'MD', 
  'MC', 'ME', 'MK', 'RS', 'SM', 'UA', 'VA'
]

// IOSS number mapping by seller
export const IOSS_MAPPING = {
  'YWV': 'IM2500020361',
  'default': 'IM2500022141'
}

// Legacy alias for backward compatibility (now points to EU_MEMBER_STATES)
export const EU_COUNTRIES = EU_MEMBER_STATES

// Product value configuration
export const PRODUCT_VALUE_CONFIG = {
  MIN_CUSTOMS_VALUE: 1.00,     // Minimum value for customs declaration
  MAX_REASONABLE_VALUE: 10000, // Alert threshold for high values
  DEFAULT_CURRENCY: 'USD',     // Default currency assumption
  VALIDATION_ENABLED: true     // Enable/disable value validation
}

export class DianxiaomiExporter {
  private static instance: DianxiaomiExporter
  
  public static getInstance(): DianxiaomiExporter {
    if (!DianxiaomiExporter.instance) {
      DianxiaomiExporter.instance = new DianxiaomiExporter()
    }
    return DianxiaomiExporter.instance
  }

  /**
   * Convert processed orders to Dianxiaomi export format
   */
  public async exportToDianxiaomi(
    processedOrders: ProcessedOrder[],
    options: {
      shopAccount?: string
      defaultWarehouse?: string
      includeShipping?: boolean
      exchangeRate?: number
    } = {}
  ): Promise<DianxiaomiExportField[]> {
    const {
      shopAccount = '',
      defaultWarehouse = '默认仓库',
      includeShipping = false,
      exchangeRate = 0.139271 // Default RMB to USD exchange rate
    } = options

    const exportData: DianxiaomiExportField[] = []
    
    console.log(`🔍 DianxiaomiExporter: Starting export with ${processedOrders.length} processed orders`)
    console.log(`🔍 DianxiaomiExporter: Using exchange rate: ${exchangeRate} (RMB to USD)`)
    console.log(`🚨 EXPORT ENTRY POINT: Processing ${processedOrders.length} orders for export`)
    
    // DIAGNOSTIC: Log all processed orders
    console.log(`🔍 DIAGNOSTIC: All processed orders:`)
    processedOrders.forEach((order, index) => {
      console.log(`  ${index + 1}. P.Order#: "${order.pOrderNumber}" | Original Order#: "${(order.originalData as any)?.['Order #'] || 'N/A'}" | Has optimization: ${!!order.optimizationResult} | Has packages: ${order.optimizationResult?.optimalConfiguration?.packages?.length || 0}`)
    })
    
    // Helper function to convert RMB to USD
    const convertRmbToUsd = (rmbAmount: number): number => {
      return rmbAmount * exchangeRate
    }

    // First pass: collect all items with their shipment information
    const allItems: Array<{
      order: ProcessedOrder
      item: {
        sku: string
        quantity: number
        unitPrice: number
        productType: string
        color: string
        size: string
      }
      shipmentNumber: string
      countryCode: string
      packageIndex?: number
    }> = []

    // Per-shipment deduplication to prevent duplicates within each shipment
    const shipmentDeduplicationMap = new Map<string, Set<string>>()
    
    // Track used original items to ensure each gets matched only once
    const usedOriginalItemIndices = new Set<string>()

    // DIAGNOSTIC: Track order processing stats
    let ordersWithPackages = 0
    let ordersWithoutPackages = 0
    let ordersSkipped = 0
    let itemsAdded = 0

    for (const order of processedOrders) {
      // DIAGNOSTIC: Check for missing P.Order# early
      if (!order.pOrderNumber) {
        console.error(`❌ DIAGNOSTIC: Order SKIPPED - Missing P.Order# for original order: "${(order.originalData as any)?.['Order #'] || 'Unknown'}"`)
        ordersSkipped++
        continue
      }

      // Extract order items
      const orderItems = await this.extractOrderItems(order)
      console.log(`🔍 Total extracted items for ${order.pOrderNumber}: ${orderItems.length}`)
      const countryCode = (order.originalData as any)?.['Shipping Country'] || ''
      
      // Debug: Log order information
      console.log(`🔍 Processing order ${order.pOrderNumber}:`, {
        hasOptimizationResult: !!order.optimizationResult,
        packagesCount: order.optimizationResult?.optimalConfiguration?.packages?.length || 'N/A',
        carrierBreakdownLength: order.optimizedShipping?.carrierBreakdown?.length || 'N/A',
        shipmentNumber: order.optimizedShipping?.shipmentNumber
      })
      
      // Check if this order has split packages with individual shipment numbers
      const optimizationResult = order.optimizationResult
      const packages = optimizationResult?.optimalConfiguration?.packages || []
      
      // SIMPLIFIED: Use optimization results directly
      console.log(`🔍 ${order.pOrderNumber}: Processing ${packages.length} packages with ${orderItems.length} items`)
      console.log(`🔍 Package details:`, packages.map((pkg: any, i: number) => ({
        index: i,
        shipment: pkg.selectedShipping?.shipmentNumber,
        carrier: pkg.selectedShipping?.carrier,
        itemsCount: pkg.items?.length || 0
      })))
      
      console.log(`🔍 ${order.pOrderNumber}: Checking packages.length=${packages.length}`)
      
      if (packages.length > 0) {
        ordersWithPackages++
        // Use packages directly from optimization - each package has its own items and shipment number
        packages.forEach((pkg: any, packageIndex: number) => {
          const shipmentNumber = pkg.selectedShipping?.shipmentNumber
          const packageItems = pkg.items || []
          
          console.log(`🔍 Package ${packageIndex + 1}: shipment=${shipmentNumber}, items=${packageItems.length}`)
          
          if (!shipmentNumber) {
            console.warn(`❌ ${order.pOrderNumber}: Package ${packageIndex + 1} missing shipment number - using fallback`)
            // Use fallback shipment number instead of skipping
            pkg.selectedShipping = pkg.selectedShipping || {}
            pkg.selectedShipping.shipmentNumber = order.optimizedShipping?.shipmentNumber || `${order.pOrderNumber}-PKG${packageIndex + 1}`
          }
          if (packageItems.length === 0) {
            console.warn(`❌ ${order.pOrderNumber}: Package ${packageIndex + 1} SKIPPED - no items`)
          }
          
          const finalShipmentNumber = pkg.selectedShipping?.shipmentNumber
          if (finalShipmentNumber && packageItems.length > 0) {
            // Use items DIRECTLY from the package (as assigned by optimization)
            packageItems.forEach((packageItem: any, itemIndex: number) => {
              // Extract basic item data from the package item
              const orderData = packageItem.order || packageItem
              const sku = orderData.SKU || orderData.sku || ''
              const quantity = parseInt(orderData.Quantity) || 1
              const productType = orderData['Product Type'] || ''
              const color = orderData.Color || ''
              const size = orderData['Eu SIZE'] || ''
              
              // Skip Stickers as they are handled as package inserts
              if (productType === 'Stickers') {
                console.log(`🔍 SKIPPING Stickers item in package: ${sku} - will be added as package insert`)
                return
              }
              
              // Log item processing for debugging
              console.log(`🔍 Processing package item: ${sku} (${productType}, ${size}) in shipment ${finalShipmentNumber}`)
              
              // FIND THE NEXT UNUSED MATCHING ORIGINAL ITEM to get the correct unique P.Order#
              let matchingOriginalItem = null
              const orderKey = order.pOrderNumber
              
              for (let i = 0; i < orderItems.length; i++) {
                const origItem = orderItems[i]
                const itemKey = `${orderKey}-${i}` // Unique key per order per item index
                
                if (
                  origItem.sku === sku &&
                  origItem.productType === productType &&
                  origItem.color === color &&
                  origItem.size === size &&
                  origItem.quantity === quantity &&
                  !usedOriginalItemIndices.has(itemKey)
                ) {
                  matchingOriginalItem = origItem
                  usedOriginalItemIndices.add(itemKey)
                  console.log(`🔍 Matched package item to original item ${i} (P.Order# ${origItem.sku})`)
                  break
                }
              }
              
              if (!matchingOriginalItem) {
                console.warn(`⚠️ ${order.pOrderNumber}: Could not find unused matching original item for ${sku} (${productType}, ${size}) - using package item data`)
                // Instead of skipping, create a synthetic original item from package data
                matchingOriginalItem = {
                  sku,
                  productType,
                  size,
                  color,
                  quantity,
                  unitPrice: 0 // Will be calculated later
                }
              }
              
              // Create unique key for per-shipment deduplication that includes original order number
              // This ensures split items (183-10385, 183-10385-S1, etc.) are treated as separate items
              const originalOrderNum = orderData['Order #'] || orderData.orderNumber || ''
              const itemKey = `${sku}-${productType}-${color}-${size}-${quantity}-${originalOrderNum}`
              
              // Initialize deduplication set for this shipment if not exists
              if (!shipmentDeduplicationMap.has(shipmentNumber)) {
                shipmentDeduplicationMap.set(shipmentNumber, new Set<string>())
              }
              
              const shipmentItemsSet = shipmentDeduplicationMap.get(shipmentNumber)!
              
              if (shipmentItemsSet.has(itemKey)) {
                console.log(`🔍 ⚠️ SKIPPING SHIPMENT DUPLICATE: ${sku} (${productType}, ${size}) from order ${originalOrderNum} already in shipment ${shipmentNumber}`)
                return // Skip this item
              }
              
              shipmentItemsSet.add(itemKey)
              console.log(`🔍 ✅ PACKAGE-TO-ORIGINAL: ${sku} (${productType}, ${size}) → Shipment ${shipmentNumber} with P.Order# ${matchingOriginalItem.sku}`)
              
              allItems.push({
                order,
                item: matchingOriginalItem, // Use original item (has correct P.Order#)
                shipmentNumber,             // Use package shipment number (correct)
                countryCode,
                packageIndex
              })
              itemsAdded++
            })
          } else {
            console.warn(`⚠️ Package ${packageIndex + 1} missing shipment number or items`)
          }
        })
      } else {
        ordersWithoutPackages++
        // Fallback: Single package using orderItems
        console.log(`🔍 ${order.pOrderNumber}: NO PACKAGES FOUND - using fallback with ${orderItems.length} items`)
        const shipmentNumber = order.optimizedShipping?.shipmentNumber || order.pOrderNumber
        console.log(`🔍 Fallback single package for ${order.pOrderNumber}: ${shipmentNumber}`)
        
        // Ensure we process ALL items from orders without packages
        for (const item of orderItems) {
          // Skip Stickers as they are handled as package inserts
          if (item.productType === 'Stickers') {
            console.log(`🔍 SKIPPING Stickers item: ${item.sku} - will be added as package insert`)
            continue
          }
          
          console.log(`🔍 ✅ FALLBACK-SINGLE: ${item.sku} (${item.productType}, ${item.size}) → Shipment ${shipmentNumber}`)
          
          allItems.push({
            order,
            item,
            shipmentNumber,
            countryCode
          })
          itemsAdded++
        }
      }
    }

    // DIAGNOSTIC: Print processing summary
    console.log(`🔍 DIAGNOSTIC SUMMARY:`)
    console.log(`  Total processed orders: ${processedOrders.length}`)
    console.log(`  Orders with packages: ${ordersWithPackages}`)
    console.log(`  Orders without packages: ${ordersWithoutPackages}`)
    console.log(`  Orders skipped (no P.Order#): ${ordersSkipped}`)
    console.log(`  Total items added to export: ${itemsAdded}`)
    console.log(`  Items going to value distribution: ${allItems.length}`)
    console.log(`  🚨 POTENTIAL MISSING ITEMS: Expected ~153, got ${allItems.length}`)

    // Apply shipment-level value distribution
    console.log(`🔍 Starting value distribution for ${allItems.length} items...`)
    const itemsWithAdjustedValues = await this.applyShipmentValueDistribution(allItems)
    console.log(`🔍 After value distribution: ${itemsWithAdjustedValues.length} items`)

    // DIAGNOSTIC: Track final export (removed - using simpleExportItems instead)
    
    // Second pass: generate export fields with adjusted values
    // CRITICAL FIX: Replace complex value distribution logic with simple approach
    // The complex logic above loses individual P.Order#s - process each order directly instead
    console.log(`🔍 CRITICAL FIX: Using simple approach to preserve unique P.Order#s`)
    
    exportData.length = 0 // Clear any data from complex logic above
    let simpleExportItems = 0
    
    for (const order of processedOrders) {
      // Skip orders without P.Order#
      if (!order.pOrderNumber) {
        console.error(`❌ Order SKIPPED - Missing P.Order#: "${(order.originalData as any)?.['Order #'] || 'Unknown'}"`)
        continue
      }

      console.log(`🔍 Processing order with unique P.Order#: ${order.pOrderNumber}`)
      
      // Extract the single item from this processed order
      const orderItems = await this.extractOrderItems(order)
      
      // Each processed order represents ONE item with its unique P.Order#
      for (const item of orderItems) {
        // Skip Stickers
        if (item.productType === 'Stickers') {
          console.log(`🔍 SKIPPING Stickers item: ${item.sku}`)
          continue
        }
        
        // Get shipment number from optimization or use P.Order# as fallback
        const shipmentNumber = order.optimizedShipping?.shipmentNumber || order.pOrderNumber
        
        console.log(`🔍 ✅ Creating export record: P.Order# ${order.pOrderNumber}, SKU ${item.sku}, Shipment ${shipmentNumber}`)
        
        // Create export field with the unique P.Order#
        try {
          const exportField = await this.mapOrderToExportField(
            order,
            item,
            shopAccount,
            defaultWarehouse,
            includeShipping,
            shipmentNumber,
            convertRmbToUsd
          )
          
          exportData.push(exportField)
          simpleExportItems++
        } catch (error) {
          console.error(`❌ Failed to create export field for P.Order# ${order.pOrderNumber}:`, error)
        }
      }
    }

    console.log(`🔍 FIXED: Generated ${exportData.length} export records with unique P.Order#s (${simpleExportItems} items processed)`)

    // DIAGNOSTIC: Final summary
    console.log(`🔍 FINAL DIAGNOSTIC SUMMARY:`)
    console.log(`  Simple export items processed: ${simpleExportItems}`)
    console.log(`  Export data length: ${exportData.length}`)
    console.log(`  🎯 Each export record now has a unique P.Order# from P.Order# generation`)

    return exportData
  }

  /**
   * Apply shipment-level value distribution for regions with maximum value limits
   */
  private async applyShipmentValueDistribution(
    allItems: Array<{
      order: ProcessedOrder
      item: {
        sku: string
        quantity: number
        unitPrice: number
        productType: string
        color: string
        size: string
      }
      shipmentNumber: string
      countryCode: string
    }>
  ): Promise<Array<{
    order: ProcessedOrder
    item: {
      sku: string
      quantity: number
      unitPrice: number
      productType: string
      color: string
      size: string
    }
    adjustedUnitPrice: number
    shipmentNumber: string
  }>> {
    // Group items by shipment
    const shipmentGroups = new Map<string, typeof allItems>()
    
    for (const itemData of allItems) {
      const key = itemData.shipmentNumber
      if (!shipmentGroups.has(key)) {
        shipmentGroups.set(key, [])
      }
      shipmentGroups.get(key)!.push(itemData)
    }

    const result: Array<{
      order: ProcessedOrder
      item: {
        sku: string
        quantity: number
        unitPrice: number
        productType: string
        color: string
        size: string
      }
      adjustedUnitPrice: number
      shipmentNumber: string
    }> = []

    // Process each shipment group
    for (const [shipmentNumber, items] of Array.from(shipmentGroups.entries())) {
      if (items.length === 0) continue

      // Get country and product type from first item (all items in shipment should have same country)
      const firstItem = items[0]
      const countryCode = firstItem.countryCode.toUpperCase()
      const productType = firstItem.item.productType

      console.log(`Processing shipment ${shipmentNumber} with ${items.length} items for ${productType} to ${countryCode}`)

      // Check if this country/product has shipment value requirements
      const shipmentRequiredValue = await productsService.getShipmentRequiredValue(productType, countryCode)
      
      if (shipmentRequiredValue > 0) {
        // Apply maximum value distribution for AU/CA/EU countries
        console.log(`Applying shipment value distribution: ${shipmentRequiredValue} across ${items.length} items`)
        
        // Calculate value per item to reach the maximum shipment value
        const valuePerItem = parseFloat((shipmentRequiredValue / items.length).toFixed(2))
        
        console.log(`Setting each item value to $${valuePerItem} (${shipmentRequiredValue} ÷ ${items.length})`)
        
        for (const itemData of items) {
          result.push({
            order: itemData.order,
            item: itemData.item,
            adjustedUnitPrice: valuePerItem,
            shipmentNumber: itemData.shipmentNumber
          })
        }
      } else {
        // Use original values for US and other countries
        console.log(`Using original values for ${countryCode} (no shipment limit)`)
        
        for (const itemData of items) {
          result.push({
            order: itemData.order,
            item: itemData.item,
            adjustedUnitPrice: itemData.item.unitPrice,
            shipmentNumber: itemData.shipmentNumber
          })
        }
      }
    }

    return result
  }

  /**
   * Product type mapping cache
   */
  private productTypeMappingCache: Array<{
    canonical_name: string;
    aliases: string[];
  }> | null = null;

  /**
   * Load product type mappings from storage
   */
  private async loadProductTypeMappings(): Promise<Array<{
    canonical_name: string;
    aliases: string[];
  }>> {
    if (this.productTypeMappingCache) {
      console.log('Using cached product type mappings:', this.productTypeMappingCache.length, 'mappings');
      return this.productTypeMappingCache;
    }

    try {
      console.log('Loading product type mappings from storage...');
      const mappings = await storage.get<Array<{
        canonical_name: string;
        aliases: string[];
      }>>(STORES.MAPPINGS, 'product-type-mappings');
      
      console.log('Retrieved mappings from storage:', mappings ? mappings.length : 0, 'mappings');
      this.productTypeMappingCache = mappings || [];
      
      if ((this.productTypeMappingCache || []).length === 0) {
        console.warn('No product type mappings found in storage - attempting to load from API');
        
        // Fallback: try to load from API
        try {
          const response = await fetch('/api/data/mappings');
          if (response.ok) {
            const data = await response.json();
            this.productTypeMappingCache = data.productTypeMappings || [];
            console.log('Loaded mappings from API:', this.productTypeMappingCache?.length || 0, 'mappings');
            
            // Store in cache for future use
            if (this.productTypeMappingCache && this.productTypeMappingCache.length > 0) {
              await storage.set(STORES.MAPPINGS, 'product-type-mappings', this.productTypeMappingCache);
            }
          }
        } catch (apiError) {
          console.error('Failed to load mappings from API:', apiError);
        }
      }
      
      return this.productTypeMappingCache || [];
    } catch (error) {
      console.error('Error loading product type mappings:', error);
      return [];
    }
  }

  /**
   * Normalize product type to match database format using existing mappings
   */
  private async normalizeProductType(productType: string): Promise<string> {
    if (!productType) return ''
    
    const mappings = await this.loadProductTypeMappings();
    
    // Search through all mappings to find a match
    for (const mapping of mappings) {
      // Check if the product type matches any alias (case-insensitive)
      const matchedAlias = mapping.aliases.find(alias => 
        alias.toLowerCase() === productType.toLowerCase()
      );
      
      if (matchedAlias) {
        console.log(`Mapped product type: "${productType}" -> "${mapping.canonical_name}" (via alias: "${matchedAlias}")`)
        return mapping.canonical_name;
      }
    }
    
    // Fallback: return the original product type (preserve case for database lookup)
    console.log(`No mapping found, using original: "${productType}"`)
    return productType
  }

  /**
   * Get country-specific product value from Product Values Database
   */
  private async getCountrySpecificProductValue(
    productType: string, 
    countryCode: string
  ): Promise<number | null> {
    try {
      // Normalize product type to match database format
      const normalizedProductType = await this.normalizeProductType(productType)
      
      // Map European countries to 'europe' for database lookup
      const upperCountryCode = countryCode.toUpperCase()
      const isEuropeanCountry = EUROPEAN_COUNTRIES.includes(upperCountryCode)
      const lookupCountryCode = isEuropeanCountry ? 'europe' : upperCountryCode
      
      console.log(`Looking up product value for: ${normalizedProductType} in ${lookupCountryCode}${isEuropeanCountry ? ` (${upperCountryCode} mapped to europe)` : ''}`)
      
      const productValues = await productsService.getProductValues(normalizedProductType, lookupCountryCode)
      if (productValues && productValues.product_value > 0) {
        console.log(`Found country-specific value: $${productValues.product_value}`)
        return productValues.product_value
      }
      
      // Try 'others' as fallback if specific country not found
      if (lookupCountryCode !== 'others') {
        console.log(`Trying fallback 'others' for ${normalizedProductType}`)
        const fallbackValues = await productsService.getProductValues(normalizedProductType, 'others')
        if (fallbackValues && fallbackValues.product_value > 0) {
          console.log(`Found fallback value: $${fallbackValues.product_value}`)
          return fallbackValues.product_value
        }
      }
      
      console.log(`No product value found for ${normalizedProductType} in ${lookupCountryCode}`)
      return null
    } catch (error) {
      console.error('Error getting country-specific product value:', error)
      return null
    }
  }

  /**
   * Extract product value from order data with multiple fallback options
   * Now includes country-specific values from Product Values Database
   */
  private async extractProductValue(
    data: any, 
    productType: string = '', 
    countryCode: string = ''
  ): Promise<number> {
    // First, try to get country-specific value from Product Values Database
    if (productType && countryCode) {
      const countrySpecificValue = await this.getCountrySpecificProductValue(productType, countryCode)
      if (countrySpecificValue !== null) {
        console.log(`Using country-specific value $${countrySpecificValue} for ${productType} in ${countryCode}`)
        return countrySpecificValue
      }
    }

    // Fallback to original CSV data fields
    const possibleFields = [
      'Unit Price',
      'unit_price', 
      'Price',
      'price',
      'Product Value',
      'product_value',
      'Item Price',
      'item_price',
      'Value',
      'value',
      'Cost',
      'cost'
    ]

    for (const field of possibleFields) {
      const value = parseFloat(data[field])
      if (!isNaN(value) && value > 0) {
        console.log(`Using CSV field value $${value} from field '${field}' for ${productType}`)
        return value
      }
    }

    // If no valid price found, log a warning and return a minimum value
    console.warn(`No valid product value found for SKU: ${data.SKU || 'Unknown'}, Order: ${data['Order #'] || 'Unknown'}, Product: ${productType}, Country: ${countryCode}`)
    
    // Return minimum customs value instead of 0
    return PRODUCT_VALUE_CONFIG.MIN_CUSTOMS_VALUE
  }

  /**
   * Calculate declared value for customs based on quantity and unit price
   */
  private calculateDeclaredValue(unitPrice: number, quantity: number): number {
    const totalValue = unitPrice * quantity
    
    // Ensure minimum value for customs (some countries require minimum $1)
    return Math.max(totalValue, PRODUCT_VALUE_CONFIG.MIN_CUSTOMS_VALUE)
  }

  /**
   * Validate product value for reasonableness
   */
  private validateProductValue(value: number, productType: string, sku: string): boolean {
    // Skip validation if disabled
    if (!PRODUCT_VALUE_CONFIG.VALIDATION_ENABLED) {
      return true
    }
    
    // Basic validation rules
    const minValue = 0.01  // 1 cent minimum
    const maxValue = PRODUCT_VALUE_CONFIG.MAX_REASONABLE_VALUE
    
    if (value < minValue) {
      console.warn(`Product value too low ($${value}) for SKU: ${sku}`)
      return false
    }
    
    if (value > maxValue) {
      console.warn(`Product value very high ($${value}) for SKU: ${sku} - please verify`)
      // Don't reject, just warn for high values
    }
    
    return true
  }

  /**
   * Extract individual items from processed order
   */
  private async extractOrderItems(order: ProcessedOrder): Promise<Array<{
    sku: string
    quantity: number
    unitPrice: number
    productType: string
    color: string
    size: string
  }>> {
    const items: Array<{
      sku: string
      quantity: number
      unitPrice: number
      productType: string
      color: string
      size: string
    }> = []

    // Extract from original order data if available
    if (order.originalData) {
      const data = order.originalData as any
      const sku = data.SKU || ''
      const quantity = parseInt(data.Quantity) || 1
      const productType = data['Product Type'] || ''
      const countryCode = data['Shipping Country'] || ''
      
      // Debug logging
      console.log('Extracting order item:', {
        sku,
        productType,
        countryCode,
        availableFields: Object.keys(data)
      })
      
      // Get country-specific product value
      const unitPrice = await this.extractProductValue(data, productType, countryCode)
      
      // Validate the extracted price
      this.validateProductValue(unitPrice, productType, sku)
      
      items.push({
        sku,
        quantity,
        unitPrice,
        productType,
        color: data.Color || '',
        size: data['Eu SIZE'] || ''
      })
    }

    return items
  }

  /**
   * Map order data to Dianxiaomi export field format
   */
  private async mapOrderToExportField(
    order: ProcessedOrder,
    item: {
      sku: string
      quantity: number
      unitPrice: number
      productType: string
      color: string
      size: string
    },
    shopAccount: string,
    defaultWarehouse: string,
    includeShipping: boolean,
    shipmentNumber?: string,
    convertRmbToUsd?: (rmbAmount: number) => number
  ): Promise<DianxiaomiExportField> {
    const data = order.originalData as any
    
    // Get product names
    const productNames = this.getProductNames(item.productType)
    
    // Get carrier code
    const carrierCode = this.getCarrierCode(order.optimizedShipping?.selectedCarrier || '')
    
    // Calculate declared weight in grams - use Product Database weight, not CSV weight
    let declaredWeightG = 500 // Default fallback weight
    
    try {
      // First, normalize the product type using the proper normalization method
      const normalizedProductType = await this.normalizeProductType(item.productType)
      
      // Normalize the size (database uses "One size" not "One Size")
      let normalizedSize = item.size
      if (item.size === 'One Size') {
        normalizedSize = 'One size'
        console.log(`🔄 Normalized size: "${item.size}" → "${normalizedSize}"`)
      }
      
      // Create product ID from normalized product type and size
      const productId = `${normalizedProductType}${normalizedSize}`
      console.log(`🔍 Looking up product: "${productId}" (original: "${item.productType}${item.size}")`)
      
      const product = await productsService.getProduct(productId)
      
      if (product && product.weight) {
        // Use Product Database weight (in kg) and convert to grams
        declaredWeightG = Math.round(product.weight * 1000 * item.quantity)
        console.log(`✅ Found product ${productId}: ${product.weight}kg → ${declaredWeightG}g`)
      } else {
        console.warn(`❌ Product not found in database: "${productId}", trying variations...`)
        
        // Try comprehensive variations
        const variations = [
          // Original combinations
          `${item.productType}${item.size}`,
          `${item.productType}${normalizedSize}`,
          `${normalizedProductType}${item.size}`,
          `${normalizedProductType}${normalizedSize}`,
          // Case variations
          `${item.productType.toLowerCase()}${item.size}`,
          `${item.productType.toLowerCase()}${normalizedSize}`,
          `${normalizedProductType.toLowerCase()}${item.size}`,
          `${normalizedProductType.toLowerCase()}${normalizedSize}`,
          // Title case variations
          `${item.productType.charAt(0).toUpperCase() + item.productType.slice(1).toLowerCase()}${item.size}`,
          `${item.productType.charAt(0).toUpperCase() + item.productType.slice(1).toLowerCase()}${normalizedSize}`,
          `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${item.size}`,
          `${normalizedProductType.charAt(0).toUpperCase() + normalizedProductType.slice(1).toLowerCase()}${normalizedSize}`
        ]
        
        console.log(`🔍 Trying ${variations.length} variations for "${item.productType}" + "${item.size}"`)
        
        for (const variation of variations) {
          if (variation === productId) continue // Skip the one we already tried
          
          const testProduct = await productsService.getProduct(variation)
          if (testProduct && testProduct.weight) {
            console.log(`💡 Found alternative: "${variation}" with weight ${testProduct.weight}kg`)
            declaredWeightG = Math.round(testProduct.weight * 1000 * item.quantity)
            break
          }
        }
        
        if (declaredWeightG === 500) {
          console.error(`❌ All ${variations.length} variations failed for "${item.productType}" + "${item.size}", using fallback weight 500g`)
        }
      }
    } catch (error) {
      console.error(`Error getting product weight for ${item.productType} size ${item.size}:`, error)
    }

    // Get seller-specific IOSS number for EU member states only
    const seller = data?.Seller || ''
    const countryCode = data?.['Shipping Country'] || ''
    const iossNumber = this.getIOSSNumber(seller, countryCode)

    // Determine final shipment number with clear priority
    const finalShipmentNumber = shipmentNumber || order.optimizedShipping?.shipmentNumber || ''
    console.log(`🔍 Final shipment assignment: ${item.sku} → ${finalShipmentNumber} (from: ${shipmentNumber ? 'parameter' : order.optimizedShipping?.shipmentNumber ? 'order.optimizedShipping' : 'fallback'})`)
    
    return {
      shipment_number: finalShipmentNumber,
      order_number: order.pOrderNumber || '',
      shop_account: shopAccount,
      p_order_number: order.pOrderNumber || '',
      sku: item.sku,
      attributes: this.formatAttributes(item.size, item.color),
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_shipping: includeShipping && convertRmbToUsd 
        ? convertRmbToUsd(order.optimizedShipping?.totalCost || 0) 
        : (includeShipping ? (order.optimizedShipping?.totalCost || 0) : 0),
      currency: 'USD',
      buyer_specified_logistics: carrierCode,
      shipping_warehouse: defaultWarehouse,
      buyer_name: data?.['Shipping Full Name'] || '',
      address1: data?.['Shipping Address 1'] || '',
      address2: data?.['Shipping Address 2'] || '',
      city: data?.['Shipping City'] || '',
      province_state: data?.['Shipping State/Province'] || '',
      country_code: data?.['Shipping Country'] || '',
      postal_code: data?.['Shipping Postal Code'] || '',
      phone: this.convertScientificToPhone(data?.['Shipping Phone']),
      mobile: this.convertScientificToPhone(data?.['Shipping Phone']),
      email: data?.['Email Address'] || '',
      buyer_tax_number: '',
      house_number: '',
      company_name: data?.Company || '',
      order_notes: '',
      image_url: '',
      sales_link: '',
      chinese_customs_name: productNames.chinese,
      english_customs_name: this.formatCustomsName(item.productType, order.pOrderNumber),
      declared_value_usd: this.calculateDeclaredValue(item.unitPrice, item.quantity),
      declared_weight_g: declaredWeightG,
      material: '',
      purpose: '',
      hs_code: await this.getHSCode(item.productType, order.optimizedShipping?.selectedCarrier),
      customs_attributes: '',
      seller_tax_number_ioss: iossNumber
    }
  }

  /**
   * Get product names in Chinese and English
   */
  private getProductNames(productType: string): { chinese: string; english: string } {
    const lowerType = productType.toLowerCase()
    
    for (const [key, value] of Object.entries(PRODUCT_NAME_MAPPING)) {
      if (lowerType.includes(key)) {
        return value
      }
    }
    
    return PRODUCT_NAME_MAPPING.default
  }

  /**
   * Get carrier code for Dianxiaomi
   */
  private getCarrierCode(carrierName: string): string {
    for (const [key, value] of Object.entries(CARRIER_CODE_MAPPING)) {
      if (carrierName.includes(key)) {
        return value
      }
    }
    return 'YUN' // Default to YUN if no match
  }

  /**
   * Get shipment carrier code for shipment number generation (matches ShipmentNumberGenerator logic)
   */
  private getShipmentCarrierCode(carrierName: string): string {
    console.log(`🔍 DianxiaomiExporter: Looking up shipment carrier code for "${carrierName}"`)
    
    // Map carrier names from optimization result to shipment codes
    // These are the carrier names that come from the optimization engine
    const shipmentCarrierMapping: {[key: string]: string} = {
      'China Post': 'e',       // e-packet
      'SF Express': 'sd',      // SF EXDCD 
      'YUN': 'y',             // Yun
      'DHL': 'd',             // DHL
      '4PX': 'px'             // 4PX
    }
    
    // Try exact match first
    const exactCode = shipmentCarrierMapping[carrierName]
    if (exactCode) {
      console.log(`✅ DianxiaomiExporter: Found exact carrier code "${exactCode}" for carrier "${carrierName}"`)
      return exactCode
    }
    
    // Try partial match
    for (const [key, code] of Object.entries(shipmentCarrierMapping)) {
      if (carrierName.includes(key) || key.includes(carrierName)) {
        console.log(`✅ DianxiaomiExporter: Found partial carrier code "${code}" for carrier "${carrierName}" (matched with "${key}")`)
        return code
      }
    }
    
    // Default fallback
    console.warn(`⚠️ DianxiaomiExporter: No carrier code found for "${carrierName}", defaulting to 'e'`)
    return 'e' // Default to e-packet
  }

  /**
   * Process order number like ShipmentNumberGenerator does:
   * 1. Removes split suffixes (-S1, -S2, etc)
   * 2. For parts with letters, keeps only the first letter
   */
  private processOrderNumber(orderNumber: string): string {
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
   * Convert scientific notation phone numbers back to normal format
   */
  private convertScientificToPhone(phoneValue: any): string {
    if (!phoneValue) return ''
    
    const phoneStr = phoneValue.toString()
    
    // Check if it's in scientific notation (contains E+ or e+)
    if (phoneStr.match(/^\d+\.?\d*[eE][+\-]\d+$/)) {
      try {
        // Convert scientific notation to number, then to string without decimals
        const phoneNumber = Math.round(parseFloat(phoneStr)).toString()
        console.log(`Converted scientific notation ${phoneStr} to ${phoneNumber}`)
        return `'${phoneNumber}` // Prefix with quote to prevent Excel conversion
      } catch (error) {
        console.warn(`Failed to convert scientific notation phone: ${phoneStr}`, error)
        return `'${phoneStr}` // Return as-is with quote prefix
      }
    }
    
    // If it's already a regular phone number, just add quote prefix
    return phoneStr.startsWith("'") ? phoneStr : `'${phoneStr}`
  }

  /**
   * Format size and color attributes
   */
  private formatAttributes(size: string, color: string): string {
    const attrs = []
    if (size) attrs.push(`Size: ${size}`)
    if (color) attrs.push(`Color: ${color}`)
    return attrs.join(', ')
  }

  /**
   * Format customs name with ProductType-P.OrderNumber format, limited to 20 characters
   */
  private formatCustomsName(productType: string, pOrderNumber: string): string {
    const customsName = `${productType}-${pOrderNumber}`
    
    // Limit to 20 characters maximum
    if (customsName.length > 20) {
      return customsName.substring(0, 20)
    }
    
    return customsName
  }

  /**
   * Get IOSS number based on seller and country
   * Only applies IOSS to EU member states with seller-specific numbers
   */
  private getIOSSNumber(seller: string, countryCode: string): string {
    // Only apply IOSS to EU member states
    if (!EU_MEMBER_STATES.includes(countryCode.toUpperCase())) {
      return ''
    }
    
    // Return seller-specific IOSS or default
    return IOSS_MAPPING[seller as keyof typeof IOSS_MAPPING] || IOSS_MAPPING.default
  }

  /**
   * Get HS code format configuration from configurable rules
   */
  private async getHSCodeFormats(): Promise<{[carrierName: string]: {format_pattern: string, separator: string, total_digits: number}} | null> {
    try {
      const response = await fetch('/api/configurable-rules')
      if (response.ok) {
        const rules = await response.json()
        const hsCodeRule = rules.find((rule: any) => rule.type === 'hs_code_formats')
        return hsCodeRule?.formats || null
      }
      return null
    } catch (error) {
      console.error('Error fetching HS code formats from configurable rules:', error)
      return null
    }
  }

  /**
   * Format HS code according to carrier-specific format settings
   */
  private async formatHSCode(baseHSCode: string, carrierName: string): Promise<string> {
    try {
      const formats = await this.getHSCodeFormats()
      const formatConfig = formats?.[carrierName] || formats?.['default']
      
      if (!formatConfig) {
        return baseHSCode // Return original if no format config
      }

      // Remove any existing separators to get clean digits
      const cleanCode = baseHSCode.replace(/[^0-9]/g, '')
      
      // Ensure we have the right number of digits
      const paddedCode = cleanCode.padStart(formatConfig.total_digits, '0').substring(0, formatConfig.total_digits)
      
      // Apply the format pattern
      let formattedCode = ''
      let digitIndex = 0
      
      for (let i = 0; i < formatConfig.format_pattern.length; i++) {
        const char = formatConfig.format_pattern[i]
        if (char === 'X' && digitIndex < paddedCode.length) {
          formattedCode += paddedCode[digitIndex]
          digitIndex++
        } else if (char !== 'X') {
          formattedCode += char
        }
      }
      
      return formattedCode || baseHSCode
    } catch (error) {
      console.error('Error formatting HS code:', error)
      return baseHSCode // Return original on error
    }
  }

  /**
   * Get HS code based on product type and format for specific carrier
   */
  private async getHSCode(productType: string, carrierName?: string): Promise<string> {
    let baseHSCode = '9999.99.99' // Default/unknown
    
    try {
      // First, normalize the product type using existing mappings (e.g. "Slipon" -> "Slipons")
      const normalizedProductType = await this.normalizeProductType(productType)
      console.log(`DianxiaomiExporter: Normalized product type: "${productType}" -> "${normalizedProductType}"`)
      
      // Try to get HS code from product database using normalized product type
      const dbHSCode = await productsService.getHSCodeByProductType(normalizedProductType)
      if (dbHSCode) {
        console.log(`DianxiaomiExporter: Using HS code from database: ${dbHSCode} for ${normalizedProductType}`)
        baseHSCode = dbHSCode
      } else {
        // Fallback to hardcoded logic if normalized product type not found in database
        console.log(`DianxiaomiExporter: Product type ${normalizedProductType} not found in database, using hardcoded logic`)
        const lowerType = normalizedProductType.toLowerCase()
        
        if (lowerType.includes('shoe') || lowerType.includes('boot') || lowerType.includes('sneaker')) {
          baseHSCode = '6404.19.90'
        } else if (lowerType.includes('shirt') || lowerType.includes('clothing')) {
          baseHSCode = '6109.10.00'
        } else if (lowerType.includes('bag')) {
          baseHSCode = '4202.92.90'
        }
        
        console.log(`DianxiaomiExporter: Using hardcoded HS code: ${baseHSCode} for ${normalizedProductType}`)
      }
    } catch (error) {
      console.error(`DianxiaomiExporter: Error looking up HS code for ${productType}:`, error)
      // Keep default 9999.99.99 on error
    }
    
    // Apply carrier-specific formatting if carrier is specified
    if (carrierName) {
      return await this.formatHSCode(baseHSCode, carrierName)
    }
    
    return baseHSCode
  }

  /**
   * Convert export data to TSV format
   */
  public convertToTSV(exportData: DianxiaomiExportField[]): string {
    // Headers from updated Dianxiaomi template (columns A to AL)
    const headers = [
      '*订单号', '*店铺账号', '*sku', '属性 (可填写SKU尺寸、颜色等)', '*数量 （大于0的整数）',
      '*单价', '总运费', '币种（默认USD）', '买家指定物流', '发货仓库', '*买家姓名',
      '*地址1', '地址2', '*城市', '*省/州', '*国家二字码', '*邮编', '电话', '手机',
      'E-mail', '买家税号', '门牌号', '公司名', '买家备注', '图片网址', '售出链接',
      '中文报关名', '英文报关名', '申报金额（USD）', '申报重量（g）', '材质', '用途',
      '海关编码', '报关属性', '卖家税号（IOSS）', '下单时间（北京时间）', '客服备注', '拣货备注'
    ]

    // Convert data to TSV rows with correct column mapping
    const rows = exportData.map(item => [
      item.shipment_number || '', // Column A: *订单号 -> Shipment# 
      item.shop_account, // Column B: *店铺账号 -> Shop Account
      item.p_order_number || '', // Column C: *sku -> P.Order#
      '', // Column D: 属性 -> Always empty
      item.quantity.toString(), // Column E: *数量 -> Quantity
      item.unit_price.toFixed(2), // Column F: *单价 -> Product value
      '', // Column G: 总运费 -> Always empty
      item.currency, // Column H: 币种 -> Currency
      item.buyer_specified_logistics, // Column I: 买家指定物流 -> Buyer Specified Logistics
      item.shipping_warehouse, // Column J: 发货仓库 -> Shipping Warehouse
      item.buyer_name, // Column K: *买家姓名 -> Buyer Name
      item.address1, // Column L: *地址1 -> Address 1
      item.address2, // Column M: 地址2 -> Address 2
      item.city, // Column N: *城市 -> City
      item.province_state, // Column O: *省/州 -> Province/State
      item.country_code, // Column P: *国家二字码 -> Country Code
      item.postal_code, // Column Q: *邮编 -> Postal Code
      item.phone || "'18305944019", // Column R: 电话 -> Phone with fallback
      item.mobile || "'18305944019", // Column S: 手机 -> Mobile with fallback
      item.email, // Column T: E-mail -> Email
      item.buyer_tax_number, // Column U: 买家税号 -> Buyer Tax Number
      item.house_number, // Column V: 门牌号 -> House Number
      item.company_name, // Column W: 公司名 -> Company Name
      item.order_notes, // Column X: 买家备注 -> Order Notes
      item.image_url, // Column Y: 图片网址 -> Image URL
      item.sales_link, // Column Z: 售出链接 -> Sales Link
      item.chinese_customs_name, // Column AA: 中文报关名 -> Chinese Customs Name
      item.english_customs_name, // Column AB: 英文报关名 -> English Customs Name
      item.unit_price.toFixed(2), // Column AC: 申报金额 -> Product value (duplicate)
      item.declared_weight_g.toString(), // Column AD: 申报重量 -> Declared Weight
      item.material, // Column AE: 材质 -> Material
      item.purpose, // Column AF: 用途 -> Purpose
      item.hs_code, // Column AG: 海关编码 -> HS Code
      item.customs_attributes, // Column AH: 报关属性 -> Customs Attributes
      item.seller_tax_number_ioss, // Column AI: 卖家税号 -> Seller Tax Number IOSS
      '', // Column AJ: 下单时间（北京时间） -> Order Time (Beijing Time)
      '', // Column AK: 客服备注 -> Customer Service Notes
      '' // Column AL: 拣货备注 -> Picking Notes
    ])

    // Combine headers and rows
    const allRows = [headers, ...rows]
    return allRows.map(row => row.join('\t')).join('\n')
  }

  /**
   * Convert export data to Excel (XLSX) format
   */
  public convertToXLSX(exportData: DianxiaomiExportField[]): ArrayBuffer {
    // Headers from updated Dianxiaomi template (columns A to AL)
    const headers = [
      '*订单号', '*店铺账号', '*sku', '属性 (可填写SKU尺寸、颜色等)', '*数量 （大于0的整数）',
      '*单价', '总运费', '币种（默认USD）', '买家指定物流', '发货仓库', '*买家姓名',
      '*地址1', '地址2', '*城市', '*省/州', '*国家二字码', '*邮编', '电话', '手机',
      'E-mail', '买家税号', '门牌号', '公司名', '买家备注', '图片网址', '售出链接',
      '中文报关名', '英文报关名', '申报金额（USD）', '申报重量（g）', '材质', '用途',
      '海关编码', '报关属性', '卖家税号（IOSS）', '下单时间（北京时间）', '客服备注', '拣货备注'
    ]

    // Convert data to Excel-compatible rows with correct column mapping
    const rows = exportData.map(item => [
      item.shipment_number || '', // Column A: *订单号 -> Shipment# 
      item.shop_account, // Column B: *店铺账号 -> Shop Account
      item.p_order_number || '', // Column C: *sku -> P.Order#
      '', // Column D: 属性 -> Always empty
      item.quantity, // Column E: *数量 -> Quantity
      parseFloat(item.unit_price.toFixed(2)), // Column F: *单价 -> Product value
      '', // Column G: 总运费 -> Always empty
      item.currency, // Column H: 币种 -> Currency
      item.buyer_specified_logistics, // Column I: 买家指定物流 -> Buyer Specified Logistics
      item.shipping_warehouse, // Column J: 发货仓库 -> Shipping Warehouse
      item.buyer_name, // Column K: *买家姓名 -> Buyer Name
      item.address1, // Column L: *地址1 -> Address 1
      item.address2, // Column M: 地址2 -> Address 2
      item.city, // Column N: *城市 -> City
      item.province_state, // Column O: *省/州 -> Province/State
      item.country_code, // Column P: *国家二字码 -> Country Code
      item.postal_code, // Column Q: *邮编 -> Postal Code
      item.phone || "'18305944019", // Column R: 电话 -> Phone with fallback
      item.mobile || "'18305944019", // Column S: 手机 -> Mobile with fallback
      item.email, // Column T: E-mail -> Email
      item.buyer_tax_number, // Column U: 买家税号 -> Buyer Tax Number
      item.house_number, // Column V: 门牌号 -> House Number
      item.company_name, // Column W: 公司名 -> Company Name
      item.order_notes, // Column X: 买家备注 -> Order Notes
      item.image_url, // Column Y: 图片网址 -> Image URL
      item.sales_link, // Column Z: 售出链接 -> Sales Link
      item.chinese_customs_name, // Column AA: 中文报关名 -> Chinese Customs Name
      item.english_customs_name, // Column AB: 英文报关名 -> English Customs Name
      parseFloat(item.unit_price.toFixed(2)), // Column AC: 申报金额 -> Product value (duplicate)
      item.declared_weight_g, // Column AD: 申报重量 -> Declared Weight
      item.material, // Column AE: 材质 -> Material
      item.purpose, // Column AF: 用途 -> Purpose
      item.hs_code, // Column AG: 海关编码 -> HS Code
      item.customs_attributes, // Column AH: 报关属性 -> Customs Attributes
      item.seller_tax_number_ioss, // Column AI: 卖家税号 -> Seller Tax Number IOSS
      '', // Column AJ: 下单时间（北京时间） -> Order Time (Beijing Time)
      '', // Column AK: 客服备注 -> Customer Service Notes
      '' // Column AL: 拣货备注 -> Picking Notes
    ])

    // Combine headers and rows
    const worksheetData = [headers, ...rows]

    // Create a new workbook and worksheet
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

    // Set column widths for better readability
    const columnWidths = [
      { wch: 15 }, // Order Number
      { wch: 15 }, // Shop Account
      { wch: 20 }, // SKU
      { wch: 25 }, // Attributes
      { wch: 8 },  // Quantity
      { wch: 10 }, // Unit Price
      { wch: 10 }, // Total Shipping
      { wch: 8 },  // Currency
      { wch: 15 }, // Buyer Specified Logistics
      { wch: 15 }, // Shipping Warehouse
      { wch: 20 }, // Buyer Name
      { wch: 30 }, // Address 1
      { wch: 30 }, // Address 2
      { wch: 15 }, // City
      { wch: 15 }, // Province/State
      { wch: 8 },  // Country Code
      { wch: 10 }, // Postal Code
      { wch: 15 }, // Phone
      { wch: 15 }, // Mobile
      { wch: 25 }, // Email
      { wch: 15 }, // Buyer Tax Number
      { wch: 10 }, // House Number
      { wch: 20 }, // Company Name
      { wch: 30 }, // Order Notes
      { wch: 30 }, // Image URL
      { wch: 30 }, // Sales Link
      { wch: 20 }, // Chinese Customs Name
      { wch: 25 }, // English Customs Name
      { wch: 12 }, // Declared Value USD
      { wch: 12 }, // Declared Weight G
      { wch: 15 }, // Material
      { wch: 15 }, // Purpose
      { wch: 12 }, // HS Code
      { wch: 20 }, // Customs Attributes
      { wch: 20 }, // Seller Tax Number IOSS
      { wch: 20 }, // Order Time (Beijing Time)
      { wch: 25 }, // Customer Service Notes
      { wch: 25 }  // Picking Notes
    ]

    worksheet['!cols'] = columnWidths

    // Add the worksheet to the workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Dianxiaomi Export')

    // Generate Excel file as ArrayBuffer
    return XLSX.write(workbook, { 
      bookType: 'xlsx', 
      type: 'array',
      compression: true 
    })
  }

  /**
   * Map carrier names to shipment codes (matches ShipmentNumberGenerator logic)
   */
  private getCarrierCodeForShipment(carrierName: string): string {
    const carrierMapping: {[key: string]: string} = {
      'China Post': 'e',       // Maps to 'CP e-packet' -> 'e'
      'SF Express': 'sd',      // Maps to 'SF EXDCD' -> 'sd'
      'YUN': 'y',             // Maps to 'Yun' -> 'y'
      'DHL': 'd',             // Maps to 'DHL' -> 'd'
      '4PX': 'px'             // Maps to '4PX' -> 'px'
    }
    
    // Try exact match first
    const exactCode = carrierMapping[carrierName]
    if (exactCode) {
      return exactCode
    }
    
    // Try partial match
    for (const [key, code] of Object.entries(carrierMapping)) {
      if (carrierName.includes(key) || key.includes(carrierName)) {
        return code
      }
    }
    
    // Default fallback
    return 'e'
  }

  /**
   * Generate export filename with timestamp
   */
  public generateExportFilename(prefix: string = 'dianxiaomi_export', extension: string = 'xlsx'): string {
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return `${prefix}_${timestamp}.${extension}`
  }
}

export default DianxiaomiExporter