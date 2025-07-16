import { DianxiaomiExporter } from '@/lib/export/dianxiaomi-exporter'
import { ProcessedOrder } from '@/types'

describe('Dianxiaomi Export Tests', () => {
  let dianxiaomiExporter: DianxiaomiExporter

  beforeAll(() => {
    dianxiaomiExporter = DianxiaomiExporter.getInstance()
  })

  const sampleProcessedOrder: ProcessedOrder = {
    pOrderNumber: 'OF-0630-1-1-39.5B',
    originalData: {
      'Supplier': 'HFCH',
      'Seller': 'OFS',
      'Order #': '183-9055',
      'Product Type': 'Boots',
      'Variant Name': "Women's Sizes",
      'Color': 'Black Sole',
      'Quantity': '1',
      'P. Order #': 'OF-0630-1-1-39.5B',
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
    processingStatus: 'success',
    appliedRules: [],
    warnings: [],
    errors: [],
    processingTime: 1000
  }

  test('should export to Dianxiaomi format correctly', async () => {
    const result = await dianxiaomiExporter.exportToDianxiaomi([sampleProcessedOrder], {
      shopAccount: 'test-shop',
      defaultWarehouse: '默认仓库',
      includeShipping: true
    })

    expect(result).toBeDefined()
    expect(result.length).toBeGreaterThan(0)
    
    const exportedOrder = result[0]
    expect(exportedOrder.order_number).toBe('OF-0630-1-1-39.5B')
    expect(exportedOrder.shop_account).toBe('test-shop')
    expect(exportedOrder.buyer_name).toBe('Danielle Gregory')
    expect(exportedOrder.country_code).toBe('AU')
    expect(exportedOrder.quantity).toBe(1)
  })

  test('should handle EU orders with IOSS correctly', async () => {
    const euOrder: ProcessedOrder = {
      ...sampleProcessedOrder,
      originalData: {
        ...sampleProcessedOrder.originalData,
        'Shipping Country': 'DE',
        'EU Country': 'EU Country'
      }
    }

    const result = await dianxiaomiExporter.exportToDianxiaomi([euOrder], {
      shopAccount: 'test-shop',
      defaultWarehouse: '默认仓库'
    })

    expect(result).toBeDefined()
    expect(result.length).toBeGreaterThan(0)
    
    const exportedOrder = result[0]
    expect(exportedOrder.country_code).toBe('DE')
    expect(exportedOrder.seller_tax_number_ioss).toBe('IM2500022141')
  })

  test('should generate correct product names', async () => {
    const result = await dianxiaomiExporter.exportToDianxiaomi([sampleProcessedOrder], {
      shopAccount: 'test-shop'
    })

    expect(result).toBeDefined()
    const exportedOrder = result[0]
    
    expect(exportedOrder.chinese_customs_name).toBeDefined()
    expect(exportedOrder.english_customs_name).toBeDefined()
    expect(exportedOrder.chinese_customs_name).toContain('靴子')
    expect(exportedOrder.english_customs_name).toContain('Boots')
  })
}) 