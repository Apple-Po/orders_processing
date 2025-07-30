import { ShipmentNumberGenerator } from '../src/lib/shipment-number-generator'
import { OrderRow } from '../src/types'

describe('ShipmentNumberGenerator', () => {
  let generator: ShipmentNumberGenerator

  beforeEach(() => {
    generator = new ShipmentNumberGenerator()
  })

  // Mock order data
  const mockOrder1: OrderRow = {
    'Order #': '183-9066',
    Seller: 'TestSeller1',
    Supplier: 'TestSupplier1',
    'Product Type': 'Shoes',
    Color: 'Black',
    Quantity: '1',
    'Eu SIZE': '41',
    'Weight Kg': '1.2',
    'shipping method': 'Yun',
    'Shipping Full Name': 'Test Customer 1',
    'Shipping Address 1': 'Test Address 1',
    'Shipping City': 'Test City',
    'Shipping Country': 'US'
  }

  const mockOrder2: OrderRow = {
    'Order #': '183-9066',
    Seller: 'TestSeller1',
    Supplier: 'TestSupplier1',
    'Product Type': 'Shoes',
    Color: 'White',
    Quantity: '1',
    'Eu SIZE': '42',
    'Weight Kg': '1.2',
    'shipping method': 'Yun',
    'Shipping Full Name': 'Test Customer 2',
    'Shipping Address 1': 'Test Address 2',
    'Shipping City': 'Test City',
    'Shipping Country': 'US'
  }

  const mockOrder3: OrderRow = {
    'Order #': '183-9055',
    Seller: 'TestSeller2',
    Supplier: 'TestSupplier2',
    'Product Type': 'Shoes',
    Color: 'Black',
    Quantity: '1',
    'Eu SIZE': '43',
    'Weight Kg': '1.2',
    'shipping method': 'SF EXDCD',
    'Shipping Full Name': 'Test Customer 3',
    'Shipping Address 1': 'Test Address 3',
    'Shipping City': 'Test City',
    'Shipping Country': 'US'
  }

  describe('generateShipmentNumbers', () => {
    it('should generate correct shipment numbers for single package orders', () => {
      const packages = [
        {
          originalOrder: '183-9055',
          items: [mockOrder3],
          weight: 3.2,
          shippingMethod: 'SF EXDCD' as const
        }
      ]

      const results = generator.generateShipmentNumbers(packages)

      expect(results).toHaveLength(1)
      expect(results[0].shipmentNumber).toBe('183-9055-sd1')
      expect(results[0].packageSequence).toBe(1)
      expect(results[0].carrierCode).toBe('sd')
    })

    it('should generate correct shipment numbers for multiple package orders', () => {
      const packages = [
        {
          originalOrder: '183-9066',
          items: [mockOrder1],
          weight: 2.1,
          shippingMethod: 'Yun' as const
        },
        {
          originalOrder: '183-9066',
          items: [mockOrder2],
          weight: 1.8,
          shippingMethod: 'Yun' as const
        }
      ]

      const results = generator.generateShipmentNumbers(packages)

      expect(results).toHaveLength(2)
      expect(results[0].shipmentNumber).toBe('183-9066-y1')
      expect(results[1].shipmentNumber).toBe('183-9066-y2')
      expect(results[0].packageSequence).toBe(1)
      expect(results[1].packageSequence).toBe(2)
    })

    it('should handle split orders correctly', () => {
      const packages = [
        {
          originalOrder: '183-9066-S1',
          items: [mockOrder1],
          weight: 2.1,
          shippingMethod: 'Yun' as const
        },
        {
          originalOrder: '183-9066-S2',
          items: [mockOrder2],
          weight: 1.8,
          shippingMethod: 'Yun' as const
        }
      ]

      const results = generator.generateShipmentNumbers(packages)

      expect(results).toHaveLength(2)
      expect(results[0].shipmentNumber).toBe('183-9066-y1')
      expect(results[1].shipmentNumber).toBe('183-9066-y2')
      expect(results[0].originalOrder).toBe('183-9066')
      expect(results[1].originalOrder).toBe('183-9066')
    })

    it('should handle order numbers with alphabetic parts correctly', () => {
      const packages = [
        {
          originalOrder: '173-87042-Freprint',
          items: [mockOrder1],
          weight: 2.1,
          shippingMethod: 'Yun A01' as const
        },
        {
          originalOrder: '173-87042-Freprint-S1',
          items: [mockOrder2],
          weight: 1.8,
          shippingMethod: 'Yun A01' as const
        }
      ]

      const results = generator.generateShipmentNumbers(packages)

      expect(results).toHaveLength(2)
      expect(results[0].shipmentNumber).toBe('173-87042-F-ya1')
      expect(results[1].shipmentNumber).toBe('173-87042-F-ya2')
      expect(results[0].originalOrder).toBe('173-87042-F')
      expect(results[1].originalOrder).toBe('173-87042-F')
    })

    it('should handle complex order numbers with multiple alphabetic parts', () => {
      const packages = [
        {
          originalOrder: '173-87042-FreePrint-Test',
          items: [mockOrder1],
          weight: 2.1,
          shippingMethod: 'Yun A01' as const
        },
        {
          originalOrder: '173-87042-FreePrint-Test-S1',
          items: [mockOrder2],
          weight: 1.8,
          shippingMethod: 'Yun A01' as const
        }
      ]

      const results = generator.generateShipmentNumbers(packages)

      expect(results).toHaveLength(2)
      expect(results[0].shipmentNumber).toBe('173-87042-F-T-ya1')
      expect(results[1].shipmentNumber).toBe('173-87042-F-T-ya2')
      expect(results[0].originalOrder).toBe('173-87042-F-T')
      expect(results[1].originalOrder).toBe('173-87042-F-T')
    })
  })

  describe('validateShipmentNumbers', () => {
    it('should detect duplicate shipment numbers', () => {
      const results = [
        {
          shipmentNumber: '183-9066-y1',
          originalOrder: '183-9066',
          packageSequence: 1,
          carrierCode: 'y' as const,
          items: [mockOrder1],
          weight: 2.1
        },
        {
          shipmentNumber: '183-9066-y1', // Duplicate
          originalOrder: '183-9066',
          packageSequence: 1,
          carrierCode: 'y' as const,
          items: [mockOrder2],
          weight: 1.8
        }
      ]

      const errors = generator.validateShipmentNumbers(results)
      expect(errors).toHaveLength(1)
      expect(errors[0]).toContain('Duplicate shipment number found')
    })

    it('should validate shipment number format', () => {
      const results = [
        {
          shipmentNumber: '183-9066-invalid1', // Invalid format
          originalOrder: '183-9066',
          packageSequence: 1,
          carrierCode: 'y' as const,
          items: [mockOrder1],
          weight: 2.1
        }
      ]

      const errors = generator.validateShipmentNumbers(results)
      expect(errors).toHaveLength(1)
      expect(errors[0]).toContain('Invalid shipment number format')
    })

    it('should pass validation for correct shipment numbers with alphabetic parts', () => {
      const results = [
        {
          shipmentNumber: '173-87042-F-ya1',
          originalOrder: '173-87042-F',
          packageSequence: 1,
          carrierCode: 'ya' as const,
          items: [mockOrder1],
          weight: 2.1
        },
        {
          shipmentNumber: '173-87042-F-T-ya1',
          originalOrder: '173-87042-F-T',
          packageSequence: 1,
          carrierCode: 'ya' as const,
          items: [mockOrder2],
          weight: 1.8
        }
      ]

      const errors = generator.validateShipmentNumbers(results)
      expect(errors).toHaveLength(0)
    })
  })
}) 