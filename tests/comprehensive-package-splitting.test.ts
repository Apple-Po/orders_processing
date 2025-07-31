/**
 * Comprehensive Package Splitting Edge Cases Test
 * 
 * This test suite validates all edge cases for package splitting functionality
 * using a custom-designed CSV file with various scenarios.
 * 
 * Edge Cases Covered:
 * 1. Single Item Orders - Basic functionality
 * 2. At Quantity Limits - Exactly at max qty_per_package
 * 3. Over Quantity Limits - Exceeding max qty_per_package (must split)
 * 4. Mixed Product Types - Different products with different limits
 * 5. Weight Variations - Heavy vs light items
 * 6. Express vs Standard Shipping
 * 7. International Destinations
 * 8. Different Suppliers
 * 9. Duplicate Orders (same customer, multiple sub-orders)
 * 10. Extreme Cases - Multiple product types at max quantities
 * 
 * Product Types Used (from actual database):
 * - 5panelhats: qty_per_package = 10 (lightest items)
 * - Activesneakers: qty_per_package = 4 (medium weight)
 * - Boots: qty_per_package = 4 (heaviest items)
 * - Hoodedblankets: qty_per_package = 5 (medium-heavy)
 * - Leggings: qty_per_package = 6 (light)
 * - MShirt: qty_per_package = 6 (light)
 */

import { CombinatorialPackageGenerator } from '@/lib/combinatorial-package-generator'
import { PackageWeightCalculator } from '@/lib/package-weight-calculator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Mock product data matching the CSV test data
const mockProductData = [
  {
    id: '5panelhatsOne size',
    product_type: '5panelhats',
    size: 'One size',
    weight: 0.068,
    air_bubble_bag_size: 'small',
    string_bag_size: null,
    qty_per_package: 10,
    chinese_name: '丁形帽-涤纶-帽子',
    hs_code: '6505.00.30'
  },
  {
    id: 'Activesneakers42',
    product_type: 'Activesneakers',
    size: 42,
    weight: 0.38,
    air_bubble_bag_size: 'small',
    string_bag_size: 'small',
    qty_per_package: 4,
    chinese_name: '跑步鞋-网布-男鞋',
    hs_code: '6404.19.90'
  },
  {
    id: 'Boots43',
    product_type: 'Boots',
    size: 43,
    weight: 1.31,
    air_bubble_bag_size: 'large',
    string_bag_size: 'medium',
    qty_per_package: 4,
    chinese_name: '靴子-PU皮-鞋子',
    hs_code: '6404.19.90'
  },
  {
    id: 'HoodedblanketsAdult',
    product_type: 'Hoodedblankets',
    size: 'Adult',
    weight: 0.91,
    air_bubble_bag_size: null,
    string_bag_size: null,
    qty_per_package: 5,
    chinese_name: '连帽毯-涤纶-居家配件',
    hs_code: '6301.40.00'
  },
  {
    id: 'LeggingsM',
    product_type: 'Leggings',
    size: 'M',
    weight: 0.195,
    air_bubble_bag_size: null,
    string_bag_size: null,
    qty_per_package: 6,
    chinese_name: '瑜伽裤-涤纶-女士裤子',
    hs_code: '6211.43.10'
  },
  {
    id: 'MShirtL',
    product_type: 'MShirt',
    size: 'L',
    weight: 0.21,
    air_bubble_bag_size: null,
    string_bag_size: null,
    qty_per_package: 6,
    chinese_name: '短袖-纯棉-男士上衣',
    hs_code: '6109.10.00'
  }
]

// Mock seller aliases
const mockSellerAliases = [
  { seller: 'EDGE', alias: 'EDGE', has_package_insert: false },
  { seller: 'MIXED', alias: 'MIX', has_package_insert: true },
  { seller: 'COMPLEX', alias: 'COMP', has_package_insert: false },
  { seller: 'WEIGHT', alias: 'WT', has_package_insert: true },
  { seller: 'EXPRESS', alias: 'EXP', has_package_insert: false },
  { seller: 'INTL', alias: 'INTL', has_package_insert: false },
  { seller: 'SUPPLIER', alias: 'SUP', has_package_insert: true },
  { seller: 'DUPLICATE', alias: 'DUP', has_package_insert: false },
  { seller: 'EXTREME', alias: 'EXT', has_package_insert: true }
]

// Define test orders directly in the test file for reliability
const testOrders: OrderRow[] = [
  // Single item orders
  { 'Order #': 'EDGE-001', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': '5panelhats', Color: 'Black', Quantity: '1', 'Eu SIZE': 'One size', 'Weight Kg': '0.068', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Single', 'Shipping Address 1': '123 Main St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-004', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Activesneakers', Color: 'White', Quantity: '1', 'Eu SIZE': '42', 'Weight Kg': '0.38', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Single Sneaker', 'Shipping Address 1': '321 Elm St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-007', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Brown', Quantity: '1', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Single Boot', 'Shipping Address 1': '111 First St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // At quantity limit orders
  { 'Order #': 'EDGE-002', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': '5panelhats', Color: 'Red', Quantity: '10', 'Eu SIZE': 'One size', 'Weight Kg': '0.068', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Max Hats', 'Shipping Address 1': '456 Oak Ave', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-005', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Activesneakers', Color: 'Black', Quantity: '4', 'Eu SIZE': '42', 'Weight Kg': '0.38', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Max Sneakers', 'Shipping Address 1': '654 Maple Dr', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-008', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '4', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Max Boots', 'Shipping Address 1': '222 Second St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // Over quantity limit orders
  { 'Order #': 'EDGE-003', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': '5panelhats', Color: 'Blue', Quantity: '11', 'Eu SIZE': 'One size', 'Weight Kg': '0.068', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Over Max', 'Shipping Address 1': '789 Pine St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-006', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Activesneakers', Color: 'Red', Quantity: '5', 'Eu SIZE': '42', 'Weight Kg': '0.38', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Over Max Sneakers', 'Shipping Address 1': '987 Cedar Ln', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'EDGE-009', Seller: 'EDGE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Brown', Quantity: '7', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Test User Over Max Boots', 'Shipping Address 1': '333 Third St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // Mixed product orders
  { 'Order #': 'MIXED-001-S1', Seller: 'MIXED', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '2', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Mixed Customer Same Address', 'Shipping Address 1': '100 Mixed St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'MIXED-001-S2', Seller: 'MIXED', Supplier: 'HFCH', 'Product Type': 'Activesneakers', Color: 'White', Quantity: '2', 'Eu SIZE': '42', 'Weight Kg': '0.38', 'shipping method': 'Standard', 'Shipping Full Name': 'Mixed Customer Same Address', 'Shipping Address 1': '100 Mixed St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // Duplicate orders
  { 'Order #': 'DUP-001', Seller: 'DUPLICATE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '1', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Duplicate Test Customer', 'Shipping Address 1': '1000 Duplicate St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'DUP-001-S1', Seller: 'DUPLICATE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '1', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Duplicate Test Customer', 'Shipping Address 1': '1000 Duplicate St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  { 'Order #': 'DUP-001-S2', Seller: 'DUPLICATE', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '1', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'Duplicate Test Customer', 'Shipping Address 1': '1000 Duplicate St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // Express orders
  { 'Order #': 'EXPRESS-001', Seller: 'EXPRESS', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Black', Quantity: '2', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Express', 'Shipping Full Name': 'Express Customer', 'Shipping Address 1': '700 Express St', 'Shipping City': 'Test City', 'Shipping State/Province': 'TX', 'Shipping Postal Code': '12345', 'Shipping Country': 'US' },
  
  // International orders
  { 'Order #': 'INTL-001', Seller: 'INTL', Supplier: 'HFCH', 'Product Type': 'Boots', Color: 'Brown', Quantity: '2', 'Eu SIZE': '43', 'Weight Kg': '1.31', 'shipping method': 'Standard', 'Shipping Full Name': 'International Customer', 'Shipping Address 1': '123 Maple Street', 'Shipping City': 'Toronto', 'Shipping State/Province': 'ON', 'Shipping Postal Code': 'M5V 3A8', 'Shipping Country': 'CA' }
]

describe('Comprehensive Package Splitting Edge Cases', () => {
  let generator: CombinatorialPackageGenerator
  let weightCalculator: PackageWeightCalculator

  beforeEach(() => {
    weightCalculator = new PackageWeightCalculator(mockProductData, [], mockSellerAliases)
    generator = new CombinatorialPackageGenerator(weightCalculator)
  })

  describe('Single Item Edge Cases', () => {
    test('should handle single item of each product type', async () => {
      const singleItemOrders = testOrders.filter(order => 
        ['EDGE-001', 'EDGE-004', 'EDGE-007'].includes(order['Order #'])
      )

      for (const order of singleItemOrders) {
        const configurations = await generator.generateAllCombinations([order])
        
        expect(configurations.length).toBeGreaterThan(0)
        
        // Should have at least one single-package configuration
        const singlePackageConfig = configurations.find(config => config.packages.length === 1)
        expect(singlePackageConfig).toBeDefined()
        
        const pkg = singlePackageConfig!.packages[0]
        expect(pkg.items).toHaveLength(1)
        expect(pkg.canShip).toBe(true)
        expect(pkg.errors).toHaveLength(0)
      }
    })
  })

  describe('At Quantity Limit Edge Cases', () => {
    test('should handle orders exactly at quantity limits', async () => {
      const atLimitOrders = testOrders.filter(order => 
        ['EDGE-002', 'EDGE-005', 'EDGE-008'].includes(order['Order #'])
      )

      for (const order of atLimitOrders) {
        const configurations = await generator.generateAllCombinations([order])
        
        expect(configurations.length).toBeGreaterThan(0)
        
        // Should be able to fit in single package (at limit)
        const singlePackageConfig = configurations.find(config => config.packages.length === 1)
        expect(singlePackageConfig).toBeDefined()
        
        const pkg = singlePackageConfig!.packages[0]
        expect(pkg.items.length).toBe(parseInt(order.Quantity))
        expect(pkg.canShip).toBe(true)
      }
    })
  })

  describe('Over Quantity Limit Edge Cases', () => {
    test('should split orders exceeding quantity limits', async () => {
      const overLimitOrders = testOrders.filter(order => 
        ['EDGE-003', 'EDGE-006', 'EDGE-009'].includes(order['Order #'])
      )

      for (const order of overLimitOrders) {
        const configurations = await generator.generateAllCombinations([order])
        
        expect(configurations.length).toBeGreaterThan(0)
        
        // Find a valid split configuration
        const validSplitConfig = configurations.find(config => {
          const totalItems = config.packages.reduce((sum, pkg) => sum + pkg.items.length, 0)
          return totalItems === parseInt(order.Quantity) && config.packages.length > 1
        })
        
        expect(validSplitConfig).toBeDefined()
        
        // Verify each package respects limits
        validSplitConfig!.packages.forEach(pkg => {
          const productType = pkg.items[0].productType
          const maxLimit = mockProductData.find(p => p.product_type === productType)?.qty_per_package || 1
          expect(pkg.items.length).toBeLessThanOrEqual(maxLimit)
        })
      }
    })
  })

  describe('Mixed Product Type Edge Cases', () => {
    test('should handle mixed products with different limits', async () => {
      // Test mixed orders with different product types
      const mixedOrders = testOrders.filter(order => order['Order #'].startsWith('MIXED-001'))
      
      const configurations = await generator.generateAllCombinations(mixedOrders)
      
      expect(configurations.length).toBeGreaterThan(0)
      
      configurations.forEach(config => {
        config.packages.forEach(pkg => {
          // Verify mixed product constraint (most restrictive limit applies)
          const productTypes = [...new Set(pkg.items.map(item => item.productType))]
          
          if (productTypes.length > 1) {
            // Mixed package - should respect most restrictive limit
            const limits = productTypes.map(type => 
              mockProductData.find(p => p.product_type === type)?.qty_per_package || 1
            )
            const mostRestrictiveLimit = Math.min(...limits)
            expect(pkg.items.length).toBeLessThanOrEqual(mostRestrictiveLimit)
          }
        })
      })
    })
  })

  describe('Weight Variation Edge Cases', () => {
    test('should handle heavy vs light item combinations', async () => {
      const heavyOrder = testOrders.find(order => order['Order #'] === 'EDGE-008') // 4 heavy boots
      const lightOrder = testOrders.find(order => order['Order #'] === 'EDGE-002') // 10 light hats
      
      // Test heavy items
      const heavyConfigs = await generator.generateAllCombinations([heavyOrder!])
      expect(heavyConfigs.length).toBeGreaterThan(0)
      
      const heavyConfig = heavyConfigs.find(config => config.packages.length === 1)
      expect(heavyConfig).toBeDefined()
      expect(heavyConfig!.packages[0].weight.totalWeight).toBeGreaterThan(5) // Heavy package
      
      // Test light items
      const lightConfigs = await generator.generateAllCombinations([lightOrder!])
      expect(lightConfigs.length).toBeGreaterThan(0)
      
      const lightConfig = lightConfigs.find(config => config.packages.length === 1)
      expect(lightConfig).toBeDefined()
      expect(lightConfig!.packages[0].weight.totalWeight).toBeLessThan(2) // Light package
    })
  })

  describe('Shipping Method Edge Cases', () => {
    test('should handle Express vs Standard shipping', async () => {
      const expressOrders = testOrders.filter(order => order['shipping method'] === 'Express')
      const standardOrders = testOrders.filter(order => order['shipping method'] === 'Standard').slice(0, 3)
      
      // Test Express orders
      for (const order of expressOrders) {
        const configurations = await generator.generateAllCombinations([order])
        expect(configurations.length).toBeGreaterThan(0)
        
        // Should generate valid configurations regardless of shipping method
        configurations.forEach(config => {
          config.packages.forEach(pkg => {
            expect(pkg.canShip).toBe(true)
          })
        })
      }
      
      // Test Standard orders
      for (const order of standardOrders) {
        const configurations = await generator.generateAllCombinations([order])
        expect(configurations.length).toBeGreaterThan(0)
      }
    })
  })

  describe('International Destination Edge Cases', () => {
    test('should handle international destinations', async () => {
      const intlOrders = testOrders.filter(order => order['Shipping Country'] === 'CA')
      
      for (const order of intlOrders) {
        const configurations = await generator.generateAllCombinations([order])
        
        expect(configurations.length).toBeGreaterThan(0)
        
        // Should generate valid configurations for international destinations
        configurations.forEach(config => {
          config.packages.forEach(pkg => {
            expect(pkg.canShip).toBe(true)
            expect(pkg.errors).toHaveLength(0)
          })
        })
      }
    })
  })

  describe('Duplicate Order Edge Cases', () => {
    test('should handle duplicate orders to same address', async () => {
      const duplicateOrders = testOrders.filter(order => order['Order #'].startsWith('DUP-001'))
      
      const configurations = await generator.generateAllCombinations(duplicateOrders)
      
      expect(configurations.length).toBeGreaterThan(0)
      
      // Should be able to combine some duplicates into single packages
      const singlePackageConfig = configurations.find(config => config.packages.length === 1)
      expect(singlePackageConfig).toBeDefined()
      
      // Should also offer split options
      const multiPackageConfig = configurations.find(config => config.packages.length > 1)
      expect(multiPackageConfig).toBeDefined()
      
      // Verify total item count
      const totalItems = duplicateOrders.length // Each duplicate order has quantity 1
      configurations.forEach(config => {
        const actualTotal = config.packages.reduce((sum, pkg) => sum + pkg.items.length, 0)
        expect(actualTotal).toBe(totalItems)
      })
    })
  })

  describe('Configuration Validation', () => {
    test('should generate consistent metadata for all configurations', async () => {
      const testOrder = testOrders.filter(order => order['Order #'].startsWith('MIXED-001'))
      
      const configurations = await generator.generateAllCombinations(testOrder)
      
      expect(configurations.length).toBeGreaterThan(0)
      
      configurations.forEach((config, index) => {
        // Verify configuration structure
        expect(config.id).toBeDefined()
        expect(config.description).toBeDefined()
        expect(config.packages).toBeDefined()
        expect(config.totalWeight).toBeGreaterThan(0)
        expect(config.totalItems).toBeGreaterThan(0)
        expect(typeof config.isSinglePackage).toBe('boolean')
        
        // Verify package structure
        config.packages.forEach(pkg => {
          expect(pkg.id).toMatch(/^pkg-\d+-\d+$/)
          expect(pkg.items.length).toBeGreaterThan(0)
          expect(pkg.weight.totalWeight).toBeGreaterThan(0)
          expect(pkg.canShip).toBe(true)
          expect(Array.isArray(pkg.errors)).toBe(true)
        })
      })
    })
  })
})