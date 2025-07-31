import { CombinatorialPackageGenerator } from '@/lib/combinatorial-package-generator'
import { PackageWeightCalculator } from '@/lib/package-weight-calculator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Mock product data for testing
const mockProductData = [
  {
    id: 'Boots43',
    product_type: 'Boots',
    size: 43,
    weight: 1.31,
    air_bubble_bag_size: 'large',
    string_bag_size: 'medium',
    qty_per_package: 4, // Max 4 boots per package
    chinese_name: '靴子-PU皮-鞋子',
    hs_code: '6404.19.90'
  },
  {
    id: 'Chunkysneakers43',
    product_type: 'Chunkysneakers',
    size: 43,
    weight: 0.49,
    air_bubble_bag_size: 'medium',
    string_bag_size: 'medium',
    qty_per_package: 4, // Max 4 sneakers per package
    chinese_name: '跑步鞋-网布-男鞋',
    hs_code: '6404.19.90'
  },
  {
    id: 'HoodedblanketsAdult',
    product_type: 'Hoodedblankets',
    size: 'Adult',
    weight: 0.91,
    air_bubble_bag_size: null,
    string_bag_size: null,
    qty_per_package: 5, // Max 5 blankets per package
    chinese_name: '连帽毯-涤纶-居家配件',
    hs_code: '6301.40.00'
  }
]

// Mock seller aliases
const mockSellerAliases = [
  {
    seller: 'TestSeller',
    alias: 'TS',
    has_package_insert: false
  }
]

describe('Mixed Product Package Generation', () => {
  let generator: CombinatorialPackageGenerator
  let weightCalculator: PackageWeightCalculator

  beforeEach(() => {
    weightCalculator = new PackageWeightCalculator(mockProductData, [], mockSellerAliases)
    generator = new CombinatorialPackageGenerator(weightCalculator)
  })

  describe('Mixed Product Combinations', () => {
    test('should generate all valid package combinations for 7 boots + 1 chunkysneakers + 1 hoodedblanket', async () => {
      const orders: OrderRow[] = [
        {
          'Order #': 'TEST-001',
          'Product Type': 'Boots',
          'Eu SIZE': '43',
          'Quantity': '7', // Must be split (max 4 per package)
          'Weight Kg': '1.31',
          'cmb': '0.0099',
          'Color': 'Black',
          'Seller': 'TestSeller'
        } as OrderRow,
        {
          'Order #': 'TEST-001',
          'Product Type': 'Chunkysneakers',
          'Eu SIZE': '43',
          'Quantity': '1', // Can be mixed
          'Weight Kg': '0.49',
          'cmb': '0.0069',
          'Color': 'White',
          'Seller': 'TestSeller'
        } as OrderRow,
        {
          'Order #': 'TEST-001',
          'Product Type': 'Hoodedblankets',
          'Eu SIZE': 'Adult',
          'Quantity': '1', // Can be mixed
          'Weight Kg': '0.91',
          'cmb': '0.0075',
          'Color': 'Blue',
          'Seller': 'TestSeller'
        } as OrderRow
      ]

      const configurations = await generator.generateAllCombinations(orders)
      
      // Should generate only valid configurations (invalid ones filtered out)
      expect(configurations.length).toBe(2)

      // Should generate valid configurations (invalid ones filtered out)
      expect(configurations.length).toBeGreaterThan(1)
      
      // Verify all configurations respect quantity constraints
      configurations.forEach(config => {
        config.packages.forEach(pkg => {
          const bootCount = pkg.items.filter(item => item.productType === 'Boots').length
          const sneakerCount = pkg.items.filter(item => item.productType === 'Chunkysneakers').length
          const blanketCount = pkg.items.filter(item => item.productType === 'Hoodedblankets').length
          
          // Check quantity constraints are respected
          expect(bootCount).toBeLessThanOrEqual(4) // Max 4 boots per package
          expect(sneakerCount).toBeLessThanOrEqual(4) // Max 4 sneakers per package
          expect(blanketCount).toBeLessThanOrEqual(5) // Max 5 blankets per package
        })
      })
      
      // Verify that we have different packaging strategies
      const separatePackageConfig = configurations.find(config => config.packages.length === 4)
      const mixedPackageConfig = configurations.find(config => 
        config.packages.some(pkg => pkg.items.length > 1 && 
          new Set(pkg.items.map(item => item.productType)).size > 1
        )
      )
      
      expect(separatePackageConfig).toBeDefined() // Should have all-separate option
      expect(mixedPackageConfig).toBeDefined() // Should have mixed product packages
    })
  })
})