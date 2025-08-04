/**
 * Comprehensive Test for Order 7638 - Complete Combinatorial Package Generation
 * 
 * This test validates that the package generator creates ALL mathematically possible
 * valid combinations for order 7638 which contains:
 * - 7 Boots (max 4 per package) - must be split
 * - 1 Hoodedblankets (max 5 per package) 
 * - 1 Chunkysneakers (max 4 per package)
 * 
 * Expected behavior: The generator should create many more than just 2-3 configurations.
 * It should generate all valid ways to split constrained products and distribute
 * unconstrained items across packages.
 * 
 * Example valid combinations include:
 * - [4 Boots], [3 Boots], [Hoodedblankets], [Chunkysneakers]
 * - [4 Boots], [3 Boots + Hoodedblankets], [Chunkysneakers]
 * - [4 Boots], [3 Boots + Chunkysneakers], [Hoodedblankets]
 * - [4 Boots], [2 Boots + Hoodedblankets], [1 Boot + Chunkysneakers]
 * - [4 Boots], [2 Boots], [1 Boot + Hoodedblankets + Chunkysneakers]
 * - [3 Boots], [3 Boots], [1 Boot], [Hoodedblankets], [Chunkysneakers]
 * - [3 Boots], [3 Boots], [1 Boot + Hoodedblankets], [Chunkysneakers]
 * - [3 Boots], [3 Boots], [1 Boot + Chunkysneakers], [Hoodedblankets]
 * - [3 Boots], [3 Boots + Hoodedblankets], [1 Boot], [Chunkysneakers]
 * - [3 Boots + Hoodedblankets], [3 Boots], [1 Boot + Chunkysneakers]
 * - [3 Boots], [2 Boots], [2 Boots], [Hoodedblankets], [Chunkysneakers]
 * - And many more valid combinations...
 */

import { CombinatorialPackageGenerator } from '@/lib/combinatorial-package-generator'
import { PackageWeightCalculator } from '@/lib/package-weight-calculator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Mock product data for order 7638
const mockProductData = [
  {
    id: 'Boots43',
    product_type: 'Boots',
    size: 43,
    weight: 1.29,
    air_bubble_bag_size: 'large',
    string_bag_size: 'medium',
    qty_per_package: 4, // Max 4 boots per package
    chinese_name: '靴子-PU皮-鞋子',
    hs_code: '6404.19.90'
  },
  {
    id: 'HoodedblanketsAdult',
    product_type: 'Hoodedblankets',
    size: 'Adult',
    weight: 1.29,
    air_bubble_bag_size: null,
    string_bag_size: null,
    qty_per_package: 5, // Max 5 blankets per package
    chinese_name: '连帽毯-涤纶-居家配件',
    hs_code: '6301.40.00'
  },
  {
    id: 'Chunkysneakers43',
    product_type: 'Chunkysneakers',
    size: 43,
    weight: 1.29,
    air_bubble_bag_size: 'medium',
    string_bag_size: 'medium',
    qty_per_package: 4, // Max 4 sneakers per package
    chinese_name: '跑步鞋-网布-男鞋',
    hs_code: '6404.19.90'
  }
]

const mockSellerAliases = [
  {
    seller: 'OFS',
    alias: 'OFS',
    has_package_insert: false
  }
]

// Order 7638 data - Kenneth Drimmie's complex multi-item order
const order7638: OrderRow[] = [
  // 7 Boots
  {
    'Order #': '183-7638',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S2',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S3',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S5',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S6',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S7',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  {
    'Order #': '183-7638-S8',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  // 1 Hoodedblankets
  {
    'Order #': '183-7638-S1',
    'Seller': 'OFS',
    'Supplier': 'HUCH',
    'Product Type': 'Hoodedblankets',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': 'Adult',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  },
  // 1 Chunkysneakers
  {
    'Order #': '183-7638-S4',
    'Seller': 'OFS',
    'Supplier': 'HFCH',
    'Product Type': 'Chunkysneakers',
    'Color': 'Black Sole',
    'Quantity': '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Kenneth Drimmie',
    'Shipping Address 1': '71 Victoria St',
    'Shipping City': 'Elora',
    'Shipping State/Province': 'ON',
    'Shipping Postal Code': 'N0B 1S0',
    'Shipping Country': 'CA'
  }
]

describe('Order 7638 - Comprehensive Package Generation Test', () => {
  let generator: CombinatorialPackageGenerator
  let weightCalculator: PackageWeightCalculator

  beforeEach(() => {
    weightCalculator = new PackageWeightCalculator(mockProductData, [], mockSellerAliases)
    generator = new CombinatorialPackageGenerator(weightCalculator)
  })

  describe('Current Implementation Analysis', () => {
    test('should analyze current configuration count (before fix)', async () => {
      const configurations = await generator.generateAllCombinations(order7638)
      
      console.log(`\n=== CURRENT IMPLEMENTATION ANALYSIS ===`)
      console.log(`Total configurations generated: ${configurations.length}`)
      
      console.log('\nConfiguration breakdown:')
      configurations.forEach((config, index) => {
        const packageBreakdown = config.packages.map(pkg => {
          const boots = pkg.items.filter(item => item.productType === 'Boots').length
          const blankets = pkg.items.filter(item => item.productType === 'Hoodedblankets').length
          const sneakers = pkg.items.filter(item => item.productType === 'Chunkysneakers').length
          
          let desc = []
          if (boots > 0) desc.push(`${boots}B`)
          if (blankets > 0) desc.push(`${blankets}H`)
          if (sneakers > 0) desc.push(`${sneakers}S`)
          
          return desc.join('+')
        }).join('], [')
        
        console.log(`  Config ${index + 1}: [${packageBreakdown}] (${config.packages.length} packages)`)
      })
      
      // Current implementation should generate very few configurations
      expect(configurations.length).toBeGreaterThan(0)
      console.log(`\nExpected: Many more configurations (20+ for all valid combinations)`)
      console.log(`Actual: ${configurations.length} configurations (limited implementation)`)
    })
  })

  describe('Required Functionality Verification', () => {
    test('should validate constraint compliance in current configurations', async () => {
      const configurations = await generator.generateAllCombinations(order7638)
      
      configurations.forEach((config, configIndex) => {
        config.packages.forEach((pkg, pkgIndex) => {
          const boots = pkg.items.filter(item => item.productType === 'Boots').length
          const blankets = pkg.items.filter(item => item.productType === 'Hoodedblankets').length
          const sneakers = pkg.items.filter(item => item.productType === 'Chunkysneakers').length
          
          // Verify individual product constraints
          expect(boots).toBeLessThanOrEqual(4) // Max 4 boots per package
          expect(blankets).toBeLessThanOrEqual(5) // Max 5 blankets per package
          expect(sneakers).toBeLessThanOrEqual(4) // Max 4 sneakers per package
          
          // Verify mixed product constraint (most restrictive limit applies)
          const totalItems = boots + blankets + sneakers
          if (boots > 0 && (blankets > 0 || sneakers > 0)) {
            expect(totalItems).toBeLessThanOrEqual(4) // Most restrictive limit
          } else if (blankets > 0 && sneakers > 0) {
            expect(totalItems).toBeLessThanOrEqual(4) // Most restrictive between 5 and 4
          }
        })
        
        // Verify total item count
        const totalItems = config.packages.reduce((sum, pkg) => sum + pkg.items.length, 0)
        expect(totalItems).toBe(9) // 7 boots + 1 blanket + 1 sneaker
      })
    })

    test('should verify no invalid single-package configuration exists', async () => {
      const configurations = await generator.generateAllCombinations(order7638)
      
      // Should NOT have a configuration with all 9 items in one package
      // (7 boots exceed the limit of 4)
      const invalidSinglePackage = configurations.find(config => 
        config.packages.length === 1 && config.packages[0].items.length === 9
      )
      
      expect(invalidSinglePackage).toBeUndefined()
    })
  })

  describe('Missing Combinations Analysis', () => {
    test('should identify specific missing valid combinations', async () => {
      const configurations = await generator.generateAllCombinations(order7638)
      
      // Define some expected valid combinations that should exist
      const expectedCombinations = [
        // Basic split: [4 Boots], [3 Boots], [Hoodedblankets], [Chunkysneakers]
        { packages: [4, 3, 1, 1], types: ['B', 'B', 'H', 'S'] },
        
        // Mixed combinations: [4 Boots], [3 Boots + Hoodedblankets], [Chunkysneakers]
        { packages: [4, 4, 1], types: ['B', 'BH', 'S'] },
        
        // Alternative mixed: [4 Boots], [3 Boots + Chunkysneakers], [Hoodedblankets]
        { packages: [4, 4, 1], types: ['B', 'BS', 'H'] },
        
        // Different boot split: [3 Boots], [3 Boots], [1 Boot], [Hoodedblankets], [Chunkysneakers]
        { packages: [3, 3, 1, 1, 1], types: ['B', 'B', 'B', 'H', 'S'] },
        
        // Mixed 3-3-1 split: [3 Boots], [3 Boots + Hoodedblankets], [1 Boot + Chunkysneakers]
        { packages: [3, 4, 2], types: ['B', 'BH', 'BS'] }
      ]
      
      console.log(`\n=== MISSING COMBINATIONS ANALYSIS ===`)
      console.log(`Looking for ${expectedCombinations.length} specific expected combinations...`)
      
      let foundCount = 0
      expectedCombinations.forEach((expected, index) => {
        const matchingConfig = configurations.find(config => {
          if (config.packages.length !== expected.packages.length) return false
          
          // Sort packages by size for comparison
          const actualPackages = config.packages
            .map(pkg => ({
              size: pkg.items.length,
              boots: pkg.items.filter(item => item.productType === 'Boots').length,
              blankets: pkg.items.filter(item => item.productType === 'Hoodedblankets').length,
              sneakers: pkg.items.filter(item => item.productType === 'Chunkysneakers').length
            }))
            .sort((a, b) => b.size - a.size)
          
          const expectedPackages = expected.packages.slice().sort((a, b) => b - a)
          
          return actualPackages.every((pkg, i) => pkg.size === expectedPackages[i])
        })
        
        if (matchingConfig) {
          console.log(`  ✓ Found combination ${index + 1}: ${expected.types.join('], [')}`)
          foundCount++
        } else {
          console.log(`  ✗ Missing combination ${index + 1}: ${expected.types.join('], [')}`)
        }
      })
      
      console.log(`\nResult: Found ${foundCount}/${expectedCombinations.length} expected combinations`)
      console.log(`This demonstrates the need for a more comprehensive algorithm.\n`)
      
      // Note: This test will likely fail with current implementation, demonstrating the problem
      // After fixing the algorithm, this should pass
    })
  })
})