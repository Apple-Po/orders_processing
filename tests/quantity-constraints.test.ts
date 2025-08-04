import { CombinatorialPackageGenerator } from '@/lib/combinatorial-package-generator'
import { PackageWeightCalculator } from '@/lib/package-weight-calculator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Mock product data for testing - use the exact structure from ProductData interface
const mockProductData = [
  {
    id: 'Boots43', // Add required id field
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
    id: 'Chunkysneakers43', // Add required id field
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
    id: 'HoodedblanketsAdult', // Add required id field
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

// Mock seller aliases - use SellerData structure
const mockSellerAliases = [
  {
    seller: 'TestSeller',
    alias: 'TS',
    has_package_insert: false
  }
]

describe('Quantity Constraints in Package Generation', () => {
  let generator: CombinatorialPackageGenerator
  let weightCalculator: PackageWeightCalculator

  beforeEach(() => {
    // Create mock weight calculator with product data
    weightCalculator = new PackageWeightCalculator(mockProductData, [], mockSellerAliases)
    generator = new CombinatorialPackageGenerator(weightCalculator)
  })

  describe('Quantity per Package Constraints', () => {
    test('should split 7 boots into multiple packages (max 4 per package)', async () => {
      const orders: OrderRow[] = [
        {
          'Order #': 'TEST-001',
          'Product Type': 'Boots',
          'Eu SIZE': '43',
          'Quantity': '7',
          'Weight Kg': '1.31',
          'cmb': '0.0099',
          'Color': 'Black',
          'Seller': 'TestSeller'
        } as OrderRow
      ]

      const configurations = await generator.generateAllCombinations(orders)
      
      // Should generate configurations that respect the 4-boot limit
      expect(configurations.length).toBeGreaterThan(0)
      
      // Find a configuration that splits the boots properly
      const validConfig = configurations.find(config => 
        config.packages.some(pkg => {
          const bootItems = pkg.items.filter(item => item.productType === 'Boots')
          return bootItems.length <= 4 // No package should have more than 4 boots
        })
      )
      
      expect(validConfig).toBeDefined()
      
      // Verify that all packages respect the constraint
      validConfig!.packages.forEach(pkg => {
        const bootItems = pkg.items.filter(item => item.productType === 'Boots')
        expect(bootItems.length).toBeLessThanOrEqual(4)
      })
    })

    test('should handle mixed products with different quantity constraints', async () => {
      const orders: OrderRow[] = [
        {
          'Order #': 'TEST-002',
          'Product Type': 'Boots',
          'Eu SIZE': '43',
          'Quantity': '7', // Exceeds limit of 4
          'Weight Kg': '1.31',
          'cmb': '0.0099',
          'Color': 'Black',
          'Seller': 'TestSeller'
        } as OrderRow,
        {
          'Order #': 'TEST-002',
          'Product Type': 'Chunkysneakers',
          'Eu SIZE': '43',
          'Quantity': '1', // Within limit of 4
          'Weight Kg': '0.49',
          'cmb': '0.0069',
          'Color': 'White',
          'Seller': 'TestSeller'
        } as OrderRow,
        {
          'Order #': 'TEST-002',
          'Product Type': 'Hoodedblankets',
          'Eu SIZE': 'Adult',
          'Quantity': '1', // Within limit of 5
          'Weight Kg': '0.91',
          'cmb': '0.0075',
          'Color': 'Blue',
          'Seller': 'TestSeller'
        } as OrderRow
      ]

      const configurations = await generator.generateAllCombinations(orders)
      
      expect(configurations.length).toBeGreaterThan(0)
      
      // Find configurations that properly split the boots
      const validConfigs = configurations.filter(config => 
        config.packages.every(pkg => {
          const productCounts = new Map<string, number>()
          pkg.items.forEach(item => {
            const key = `${item.productType}-${item.euSize}`
            productCounts.set(key, (productCounts.get(key) || 0) + 1)
          })
          
          // Check constraints for each product type
          for (const [productKey, count] of productCounts.entries()) {
            const [productType] = productKey.split('-')
            let maxAllowed = 4 // default
            
            if (productType === 'Boots') maxAllowed = 4
            else if (productType === 'Chunkysneakers') maxAllowed = 4
            else if (productType === 'Hoodedblankets') maxAllowed = 5
            
            if (count > maxAllowed) {
              return false
            }
          }
          return true
        })
      )
      
      expect(validConfigs.length).toBeGreaterThan(0)
      
      // Verify the boots are properly split
      const configWithSplitBoots = validConfigs.find(config => {
        const totalBootPackages = config.packages.filter(pkg => 
          pkg.items.some(item => item.productType === 'Boots')
        ).length
        return totalBootPackages >= 2 // Should be split across at least 2 packages
      })
      
      expect(configWithSplitBoots).toBeDefined()
    })

    test('should not generate invalid single-package configurations for constraint violations', async () => {
      const orders: OrderRow[] = [
        {
          'Order #': 'TEST-003',
          'Product Type': 'Boots',
          'Eu SIZE': '43',
          'Quantity': '6', // Exceeds limit of 4
          'Weight Kg': '1.31',
          'cmb': '0.0099',
          'Color': 'Black',
          'Seller': 'TestSeller'
        } as OrderRow
      ]

      const configurations = await generator.generateAllCombinations(orders)
      
      // Should not have any single-package configurations with 6 boots
      const invalidSinglePackage = configurations.find(config => 
        config.isSinglePackage && 
        config.packages[0].items.filter(item => item.productType === 'Boots').length > 4
      )
      
      expect(invalidSinglePackage).toBeUndefined()
    })

    test('should allow single package when quantities are within limits', async () => {
      const orders: OrderRow[] = [
        {
          'Order #': 'TEST-004',
          'Product Type': 'Boots',
          'Eu SIZE': '43',
          'Quantity': '2', // Within limit of 4
          'Weight Kg': '1.31',
          'cmb': '0.0099',
          'Color': 'Black',
          'Seller': 'TestSeller'
        } as OrderRow,
        {
          'Order #': 'TEST-004',
          'Product Type': 'Chunkysneakers',
          'Eu SIZE': '43',
          'Quantity': '2', // Within limit of 4, total = 4 (within most restrictive limit)
          'Weight Kg': '0.49',
          'cmb': '0.0069',
          'Color': 'White',
          'Seller': 'TestSeller'
        } as OrderRow
      ]

      const configurations = await generator.generateAllCombinations(orders)
      
      // Should have at least one single-package configuration
      const singlePackageConfig = configurations.find(config => config.isSinglePackage)
      expect(singlePackageConfig).toBeDefined()
      
      // Verify it respects constraints
      if (singlePackageConfig) {
        const pkg = singlePackageConfig.packages[0]
        const bootCount = pkg.items.filter(item => item.productType === 'Boots').length
        const sneakerCount = pkg.items.filter(item => item.productType === 'Chunkysneakers').length
        
        expect(bootCount).toBeLessThanOrEqual(4)
        expect(sneakerCount).toBeLessThanOrEqual(4)
        expect(pkg.items.length).toBeLessThanOrEqual(4) // Total must respect most restrictive limit
      }
    })
  })
})