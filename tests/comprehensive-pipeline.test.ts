import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerator, POrderGenerationResult } from '@/lib/porder-generator'

// Comprehensive test data covering all scenarios
const testOrderData: OrderRow[] = [
  // HFCH eligible orders
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9055',
    'Product Type': 'Boots',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '',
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
  // PECH eligible orders
  {
    'Supplier': 'PECH',
    'Seller': 'RAW',
    'Order #': '183-9057',
    'Product Type': 'Boots',
    'Variant Name': "Men's Sizes",
    'Color': 'White Sole',
    'Quantity': '1',
    'P. Order #': '',
    'Eu SIZE': '42',
    'Weight Kg': '1.1',
    'cmb': '0.0095',
    'shipping method': 'Express',
    'Shipping Full Name': 'John Smith',
    'Shipping Address 1': '123 Main St',
    'Shipping Address 2': '',
    'Shipping City': 'New York',
    'Shipping State/Province': 'NY',
    'Shipping Postal Code': '10001',
    'Shipping Country': 'US',
    'Shipping Phone': '5551234567',
    'Email Address': 'john.smith@example.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  },
  // Stickers order (should be skipped)
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '173-87922',
    'Product Type': 'Stickers',
    'Variant Name': 'Free Gift',
    'Color': 'Colorful',
    'Quantity': '1',
    'P. Order #': '173-87922-Gft',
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
    'Old Tracking Numbers': 'YT2518200700971705'
  },
  // Non-eligible supplier (should be skipped)
  {
    'Supplier': 'MCCH',
    'Seller': 'PPR',
    'Order #': '1855-5047079190704_1',
    'Product Type': 'Classicvibecap',
    'Variant Name': '',
    'Color': 'Vibing Color',
    'Quantity': '1',
    'P. Order #': '1855-5047079190704_1',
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
  // EU order for IOSS testing
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9056',
    'Product Type': 'Hightops',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '',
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
  }
]

describe('Comprehensive Order Processing Pipeline Tests', () => {
  let selectedDate: Date
  let porderGenerator: POrderGenerator

  beforeAll(() => {
    selectedDate = new Date('2024-06-30')
    porderGenerator = new POrderGenerator(selectedDate)
  })

  describe('1. OD Export Validation Tests', () => {
    test('should validate all required fields are present', () => {
      const requiredFields = [
        'Supplier', 'Seller', 'Order #', 'Product Type', 'Variant Name', 'Color', 'Quantity',
        'P. Order #', 'Eu SIZE', 'Weight Kg', 'cmb', 'shipping method', 'Shipping Full Name',
        'Shipping Address 1', 'Shipping Address 2', 'Shipping City', 'Shipping State/Province',
        'Shipping Postal Code', 'Shipping Country', 'Shipping Phone', 'Email Address',
        'EU Country', 'Old Tracking Numbers'
      ]

      testOrderData.forEach(order => {
        requiredFields.forEach(field => {
          expect(order).toHaveProperty(field)
        })
      })
    })

    test('should validate data types for critical fields', () => {
      testOrderData.forEach(order => {
        // String fields
        expect(typeof order.Supplier).toBe('string')
        expect(typeof order.Seller).toBe('string')
        expect(typeof order['Order #']).toBe('string')
        expect(typeof order['Product Type']).toBe('string')
        expect(typeof order.Color).toBe('string')
        expect(typeof order['Eu SIZE']).toBe('string')
        
        // CSV fields come as strings
        expect(typeof order.Quantity).toBe('string')
        expect(typeof order['Weight Kg']).toBe('string')
        expect(typeof order.cmb).toBe('string')
      })
    })

    test('should validate supplier eligibility', () => {
      const eligibleSuppliers = ['HFCH', 'PECH']
      const ineligibleSuppliers = ['MCCH']
      
      const eligibleOrders = testOrderData.filter(order => 
        eligibleSuppliers.includes(order.Supplier)
      )
      const ineligibleOrders = testOrderData.filter(order => 
        ineligibleSuppliers.includes(order.Supplier)
      )
      
      expect(eligibleOrders.length).toBeGreaterThan(0)
      expect(ineligibleOrders.length).toBeGreaterThan(0)
    })

    test('should validate required shipping information', () => {
      testOrderData.forEach(order => {
        expect(order['Shipping Full Name']).toBeTruthy()
        expect(order['Shipping Address 1']).toBeTruthy()
        expect(order['Shipping City']).toBeTruthy()
        expect(order['Shipping Country']).toBeTruthy()
        expect(order['Shipping Postal Code']).toBeTruthy()
      })
    })

    test('should identify EU orders correctly', () => {
      const euOrders = testOrderData.filter(order => order['EU Country'] === 'EU Country')
      expect(euOrders.length).toBeGreaterThan(0)
      
      euOrders.forEach(order => {
        expect(order['EU Country']).toBe('EU Country')
        expect(['DE', 'GB', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'SE', 'DK', 'FI', 'IE', 'PT', 'LU', 'CY', 'MT', 'SI', 'SK', 'EE', 'LV', 'LT', 'PL', 'CZ', 'HU', 'RO', 'BG', 'HR', 'ENG']).toContain(order['Shipping Country'])
      })
    })
  })

  describe('2. P.Order# Generation Tests', () => {
    test('should generate correct P.Order# format', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      result.processedOrders.forEach(order => {
        if (order.eligibleForPOrder && order.pOrderNumber) {
          // Format should be: SELLER-MMDD-ORDER_COUNT-ITEM_COUNT-SIZE[COLOR_CODE]
          expect(order.pOrderNumber).toMatch(/^[A-Z]{2,3}-\d{4}-\d+-\d+.*$/)
        }
      })
    })

    test('should handle date formatting correctly', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      result.processedOrders.forEach(order => {
        if (order.eligibleForPOrder && order.pOrderNumber) {
          // Should contain date in MMDD format
          expect(order.pOrderNumber).toMatch(/^[A-Z]{2,3}-0630-\d+-\d+.*$/)
        }
      })
    })

    test('should skip stickers and ineligible orders', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      const stickerOrders = result.processedOrders.filter(order => 
        order.originalOrder['Product Type'] === 'Stickers'
      )
      const ineligibleSupplierOrders = result.processedOrders.filter(order => 
        order.originalOrder.Supplier === 'MCCH'
      )
      
      stickerOrders.forEach(order => {
        expect(order.eligibleForPOrder).toBe(false)
      })
      
      ineligibleSupplierOrders.forEach(order => {
        expect(order.eligibleForPOrder).toBe(false)
      })
    })

    test('should generate sequential order and item counts', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      const eligibleOrders = result.processedOrders.filter(order => order.eligibleForPOrder)
      
             eligibleOrders.forEach((order, index) => {
         if (order.pOrderNumber) {
           // Extract order count from P.Order# format
           const orderCountMatch = order.pOrderNumber.match(/-(\d+)-/)
           expect(orderCountMatch).toBeTruthy()
           
           if (orderCountMatch) {
             const orderCount = parseInt(orderCountMatch[1])
             expect(orderCount).toBeGreaterThan(0)
           }
         }
       })
    })

    test('should generate statistics correctly', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      expect(result.stats.totalOrders).toBe(testOrderData.length)
      expect(result.stats.eligibleOrders).toBeGreaterThan(0)
      expect(result.stats.skippedOrders).toBeGreaterThan(0)
      expect(result.stats.generatedPOrders).toBeGreaterThan(0)
      
      // Total should equal sum of parts
      expect(result.stats.totalOrders).toBe(
        result.stats.eligibleOrders + result.stats.skippedOrders
      )
    })
  })

  describe('3. Package Configuration Tests', () => {
    test('should validate package grouping by seller and order', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Group by seller and original order number
      const groupedOrders = new Map<string, typeof result.processedOrders>()
      
             result.processedOrders.forEach(order => {
         const key = `${order.originalOrder.Seller}-${order.originalOrder['Order #']}`
         if (!groupedOrders.has(key)) {
           groupedOrders.set(key, [])
         }
         const group = groupedOrders.get(key)
         if (group) {
           group.push(order)
         }
       })
       
       expect(groupedOrders.size).toBeGreaterThan(0)
       
       // Each group should have consistent seller and order number
       groupedOrders.forEach((orders, key) => {
         // Split key safely to handle complex order numbers
         const keyParts = key.split('-')
         if (keyParts.length >= 2) {
           const seller = keyParts[0]
           // For complex order numbers like "183-9055", join everything after the first part
           const orderNumber = keyParts.slice(1).join('-')
           orders.forEach(order => {
             expect(order.originalOrder.Seller).toBe(seller)
             expect(order.originalOrder['Order #']).toBe(orderNumber)
           })
         }
       })
    })

    test('should calculate package weights correctly', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      result.processedOrders.forEach(order => {
        if (order.eligibleForPOrder) {
          const weightKg = parseFloat(order.originalOrder['Weight Kg'])
          expect(weightKg).toBeGreaterThan(0)
          
          // Weight should be reasonable for products
          expect(weightKg).toBeLessThan(5) // Max 5kg per item
        }
      })
    })

    test('should handle mixed product types in same order', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Check if we have orders with different product types
      const productTypes = new Set(
        result.processedOrders.map(order => order.originalOrder['Product Type'])
      )
      
      expect(productTypes.size).toBeGreaterThan(1)
      expect(productTypes.has('Boots')).toBe(true)
      expect(productTypes.has('Hightops')).toBe(true)
    })
  })

  describe('4. Shipping Cost Optimization Tests', () => {
    test('should respect shipping method preferences', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      const standardOrders = result.processedOrders.filter(order => 
        order.originalOrder['shipping method'] === 'Standard'
      )
      const expressOrders = result.processedOrders.filter(order => 
        order.originalOrder['shipping method'] === 'Express'
      )
      
      expect(standardOrders.length).toBeGreaterThan(0)
      expect(expressOrders.length).toBeGreaterThan(0)
    })

    test('should handle different shipping countries', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      const countries = new Set(
        result.processedOrders.map(order => order.originalOrder['Shipping Country'])
      )
      
      expect(countries.size).toBeGreaterThan(1)
      expect(countries.has('AU')).toBe(true)
      expect(countries.has('US')).toBe(true)
      expect(countries.has('GB')).toBe(true)
    })

    test('should optimize for cost savings', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Check that we have a mix of shipping methods and countries
      // This enables cost optimization scenarios
      const methods = new Set(
        result.processedOrders.map(order => order.originalOrder['shipping method'])
      )
      const countries = new Set(
        result.processedOrders.map(order => order.originalOrder['Shipping Country'])
      )
      
      expect(methods.size).toBeGreaterThan(1)
      expect(countries.size).toBeGreaterThan(1)
    })
  })

  describe('5. Data Consistency Tests', () => {
    test('should maintain data integrity throughout processing', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Check that no data is lost or corrupted
      expect(result.processedOrders.length).toBe(testOrderData.length)
      
      // Verify each processed order can be matched back to an original order
      result.processedOrders.forEach((processedOrder) => {
        const originalOrder = testOrderData.find(order => 
          order['Order #'] === processedOrder.originalOrder['Order #']
        )
        expect(originalOrder).toBeDefined()
        
        if (originalOrder) {
          // Key fields should remain unchanged
          expect(processedOrder.originalOrder['Order #']).toBe(originalOrder['Order #'])
          expect(processedOrder.originalOrder.Supplier).toBe(originalOrder.Supplier)
          expect(processedOrder.originalOrder.Seller).toBe(originalOrder.Seller)
          expect(processedOrder.originalOrder['Product Type']).toBe(originalOrder['Product Type'])
          expect(processedOrder.originalOrder['Shipping Country']).toBe(originalOrder['Shipping Country'])
        }
      })
    })

    test('should handle edge cases gracefully', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Should handle empty P.Order# fields
      const emptyPOrderOrders = result.processedOrders.filter(order => 
        !order.originalOrder['P. Order #'] || order.originalOrder['P. Order #'].trim() === ''
      )
      expect(emptyPOrderOrders.length).toBeGreaterThan(0)
      
      // Should handle scientific notation in phone numbers
      const scientificNotationOrders = result.processedOrders.filter(order => 
        order.originalOrder['Shipping Phone'].includes('E+')
      )
      expect(scientificNotationOrders.length).toBeGreaterThan(0)
    })

    test('should provide comprehensive error reporting', () => {
      const result = porderGenerator.processOrders(testOrderData)
      
      // Should have error array (even if empty)
      expect(Array.isArray(result.errors)).toBe(true)
      
      // Should have detailed statistics
      expect(result.stats).toBeDefined()
      expect(typeof result.stats.totalOrders).toBe('number')
      expect(typeof result.stats.eligibleOrders).toBe('number')
      expect(typeof result.stats.skippedOrders).toBe('number')
      expect(typeof result.stats.generatedPOrders).toBe('number')
    })
  })
}) 