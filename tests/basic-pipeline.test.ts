import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerator } from '@/lib/porder-generator'

// Simple test data for basic validation
const simpleTestData: OrderRow[] = [
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9055',
    'Product Type': 'Boots',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty so generator can process it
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
  }
]

describe('Basic Order Processing Tests', () => {
  let selectedDate: Date
  let porderGenerator: POrderGenerator

  beforeAll(() => {
    selectedDate = new Date('2024-06-30')
    porderGenerator = new POrderGenerator(selectedDate)
  })

  describe('Basic OD Export Validation', () => {
    test('should validate required field presence', () => {
      const order = simpleTestData[0]
      
      // Debug: Log all keys to see what's actually there
      console.log('Order keys:', Object.keys(order))
      console.log('P. Order # value:', order['P. Order #'])
      
      // Test individual fields
      expect(order).toHaveProperty('Supplier')
      expect(order).toHaveProperty('Seller')
      expect(order).toHaveProperty('Order #')
      expect(order).toHaveProperty('Product Type')
      
      // Test the problematic field directly - should be empty initially
      expect(order['P. Order #']).toBeDefined()
      expect(order['P. Order #']).toBe('') // Empty initially for generation testing
    })

    test('should validate data structure', () => {
      expect(simpleTestData).toHaveLength(1)
      expect(simpleTestData[0].Supplier).toBe('HFCH')
      expect(simpleTestData[0].Seller).toBe('OFS')
      expect(simpleTestData[0]['Order #']).toBe('183-9055')
    })
  })

  describe('Basic P.Order# Generation', () => {
    test('should generate P.Order# for eligible orders', () => {
      const result = porderGenerator.processOrders(simpleTestData)
      
      expect(result.processedOrders).toHaveLength(1)
      expect(result.processedOrders[0].pOrderNumber).toBeDefined()
      expect(result.processedOrders[0].pOrderNumber).toMatch(/^OF-\d{4}-\d+-\d+.*$/)
    })

    test('should generate statistics', () => {
      const result = porderGenerator.processOrders(simpleTestData)
      
      expect(result.stats.totalOrders).toBe(1)
      expect(result.stats.eligibleOrders).toBe(1)
      expect(result.stats.skippedOrders).toBe(0)
      expect(result.stats.generatedPOrders).toBe(1)
    })
  })
}) 