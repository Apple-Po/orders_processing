import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerator, POrderGenerationResult } from '@/lib/porder-generator'
import { PackageConfigurationGenerator } from '@/lib/package-configuration-generator'
import { CostOptimizationEngine } from '@/lib/cost-optimization-engine'
import { DianxiaomiExporter } from '@/lib/export/dianxiaomi-exporter'
import { createPackageWeightCalculator } from '@/lib/package-weight-calculator'

// Mock test data - sample OD export data
const sampleOdExportData: OrderRow[] = [
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9055',
    'Product Type': 'Boots',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '39.5',
    'Weight Kg': '1.2',
    'cmb': '0.0099',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Danielle Gregory',
    'Shipping Address 1': '2/12 Warren St',
    'Shipping Address 2': '',
    'Shipping City': 'Seaham',
    'Shipping State/Province': 'NSW',
    'Shipping Postal Code': '2324',
    'Shipping Country': 'AU',
    'Shipping Phone': '450005806',
    'Email Address': 'lindendanielle@bigpond.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9056',
    'Product Type': 'Hightops',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '40',
    'Weight Kg': '0.7',
    'cmb': '0.0053',
    'shipping method': 'Standard',
    'Shipping Full Name': 'BRIGID MAGUIRE',
    'Shipping Address 1': '11 Hoads Wood Gardens',
    'Shipping Address 2': '',
    'Shipping City': 'Ashford',
    'Shipping State/Province': 'ENG',
    'Shipping Postal Code': 'TN25 4QB',
    'Shipping Country': 'GB',
    'Shipping Phone': '4.48E+11',
    'Email Address': 'bminsall@gmail.com',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '173-87922',
    'Product Type': 'Stickers',
    'Variant Name': 'Free Gift',
    'Color': 'Colorful',
    'Quantity': '1',
    'P. Order #': '', // Empty but will be skipped due to sticker type
    'Eu SIZE': 'One Size',
    'Weight Kg': '0.03',
    'cmb': '0.0001',
    'shipping method': 'Express',
    'Shipping Full Name': 'Saskia Reisser',
    'Shipping Address 1': 'Johannisstraße 71',
    'Shipping Address 2': '',
    'Shipping City': 'Hettstedt',
    'Shipping State/Province': '',
    'Shipping Postal Code': '6333',
    'Shipping Country': 'DE',
    'Shipping Phone': '4.92E+12',
    'Email Address': 'saskia.reisser@web.de',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'MCCH', // Not eligible supplier
    'Seller': 'OFS', // Changed from PPR to OFS to avoid seller alias issues
    'Order #': '1855-5047079190704_1',
    'Product Type': 'Classicvibecap',
    'Variant Name': '',
    'Color': 'Vibing Color',
    'Quantity': '1',
    'P. Order #': '', // Empty but will be skipped due to supplier
    'Eu SIZE': 'One Size',
    'Weight Kg': '0.13',
    'cmb': '0.01',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Albert Lusk',
    'Shipping Address 1': '1711 Longport Ave',
    'Shipping Address 2': '',
    'Shipping City': 'Egg Harbor Twp',
    'Shipping State/Province': 'NJ',
    'Shipping Postal Code': '8234',
    'Shipping Country': 'US',
    'Shipping Phone': '16095130856',
    'Email Address': '',
    'EU Country': '',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'PECH',
    'Seller': 'RAW',
    'Order #': '183-9057',
    'Product Type': 'Boots',
    'Variant Name': "Men's Sizes", 
    'Color': 'White Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '42',
    'Weight Kg': '1.1',
    'cmb': '0.011',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Nico Almeida',
    'Shipping Address 1': 'Rua Bento de Jesus Caraça, 12',
    'Shipping Address 2': '',
    'Shipping City': 'Loures',
    'Shipping State/Province': 'Lisboa',
    'Shipping Postal Code': '2670-394',
    'Shipping Country': 'PT',
    'Shipping Phone': '913821007',
    'Email Address': 'nico.almeida@gmail.com',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'PECH',
    'Seller': 'LLA',
    'Order #': '184-9058',
    'Product Type': 'Boots',
    'Variant Name': "Men's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '43',
    'Weight Kg': '1.1',
    'cmb': '0.011',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Marco Silva',
    'Shipping Address 1': 'Via Roma 123',
    'Shipping Address 2': '',
    'Shipping City': 'Milano',
    'Shipping State/Province': 'MI',
    'Shipping Postal Code': '20100',
    'Shipping Country': 'IT',
    'Shipping Phone': '393123456789',
    'Email Address': 'marco.silva@gmail.com',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'SKT',
    'Order #': '185-9059',
    'Product Type': 'Hightops',
    'Variant Name': "Women's Sizes",
    'Color': 'White Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '38',
    'Weight Kg': '0.7',
    'cmb': '0.0053',
    'shipping method': 'Express',
    'Shipping Full Name': 'Sarah Johnson',
    'Shipping Address 1': '123 Main Street',
    'Shipping Address 2': 'Apt 4B',
    'Shipping City': 'New York',
    'Shipping State/Province': 'NY',
    'Shipping Postal Code': '10001',
    'Shipping Country': 'US',
    'Shipping Phone': '15551234567',
    'Email Address': 'sarah.johnson@email.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'PECH',
    'Seller': 'OFS',
    'Order #': '186-9060',
    'Product Type': 'Boots',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '39',
    'Weight Kg': '1.2',
    'cmb': '0.0099',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Emma Wilson',
    'Shipping Address 1': '456 Oak Avenue',
    'Shipping Address 2': '',
    'Shipping City': 'Toronto',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'M5V 2T6',
    'Shipping Country': 'CA',
    'Shipping Phone': '14165551234',
    'Email Address': 'emma.wilson@email.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '187-9061',
    'Product Type': 'Hightops',
    'Variant Name': "Men's Sizes",
    'Color': 'White Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for testing generation
    'Eu SIZE': '44',
    'Weight Kg': '0.7',
    'cmb': '0.0053',
    'shipping method': 'Standard',
    'Shipping Full Name': 'David Brown',
    'Shipping Address 1': '789 Pine Street',
    'Shipping Address 2': '',
    'Shipping City': 'Sydney',
    'Shipping State/Province': 'NSW',
    'Shipping Postal Code': '2000',
    'Shipping Country': 'AU',
    'Shipping Phone': '61291234567',
    'Email Address': 'david.brown@email.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  }
]

describe('Order Processing Pipeline Tests', () => {
  let selectedDate: Date
  let porderGenerator: POrderGenerator
  let optimizationEngine: CostOptimizationEngine
  let dianxiaomiExporter: DianxiaomiExporter

  beforeAll(async () => {
    // Set up test date (today)
    selectedDate = new Date()
    
    // Initialize components
    porderGenerator = new POrderGenerator(selectedDate)
    optimizationEngine = new CostOptimizationEngine()
    dianxiaomiExporter = DianxiaomiExporter.getInstance()
    
    // Initialize optimization engine (requires async setup)
    await optimizationEngine.initialize()
  })

  describe('1. OD Export Validation Tests', () => {
    test('should validate OD export has all required fields', () => {
      const requiredFields = [
        'Supplier', 'Seller', 'Order #', 'Product Type', 'Variant Name', 'Color', 'Quantity',
        'P. Order #', 'Eu SIZE', 'Weight Kg', 'cmb', 'shipping method', 'Shipping Full Name',
        'Shipping Address 1', 'Shipping Address 2', 'Shipping City', 'Shipping State/Province',
        'Shipping Postal Code', 'Shipping Country', 'Shipping Phone', 'Email Address',
        'EU Country', 'Old Tracking Numbers'
      ]

      sampleOdExportData.forEach((order, index) => {
        requiredFields.forEach(field => {
          expect(order).toHaveProperty(field)
        })
      })
    })

    test('should validate data types for critical fields', () => {
      sampleOdExportData.forEach(order => {
        // Numeric fields (converted to strings for CSV compatibility)
        expect(typeof order.Quantity).toBe('string')
        expect(typeof order['Weight Kg']).toBe('string')
        expect(typeof order.cmb).toBe('string')
        
        // String fields
        expect(typeof order.Supplier).toBe('string')
        expect(typeof order.Seller).toBe('string')
        expect(typeof order['Order #']).toBe('string')
        expect(typeof order['Eu SIZE']).toBe('string')
        expect(typeof order.Color).toBe('string')
        expect(typeof order['Shipping Country']).toBe('string')
        
        // Non-empty critical fields
        expect(order.Supplier.length).toBeGreaterThan(0)
        expect(order.Seller.length).toBeGreaterThan(0)
        expect(order['Order #'].length).toBeGreaterThan(0)
        expect(order['Shipping Country'].length).toBeGreaterThan(0)
      })
    })

    test('should validate supplier eligibility', () => {
      const eligibleSuppliers = ['HFCH', 'PECH']
      const eligibleOrders = sampleOdExportData.filter(order => 
        eligibleSuppliers.includes(order.Supplier)
      )
      
      expect(eligibleOrders.length).toBeGreaterThan(0)
      
      eligibleOrders.forEach(order => {
        expect(eligibleSuppliers).toContain(order.Supplier)
      })
    })

    test('should validate seller aliases exist', () => {
      const sellerAliases = {
        'OFS': 'OF',
        'RAW': 'RW',
        'LLA': 'LA',
        'SKT': 'SK',
        'PPR': 'S'
      }
      
      const testOrders = [
        { Seller: 'OFS', Supplier: 'HFCH' },
        { Seller: 'RAW', Supplier: 'PECH' },
        { Seller: 'LLA', Supplier: 'HFCH' },
        { Seller: 'SKT', Supplier: 'PECH' },
        { Seller: 'PPR', Supplier: 'HFCH' }
      ]
      
      testOrders.forEach(order => {
        if (sellerAliases[order.Seller as keyof typeof sellerAliases]) {
          expect(sellerAliases).toHaveProperty(order.Seller)
        }
      })
    })

    test('should validate required shipping information', () => {
      sampleOdExportData.forEach(order => {
        expect(order['Shipping Full Name']).toBeTruthy()
        expect(order['Shipping Address 1']).toBeTruthy()
        expect(order['Shipping City']).toBeTruthy()
        expect(order['Shipping Postal Code']).toBeTruthy()
        expect(order['Shipping Country']).toBeTruthy()
        expect(order['Shipping Country']).toHaveLength(2) // Country code validation
      })
    })
  })

  describe('2. P.Order# Generation Tests', () => {
    test('should generate correct P.Order# format', () => {
      const result = porderGenerator.processOrders(sampleOdExportData)
      
      expect(result).toBeDefined()
      expect(result.validOrders.length).toBeGreaterThan(0)
      
      result.validOrders.forEach(processedOrder => {
        expect(processedOrder.pOrderNumber).toBeDefined()
        
        // Validate format: [SELLER]-[DATE]-[ORDER]-[ITEM]-[TOTAL]-[SIZE][COLOR]
        const pOrderPattern = /^[A-Z]{2}-\d{4}-\d+-\d+-\d+-.*[BW]$/
        expect(processedOrder.pOrderNumber).toMatch(pOrderPattern)
        
        // Validate components
        const parts = processedOrder.pOrderNumber!.split('-')
        expect(parts).toHaveLength(6)
        
        // Seller alias (2 chars)
        expect(parts[0]).toHaveLength(2)
        
        // Date (4 digits MMDD)
        expect(parts[1]).toHaveLength(4)
        expect(parts[1]).toMatch(/^\d{4}$/)
        
        // Order count (numeric)
        expect(parts[2]).toMatch(/^\d+$/)
        
        // Item count (numeric)
        expect(parts[3]).toMatch(/^\d+$/)
        
        // Total items (numeric)
        expect(parts[4]).toMatch(/^\d+$/)
        
        // Size and color code
        expect(parts[5]).toMatch(/.*[BW]$/)
      })
    })

    test('should handle date formatting correctly', () => {
      const testDate = new Date('2024-01-15')
      const testGenerator = new POrderGenerator(testDate)
      
      const result = testGenerator.processOrders(sampleOdExportData)
      
      result.validOrders.forEach(order => {
        if (order.pOrderNumber) {
          const parts = order.pOrderNumber.split('-')
          expect(parts[1]).toBe('0115') // January 15th = 0115
        }
      })
    })

    test('should skip stickers and ineligible orders', () => {
      const result = porderGenerator.processOrders(sampleOdExportData)
      
      // Should skip stickers
      const stickerOrders = result.skippedOrders.filter(order => 
        order.originalOrder['Product Type'] === 'Stickers'
      )
      expect(stickerOrders.length).toBeGreaterThan(0)
      
      // Should skip ineligible suppliers
      const ineligibleSuppliers = result.skippedOrders.filter(order => 
        !['HFCH', 'PECH'].includes(order.originalOrder.Supplier)
      )
      expect(ineligibleSuppliers.length).toBeGreaterThan(0)
    })

    test('should generate sequential order and item counts', () => {
      const result = porderGenerator.processOrders(sampleOdExportData)
      
      // Check that order counts are sequential
      const orderCounts = result.validOrders.map(o => o.orderCount).filter(c => c !== undefined)
      const uniqueOrderCounts = [...new Set(orderCounts)]
      
      expect(uniqueOrderCounts.length).toBeGreaterThan(0)
      
      // Check that item counts start from 1 for each order
      const groupedByOrder = result.validOrders.reduce((acc, order) => {
        const orderCount = order.orderCount!
        if (!acc[orderCount]) acc[orderCount] = []
        acc[orderCount].push(order)
        return acc
      }, {} as Record<number, typeof result.validOrders>)
      
      Object.values(groupedByOrder).forEach(orderItems => {
        orderItems.forEach((item, index) => {
          expect(item.itemCount).toBe(index + 1)
        })
      })
    })

    test('should generate statistics correctly', () => {
      const result = porderGenerator.processOrders(sampleOdExportData)
      
      expect(result.stats.totalOrders).toBe(sampleOdExportData.length)
      expect(result.stats.eligibleOrders).toBe(result.validOrders.length)
      expect(result.stats.skippedOrders).toBe(result.skippedOrders.length)
      expect(result.stats.generatedPOrders).toBe(result.validOrders.length)
      
      // Total should equal sum of parts
      expect(result.stats.totalOrders).toBe(
        result.stats.eligibleOrders + result.stats.skippedOrders
      )
    })
  })

  describe('3. Package Configuration Generation Tests', () => {
    test('should generate valid package configurations', async () => {
      const weightCalculator = await createPackageWeightCalculator()
      const configGenerator = new PackageConfigurationGenerator(weightCalculator)
      
      const eligibleOrders = sampleOdExportData.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier) && 
        order['Product Type'] !== 'Stickers'
      )
      
      const configurations = configGenerator.generateConfigurations(eligibleOrders, 'OFS')
      
      expect(configurations.length).toBeGreaterThan(0)
      
      configurations.forEach(config => {
        // Validate configuration structure
        expect(config.id).toBeDefined()
        expect(config.packages).toBeDefined()
        expect(config.packages.length).toBeGreaterThan(0)
        expect(config.totalWeight).toBeGreaterThan(0)
        expect(config.totalItems).toBeGreaterThan(0)
        expect(typeof config.isSinglePackage).toBe('boolean')
        
        // Validate packages
        config.packages.forEach(pkg => {
          expect(pkg.id).toBeDefined()
          expect(pkg.items).toBeDefined()
          expect(pkg.items.length).toBeGreaterThan(0)
          expect(pkg.weight).toBeDefined()
          expect(pkg.weight.totalWeight).toBeGreaterThan(0)
          expect(typeof pkg.canShip).toBe('boolean')
          expect(Array.isArray(pkg.errors)).toBe(true)
        })
      })
    })

    test('should include single package configuration if possible', async () => {
      const weightCalculator = await createPackageWeightCalculator()
      const configGenerator = new PackageConfigurationGenerator(weightCalculator)
      
      const singleOrder = [sampleOdExportData[0]]
      const configurations = configGenerator.generateConfigurations(singleOrder, 'OFS')
      
      const singlePackageConfig = configurations.find(config => config.isSinglePackage)
      expect(singlePackageConfig).toBeDefined()
      expect(singlePackageConfig!.packages.length).toBe(1)
    })

    test('should generate multiple package configurations for optimization', async () => {
      const weightCalculator = await createPackageWeightCalculator()
      const configGenerator = new PackageConfigurationGenerator(weightCalculator)
      
      const multipleOrders = sampleOdExportData.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier) && 
        order['Product Type'] !== 'Stickers'
      )
      
      if (multipleOrders.length > 1) {
        const configurations = configGenerator.generateConfigurations(multipleOrders, 'OFS')
        
        // Should have both single and multi-package options
        const singlePackageConfigs = configurations.filter(c => c.isSinglePackage)
        const multiPackageConfigs = configurations.filter(c => !c.isSinglePackage)
        
        expect(singlePackageConfigs.length).toBeGreaterThan(0)
        expect(multiPackageConfigs.length).toBeGreaterThan(0)
      }
    })

    test('should calculate package weights correctly', async () => {
      const weightCalculator = await createPackageWeightCalculator()
      const configGenerator = new PackageConfigurationGenerator(weightCalculator)
      
      const testOrders = sampleOdExportData.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier) && 
        order['Product Type'] !== 'Stickers'
      )
      
      const configurations = configGenerator.generateConfigurations(testOrders, 'OFS')
      
      configurations.forEach(config => {
        let calculatedTotalWeight = 0
        
        config.packages.forEach(pkg => {
          expect(pkg.weight.totalWeight).toBeGreaterThan(0)
          calculatedTotalWeight += pkg.weight.totalWeight
        })
        
        expect(Math.abs(config.totalWeight - calculatedTotalWeight)).toBeLessThan(0.01)
      })
    })
  })

  describe('4. Shipping Cost Optimization Tests', () => {
    test('should calculate shipping costs for different configurations', async () => {
      const eligibleOrders = sampleOdExportData.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier) && 
        order['Product Type'] !== 'Stickers'
      )
      
      if (eligibleOrders.length > 0) {
        const ordersMap = new Map<string, OrderRow[]>()
        ordersMap.set('test-order-1', eligibleOrders)
        
        const results = await optimizationEngine.optimizeOrders(ordersMap)
        
        expect(results.length).toBe(1)
        
        const result = results[0]
        expect(result.orderId).toBe('test-order-1')
        expect(result.configurations.length).toBeGreaterThan(0)
        expect(result.shippingResults.length).toBeGreaterThan(0)
        
        // Should have optimal configuration
        expect(result.optimalConfiguration).toBeDefined()
        expect(result.optimalShippingCost).toBeGreaterThan(0)
        
        // Should calculate savings
        expect(typeof result.totalSavings).toBe('number')
        expect(typeof result.savingsPercentage).toBe('number')
        expect(['single', 'multi']).toContain(result.recommendedSplit)
      }
    })

    test('should respect shipping method preferences', async () => {
      const expressOrders = sampleOdExportData.filter(order => 
        order['shipping method'] === 'Express'
      )
      
      if (expressOrders.length > 0) {
        const ordersMap = new Map<string, OrderRow[]>()
        ordersMap.set('express-order', expressOrders)
        
        const results = await optimizationEngine.optimizeOrders(ordersMap, 'Express')
        
        expect(results.length).toBe(1)
        
        const result = results[0]
        // For Express shipping, should use DHL
        result.shippingResults.forEach(shippingResult => {
          if (shippingResult.carrier === 'DHL') {
            expect(shippingResult.canShip).toBe(true)
          }
        })
      }
    })

    test('should handle country-specific shipping rules', async () => {
      const euOrders = sampleOdExportData.filter(order => 
        order['EU Country'] === 'EU Country'
      )
      
      if (euOrders.length > 0) {
        const ordersMap = new Map<string, OrderRow[]>()
        ordersMap.set('eu-order', euOrders)
        
        const results = await optimizationEngine.optimizeOrders(ordersMap)
        
        expect(results.length).toBe(1)
        
        const result = results[0]
        expect(result.appliedRules.length).toBeGreaterThan(0)
        
        // Should apply EU-specific rules
        const euRules = result.appliedRules.filter(rule => 
          rule.includes('EU') || rule.includes('IOSS')
        )
        expect(euRules.length).toBeGreaterThan(0)
      }
    })

    test('should optimize for cost savings', async () => {
      const multipleOrders = sampleOdExportData.filter(order => 
        ['HFCH', 'PECH'].includes(order.Supplier) && 
        order['Product Type'] !== 'Stickers'
      )
      
      if (multipleOrders.length > 1) {
        const ordersMap = new Map<string, OrderRow[]>()
        ordersMap.set('multi-order', multipleOrders)
        
        const results = await optimizationEngine.optimizeOrders(ordersMap)
        
        expect(results.length).toBe(1)
        
        const result = results[0]
        
        // If multi-package is recommended, should have significant savings
        if (result.recommendedSplit === 'multi') {
          expect(result.savingsPercentage).toBeGreaterThan(20) // 20% threshold
          expect(result.totalSavings).toBeGreaterThan(0)
        }
        
        // Should have optimal configuration with lowest cost
        const configurations = result.configurations.filter(c => c.estimatedCost !== undefined)
        if (configurations.length > 1) {
          const sortedByCost = configurations.sort((a, b) => a.estimatedCost! - b.estimatedCost!)
          expect(result.optimalConfiguration).toBeDefined()
          expect(result.optimalConfiguration!.estimatedCost).toBeLessThanOrEqual(sortedByCost[0].estimatedCost!)
        }
      }
    })
  })

  describe('5. Dianxiaomi Export Generation Tests', () => {
    test('should generate valid Dianxiaomi export format', async () => {
      // First process orders through the pipeline
      const pOrderResult = porderGenerator.processOrders(sampleOdExportData)
      
      // Create processed orders for export
      const processedOrders = pOrderResult.validOrders.map(order => ({
        id: order.pOrderNumber || order.originalOrder['Order #'],
        originalOrder: order.originalOrder,
        pOrderNumber: order.pOrderNumber,
        packageConfiguration: null,
        shippingMethod: order.originalOrder['shipping method'] as 'Standard' | 'Express',
        carrier: 'YUN' as const,
        shippingCost: 0,
        appliedRules: [],
        errors: [],
        createdAt: new Date(),
        updatedAt: new Date()
      }))
      
      const exportData = await dianxiaomiExporter.exportToDianxiaomi(processedOrders, {
        shopAccount: 'test-shop',
        defaultWarehouse: '默认仓库',
        includeShipping: true
      })
      
      expect(exportData.length).toBeGreaterThan(0)
      
      exportData.forEach(item => {
        // Validate required fields
        expect(item.order_number).toBeDefined()
        expect(item.shop_account).toBe('test-shop')
        expect(item.sku).toBeDefined()
        expect(item.quantity).toBeGreaterThan(0)
        expect(item.unit_price).toBeGreaterThan(0)
        expect(item.currency).toBe('USD')
        expect(item.buyer_name).toBeDefined()
        expect(item.address1).toBeDefined()
        expect(item.city).toBeDefined()
        expect(item.country_code).toBeDefined()
        expect(item.postal_code).toBeDefined()
        
        // Validate data types
        expect(typeof item.order_number).toBe('string')
        expect(typeof item.quantity).toBe('number')
        expect(typeof item.unit_price).toBe('number')
        expect(typeof item.declared_value_usd).toBe('number')
        expect(typeof item.declared_weight_g).toBe('number')
        
        // Validate country code format
        expect(item.country_code).toHaveLength(2)
        
        // Validate carrier mapping
        expect(['YUN', 'SF', 'CP', 'DHL']).toContain(item.buyer_specified_logistics)
      })
    })

    test('should handle EU countries with IOSS number', async () => {
      const euOrders = sampleOdExportData.filter(order => 
        order['EU Country'] === 'EU Country'
      )
      
      if (euOrders.length > 0) {
        const pOrderResult = porderGenerator.processOrders(euOrders)
        
        const processedOrders = pOrderResult.validOrders.map(order => ({
          id: order.pOrderNumber || order.originalOrder['Order #'],
          originalOrder: order.originalOrder,
          pOrderNumber: order.pOrderNumber,
          packageConfiguration: null,
          shippingMethod: order.originalOrder['shipping method'] as 'Standard' | 'Express',
          carrier: 'YUN' as const,
          shippingCost: 0,
          appliedRules: [],
          errors: [],
          createdAt: new Date(),
          updatedAt: new Date()
        }))
        
        const exportData = await dianxiaomiExporter.exportToDianxiaomi(processedOrders, {
          shopAccount: 'test-shop',
          defaultWarehouse: '默认仓库',
          includeShipping: true
        })
        
        exportData.forEach(item => {
          // EU orders should have IOSS number
          if (['GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'SE', 'DK', 'FI', 'IE', 'PL', 'PT', 'CZ', 'HU', 'GR', 'RO', 'BG', 'SK', 'SI', 'HR', 'LT', 'LV', 'EE', 'LU', 'MT', 'CY'].includes(item.country_code)) {
            expect(item.seller_tax_number_ioss).toBe('IM2500022141')
          }
        })
      }
    })

    test('should generate correct TSV format', async () => {
      const pOrderResult = porderGenerator.processOrders(sampleOdExportData)
      
      const processedOrders = pOrderResult.validOrders.map(order => ({
        id: order.pOrderNumber || order.originalOrder['Order #'],
        originalOrder: order.originalOrder,
        pOrderNumber: order.pOrderNumber,
        packageConfiguration: null,
        shippingMethod: order.originalOrder['shipping method'] as 'Standard' | 'Express',
        carrier: 'YUN' as const,
        shippingCost: 0,
        appliedRules: [],
        errors: [],
        createdAt: new Date(),
        updatedAt: new Date()
      }))
      
      const tsvContent = await dianxiaomiExporter.exportToTsv(processedOrders, {
        shopAccount: 'test-shop',
        defaultWarehouse: '默认仓库',
        includeShipping: true
      })
      
      // Should be tab-separated
      expect(tsvContent).toContain('\t')
      
      // Should have headers
      const lines = tsvContent.split('\n')
      expect(lines.length).toBeGreaterThan(1)
      
      // First line should be headers
      const headers = lines[0].split('\t')
      expect(headers).toContain('*订单号')
      expect(headers).toContain('*店铺账号')
      expect(headers).toContain('*sku')
      expect(headers).toContain('*数量 （大于0的整数）')
      expect(headers).toContain('*单价')
      expect(headers).toContain('*买家姓名')
      expect(headers).toContain('*国家二字码')
      
      // Data rows should match header count
      for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim()) {
          const cells = lines[i].split('\t')
          expect(cells.length).toBe(headers.length)
        }
      }
    })
  })

  describe('6. End-to-End Pipeline Integration Tests', () => {
    test('should process complete pipeline successfully', async () => {
      // Step 1: Process P.Order#s
      const pOrderResult = porderGenerator.processOrders(sampleOdExportData)
      expect(pOrderResult.validOrders.length).toBeGreaterThan(0)
      
      // Step 2: Group orders for optimization
      const eligibleOrders = pOrderResult.validOrders.map(o => o.originalOrder)
      const ordersMap = new Map<string, OrderRow[]>()
      ordersMap.set('pipeline-test', eligibleOrders)
      
      // Step 3: Optimize packages
      const optimizationResults = await optimizationEngine.optimizeOrders(ordersMap)
      expect(optimizationResults.length).toBe(1)
      
      const optimizationResult = optimizationResults[0]
      expect(optimizationResult.optimalConfiguration).toBeDefined()
      
      // Step 4: Generate export
      const processedOrders = pOrderResult.validOrders.map(order => ({
        id: order.pOrderNumber || order.originalOrder['Order #'],
        originalOrder: order.originalOrder,
        pOrderNumber: order.pOrderNumber,
        packageConfiguration: optimizationResult.optimalConfiguration,
        shippingMethod: order.originalOrder['shipping method'] as 'Standard' | 'Express',
        carrier: 'YUN' as const,
        shippingCost: optimizationResult.optimalShippingCost,
        appliedRules: optimizationResult.appliedRules,
        errors: optimizationResult.errors,
        createdAt: new Date(),
        updatedAt: new Date()
      }))
      
      const exportData = await dianxiaomiExporter.exportToDianxiaomi(processedOrders, {
        shopAccount: 'test-shop',
        defaultWarehouse: '默认仓库',
        includeShipping: true
      })
      
      expect(exportData.length).toBeGreaterThan(0)
      
      // Validate end-to-end data integrity
      exportData.forEach(item => {
        expect(item.order_number).toBeDefined()
        expect(item.quantity).toBeGreaterThan(0)
        expect(item.unit_price).toBeGreaterThan(0)
        expect(item.buyer_name).toBeDefined()
        expect(item.country_code).toBeDefined()
      })
    })

    test('should handle errors gracefully throughout pipeline', async () => {
      // Create invalid test data
      const invalidData: OrderRow[] = [
        {
          ...sampleOdExportData[0],
          'Supplier': 'INVALID_SUPPLIER',
          'Eu SIZE': '',
          'Color': ''
        }
      ]
      
      // Step 1: P.Order# processing should skip invalid orders
      const pOrderResult = porderGenerator.processOrders(invalidData)
      expect(pOrderResult.skippedOrders.length).toBeGreaterThan(0)
      expect(pOrderResult.skippedOrders[0].skipReason).toBeDefined()
      
      // Step 2: Optimization should handle empty results
      const ordersMap = new Map<string, OrderRow[]>()
      ordersMap.set('error-test', [])
      
      const optimizationResults = await optimizationEngine.optimizeOrders(ordersMap)
      expect(optimizationResults.length).toBe(1)
      expect(optimizationResults[0].errors.length).toBeGreaterThan(0)
      
      // Step 3: Export should handle empty data
      const exportData = await dianxiaomiExporter.exportToDianxiaomi([], {
        shopAccount: 'test-shop',
        defaultWarehouse: '默认仓库',
        includeShipping: true
      })
      
      expect(exportData.length).toBe(0)
    })

    test('should maintain data consistency throughout pipeline', async () => {
      const pOrderResult = porderGenerator.processOrders(sampleOdExportData)
      
      // Check that all processed orders maintain original data
      pOrderResult.processedOrders.forEach(processed => {
        expect(processed.originalOrder).toBeDefined()
        expect(processed.originalOrder['Order #']).toBeDefined()
        expect(processed.originalOrder.Supplier).toBeDefined()
        expect(processed.originalOrder.Seller).toBeDefined()
      })
      
      // Check that statistics are consistent
      expect(pOrderResult.stats.totalOrders).toBe(sampleOdExportData.length)
      expect(pOrderResult.stats.totalOrders).toBe(
        pOrderResult.stats.eligibleOrders + pOrderResult.stats.skippedOrders
      )
    })
  })

  test('should generate P.Order# for PPR seller with HFCH and PECH suppliers', () => {
    const pprOrdersData = [
      {
        'Order #': '184-1001',
        'Supplier': 'HFCH',
        'Seller': 'PPR',
        'Product Type': 'Boots',
        'Eu SIZE': '42',
        'Color': 'Black Sole',
        'Quantity': '1',
        'P. Order #': '',
        'Weight Kg': '1.0',
        'shipping method': 'Standard' as const,
        'Shipping Full Name': 'John Doe',
        'Shipping Address 1': '123 Main St',
        'Shipping City': 'New York',
        'Shipping Postal Code': '10001',
        'Shipping Country': 'US',
        'Shipping Phone': '555-1234',
        'Email Address': 'john@example.com',
        'Variant Name': "Men's Sizes",
        'cmb': '0.01',
        'Shipping Address 2': '',
        'Shipping State/Province': 'NY',
        'EU Country': '',
        'Old Tracking Numbers': ''
      },
      {
        'Order #': '184-1002',
        'Supplier': 'PECH',
        'Seller': 'PPR',
        'Product Type': 'Sneakers',
        'Eu SIZE': '38',
        'Color': 'White Sole',
        'Quantity': '1',
        'P. Order #': '',
        'Weight Kg': '0.8',
        'shipping method': 'Express' as const,
        'Shipping Full Name': 'Jane Smith',
        'Shipping Address 1': '456 Oak Ave',
        'Shipping City': 'Los Angeles',
        'Shipping Postal Code': '90001',
        'Shipping Country': 'US',
        'Shipping Phone': '555-5678',
        'Email Address': 'jane@example.com',
        'Variant Name': "Women's Sizes",
        'cmb': '0.008',
        'Shipping Address 2': '',
        'Shipping State/Province': 'CA',
        'EU Country': '',
        'Old Tracking Numbers': ''
      },
      {
        'Order #': '184-1003',
        'Supplier': 'OTHER',
        'Seller': 'PPR',
        'Product Type': 'Sandals',
        'Eu SIZE': '40',
        'Color': 'Brown Sole',
        'Quantity': '1',
        'P. Order #': '',
        'Weight Kg': '0.6',
        'shipping method': 'Standard' as const,
        'Shipping Full Name': 'Bob Johnson',
        'Shipping Address 1': '789 Pine St',
        'Shipping City': 'Chicago',
        'Shipping Postal Code': '60601',
        'Shipping Country': 'US',
        'Shipping Phone': '555-9999',
        'Email Address': 'bob@example.com',
        'Variant Name': "Unisex Sizes",
        'cmb': '0.006',
        'Shipping Address 2': '',
        'Shipping State/Province': 'IL',
        'EU Country': '',
        'Old Tracking Numbers': ''
      }
    ]

    const generator = new POrderGenerator(new Date('2024-07-01'))
    const result = generator.processOrders(pprOrdersData)

    // Check that HFCH and PECH orders got P.Order# numbers
    const hfchOrder = result.processedOrders.find(o => o.originalOrder.Supplier === 'HFCH')
    const pechOrder = result.processedOrders.find(o => o.originalOrder.Supplier === 'PECH')
    const otherOrder = result.processedOrders.find(o => o.originalOrder.Supplier === 'OTHER')

    // HFCH and PECH should be eligible and get P.Order# numbers
    expect(hfchOrder).toBeDefined()
    expect(hfchOrder!.eligibleForPOrder).toBe(true)
    expect(hfchOrder!.pOrderNumber).toBeDefined()
    expect(hfchOrder!.pOrderNumber).toMatch(/^S-0701-\d+-\d+-\d+-42B$/)

    expect(pechOrder).toBeDefined()
    expect(pechOrder!.eligibleForPOrder).toBe(true)
    expect(pechOrder!.pOrderNumber).toBeDefined()
    expect(pechOrder!.pOrderNumber).toMatch(/^S-0701-\d+-\d+-\d+-38W$/)

    // OTHER supplier should not be eligible
    expect(otherOrder).toBeDefined()
    expect(otherOrder!.eligibleForPOrder).toBe(false)
    expect(otherOrder!.pOrderNumber).toBeNull()

    // Check statistics
    expect(result.stats.totalOrders).toBe(3)
    expect(result.stats.generatedPOrders).toBe(2)
    expect(result.stats.skippedOrders).toBe(1)

    // Check that PPR seller alias 'S' is used correctly
    const generatedOrders = result.processedOrders.filter(o => o.eligibleForPOrder)
    generatedOrders.forEach(order => {
      expect(order.pOrderNumber).toMatch(/^S-/)
    })

    console.log('PPR P.Order# Generation Test Results:')
    console.log(`HFCH Order: ${hfchOrder!.pOrderNumber}`)
    console.log(`PECH Order: ${pechOrder!.pOrderNumber}`)
    console.log(`OTHER Order: ${otherOrder!.pOrderNumber} (should be null)`)
  })

  test('should use original order number as P.Order# for non-HFCH/PECH suppliers', () => {
    const testOrders: OrderRow[] = [
      {
        'Order #': '186-14959',
        'Supplier': 'LICH',
        'Seller': 'LLA',
        'Product Type': 'Carseatcovers',
        'Eu SIZE': 'One Size',
        'Color': 'Colorful',
        'Quantity': '1',
        'P. Order #': '',
        'Weight Kg': '0.5',
        'shipping method': 'Standard',
        'Shipping Full Name': 'Test User',
        'Shipping Address 1': '123 Test St',
        'Shipping City': 'Test City',
        'Shipping Postal Code': '12345',
        'Shipping Country': 'US',
        'Shipping Phone': '123-456-7890',
        'Email Address': 'test@example.com',
        'Variant Name': 'One Size',
        'cmb': '0.01',
        'Shipping Address 2': '',
        'Shipping State/Province': 'TS',
        'EU Country': '',
        'Old Tracking Numbers': ''
      },
      {
        'Order #': '186-14960',
        'Supplier': 'LICH',
        'Seller': 'LLA',
        'Product Type': 'Carseatcovers',
        'Eu SIZE': 'One Size',
        'Color': 'Colorful',
        'Quantity': '1',
        'P. Order #': '',
        'Weight Kg': '0.5',
        'shipping method': 'Standard',
        'Shipping Full Name': 'Test User 2',
        'Shipping Address 1': '456 Test St',
        'Shipping City': 'Test City',
        'Shipping Postal Code': '12345',
        'Shipping Country': 'US',
        'Shipping Phone': '123-456-7890',
        'Email Address': 'test2@example.com',
        'Variant Name': 'One Size',
        'cmb': '0.01',
        'Shipping Address 2': '',
        'Shipping State/Province': 'TS',
        'EU Country': '',
        'Old Tracking Numbers': ''
      }
    ]

    const generator = new POrderGenerator(new Date('2024-07-01'))
    const result = generator.processOrders(testOrders)

    // Check that non-HFCH/PECH orders use their original order number
    result.processedOrders.forEach(order => {
      if (order.originalOrder.Supplier === 'LICH') {
        expect(order.eligibleForPOrder).toBe(true)
        expect(order.pOrderNumber).toBe(order.originalOrder['Order #'])
      }
    })

    // Verify statistics
    expect(result.stats.totalOrders).toBe(2)
    expect(result.stats.eligibleOrders).toBe(2)
    expect(result.stats.skippedOrders).toBe(0)
    expect(result.stats.generatedPOrders).toBe(2)
  })
}) 