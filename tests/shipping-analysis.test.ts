import { describe, it, expect, beforeAll } from '@jest/globals'
import { ShippingCostCalculator, createShippingCostCalculator } from '@/lib/shipping-cost-calculator'
import { PackageConfigurationGenerator } from '@/lib/package-configuration-generator'
import { PackageWeightCalculator } from '@/lib/package-weight-calculator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

describe('Shipping Cost Calculator Analysis', () => {
  let calculator: ShippingCostCalculator
  let weightCalculator: PackageWeightCalculator
  let configGenerator: PackageConfigurationGenerator

  beforeAll(async () => {
    // Mock the fetch API call to return test data
    global.fetch = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({
        dhlPrices: [
          {
            country: 'US',
            states_province: null,
            shipping_method: 'DHL',
            min_weight: 0,
            max_weight: 0.5,
            shipping_cost: 128.79,
            dealing_fee: null,
            extra_fee: null,
            po_box: null,
            district: null,
            postal_code: null,
            note_json: null
          },
          {
            country: 'US',
            states_province: null,
            shipping_method: 'DHL',
            min_weight: 0.5,
            max_weight: 1,
            shipping_cost: 155.45,
            dealing_fee: null,
            extra_fee: null,
            po_box: null,
            district: null,
            postal_code: null,
            note_json: null
          }
        ],
        yunPrices: [
          {
            country: 'US',
            states_province: null,
            shipping_method: 'YUN Express',
            min_weight: 0,
            max_weight: 0.1,
            shipping_cost: 98,
            dealing_fee: 24,
            extra_fee: null,
            po_box: 'TRUE',
            district: null,
            postal_code: null,
            note_json: null
          }
        ],
        sfExpressPrices: [
          {
            country: 'US',
            states_province: null,
            shipping_method: 'EXDCD',
            min_weight: 0.001,
            max_weight: 0.099,
            shipping_cost: 87.5,
            dealing_fee: 20,
            extra_fee: null,
            po_box: 'TRUE',
            district: null,
            postal_code: null,
            note_json: null
          }
        ],
        chinaPostPrices: [
          {
            country: 'US',
            states_province: null,
            shipping_method: 'China Post',
            min_weight: 0.001,
            max_weight: 2,
            shipping_cost: 45,
            dealing_fee: 15,
            extra_fee: 10,
            po_box: 'TRUE',
            district: null,
            postal_code: null,
            note_json: null
          }
        ]
      })
    })

    calculator = await createShippingCostCalculator()
    weightCalculator = new PackageWeightCalculator()
    configGenerator = new PackageConfigurationGenerator(weightCalculator)
  })

  describe('Carrier Data Loading', () => {
    it('should load carrier data correctly', async () => {
      const availableCarriers = calculator.getAvailableCarriers('US')
      expect(availableCarriers).toContain('DHL')
      expect(availableCarriers).toContain('YUN')
      expect(availableCarriers).toContain('SF')
      expect(availableCarriers).toContain('China Post')
    })

    it('should have proper weight limits', () => {
      const dhlLimits = calculator.getWeightLimits('DHL', 'US')
      expect(dhlLimits).toEqual({ min: 0, max: 1 })
    })
  })

  describe('Weight Range Handling', () => {
    it('should handle weight ranges correctly', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.3,
          stringBagWeight: 0.02,
          airBubbleBagWeight: 0.033,
          packageInsertWeight: 0.05,
          totalWeight: 0.403,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Express'
      )

      expect(result.quotes).toHaveLength(1)
      expect(result.quotes[0].carrier).toBe('DHL')
      expect(result.quotes[0].baseCost).toBe(128.79)
    })

    it('should handle edge cases at weight boundaries', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.5,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.5,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Express'
      )

      // Should use the next weight tier (0.5-1kg)
      expect(result.quotes[0].baseCost).toBe(155.45)
    })
  })

  describe('Standard Shipping Comparison', () => {
    it('should compare all standard carriers', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.05,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.05,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Standard'
      )

      expect(result.standardQuotes.length).toBeGreaterThan(0)
      expect(result.cheapestQuote).toBeDefined()
    })
  })

  describe('PO Box Handling', () => {
    it('should handle PO box addresses correctly', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.3,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.3,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Express',
        'P.O. Box 123, Any Street'
      )

      expect(result.quotes[0].canShip).toBe(false)
      expect(result.quotes[0].errors).toContain('DHL does not deliver to PO Box addresses')
    })
  })

  describe('DHL Surcharge Application', () => {
    it('should apply DHL surcharge correctly', async () => {
      calculator.updateDHLSurcharge(10) // 10% surcharge

      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.3,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.3,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Express'
      )

      expect(result.quotes[0].surcharge).toBe(12.879) // 10% of 128.79
      expect(result.quotes[0].totalCost).toBe(128.79 + 12.879)
    })
  })

  describe('Error Handling', () => {
    it('should handle unsupported destinations', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.3,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.3,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'XX', // Invalid country
        'Express'
      )

      expect(result.quotes[0].canShip).toBe(false)
      expect(result.quotes[0].errors).toContain('DHL does not service XX or weight 0.3kg is outside limits')
    })

    it('should handle weight outside limits', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 5,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 5,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Express'
      )

      expect(result.quotes[0].canShip).toBe(false)
      expect(result.quotes[0].errors).toContain('DHL does not service US or weight 5kg is outside limits')
    })
  })

  describe('Cost Calculation Accuracy', () => {
    it('should calculate total costs correctly', async () => {
      const mockPackage = {
        id: 'test-package',
        items: [],
        weight: {
          productWeight: 0.05,
          stringBagWeight: 0,
          airBubbleBagWeight: 0,
          packageInsertWeight: 0,
          totalWeight: 0.05,
          breakdown: { items: [] }
        },
        canShip: true,
        errors: []
      }

      const result = await calculator.calculatePackageShippingCost(
        mockPackage,
        'US',
        'Standard'
      )

      // Check that total costs are calculated correctly
      result.quotes.forEach(quote => {
        const expectedTotal = quote.baseCost + quote.dealingFee + quote.extraFee + quote.surcharge
        expect(quote.totalCost).toBe(expectedTotal)
      })
    })
  })
})