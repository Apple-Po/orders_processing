import { ProcessedOrder } from '@/types'

// Dianxiaomi template field structure
export interface DianxiaomiExportField {
  order_number: string           // *订单号
  shop_account: string          // *店铺账号
  sku: string                   // *sku
  attributes: string            // 属性 (可填写SKU尺寸、颜色等)
  quantity: number              // *数量 （大于0的整数）
  unit_price: number            // *单价
  total_shipping: number        // 总运费
  currency: string              // 币种（默认USD）
  buyer_specified_logistics: string // 买家指定物流
  shipping_warehouse: string    // 发货仓库
  buyer_name: string           // *买家姓名
  address1: string             // *地址1
  address2: string             // 地址2
  city: string                 // *城市
  province_state: string       // *省/州
  country_code: string         // *国家二字码
  postal_code: string          // *邮编
  phone: string                // 电话
  mobile: string               // 手机
  email: string                // E-mail
  buyer_tax_number: string     // 买家税号
  house_number: string         // 门牌号
  company_name: string         // 公司名
  order_notes: string          // 订单备注
  image_url: string            // 图片网址
  sales_link: string           // 售出链接
  chinese_customs_name: string // 中文报关名
  english_customs_name: string // 英文报关名
  declared_value_usd: number   // 申报金额（USD）
  declared_weight_g: number    // 申报重量（g）
  material: string             // 材质
  purpose: string              // 用途
  hs_code: string              // 海关编码
  customs_attributes: string   // 报关属性
  seller_tax_number_ioss: string // 卖家税号（IOSS）
}

// Carrier code mapping for Dianxiaomi
export const CARRIER_CODE_MAPPING = {
  'YUN': 'YUN',
  'SF Express': 'SF',
  'China Post': 'CP',
  'DHL': 'DHL'
} as const

// Product name mapping for Chinese/English
export const PRODUCT_NAME_MAPPING = {
  // Shoes
  'running': { chinese: '跑步鞋-网布-男鞋', english: 'Running Shoes' },
  'boots': { chinese: '靴子-PU皮-鞋子', english: 'Boots' },
  'sneakers': { chinese: '运动鞋-帆布-休闲鞋', english: 'Sneakers' },
  'sandals': { chinese: '凉鞋-PU皮-女鞋', english: 'Sandals' },
  
  // Clothing
  'shirt': { chinese: '衬衫-棉质-服装', english: 'Shirt' },
  'pants': { chinese: '裤子-棉质-服装', english: 'Pants' },
  'dress': { chinese: '连衣裙-聚酯纤维-服装', english: 'Dress' },
  'jacket': { chinese: '夹克-聚酯纤维-外套', english: 'Jacket' },
  
  // Accessories
  'bag': { chinese: '包包-PU皮-配件', english: 'Bag' },
  'watch': { chinese: '手表-金属-配件', english: 'Watch' },
  'jewelry': { chinese: '首饰-合金-配件', english: 'Jewelry' },
  
  // Default
  'default': { chinese: '商品-混合材料-通用', english: 'Product' }
}

// IOSS number configuration for EU countries
export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'
]

export const IOSS_NUMBER = 'IM2500022141'

export class DianxiaomiExporter {
  private static instance: DianxiaomiExporter
  
  public static getInstance(): DianxiaomiExporter {
    if (!DianxiaomiExporter.instance) {
      DianxiaomiExporter.instance = new DianxiaomiExporter()
    }
    return DianxiaomiExporter.instance
  }

  /**
   * Convert processed orders to Dianxiaomi export format
   */
  public async exportToDianxiaomi(
    processedOrders: ProcessedOrder[],
    options: {
      shopAccount?: string
      defaultWarehouse?: string
      includeShipping?: boolean
    } = {}
  ): Promise<DianxiaomiExportField[]> {
    const {
      shopAccount = '',
      defaultWarehouse = '默认仓库',
      includeShipping = false
    } = options

    const exportData: DianxiaomiExportField[] = []

    for (const order of processedOrders) {
      // Handle each item in the order
      const orderItems = this.extractOrderItems(order)
      
      for (const item of orderItems) {
        const exportField = await this.mapOrderToExportField(
          order,
          item,
          shopAccount,
          defaultWarehouse,
          includeShipping
        )
        exportData.push(exportField)
      }
    }

    return exportData
  }

  /**
   * Extract individual items from processed order
   */
  private extractOrderItems(order: ProcessedOrder): Array<{
    sku: string
    quantity: number
    unitPrice: number
    productType: string
    color: string
    size: string
  }> {
    const items: Array<{
      sku: string
      quantity: number
      unitPrice: number
      productType: string
      color: string
      size: string
    }> = []

    // Extract from original order data if available
    if (order.originalData) {
      const data = order.originalData as any
      items.push({
        sku: data.SKU || '',
        quantity: parseInt(data.Quantity) || 1,
        unitPrice: parseFloat(data['Unit Price']) || 0,
        productType: data['Product Type'] || '',
        color: data.Color || '',
        size: data['Eu SIZE'] || ''
      })
    }

    return items
  }

  /**
   * Map order data to Dianxiaomi export field format
   */
  private async mapOrderToExportField(
    order: ProcessedOrder,
    item: {
      sku: string
      quantity: number
      unitPrice: number
      productType: string
      color: string
      size: string
    },
    shopAccount: string,
    defaultWarehouse: string,
    includeShipping: boolean
  ): Promise<DianxiaomiExportField> {
    const data = order.originalData as any
    
    // Get product names
    const productNames = this.getProductNames(item.productType)
    
    // Get carrier code
    const carrierCode = this.getCarrierCode(order.optimizedShipping?.selectedCarrier || '')
    
    // Calculate declared weight in grams
    const declaredWeightG = order.optimizedShipping?.totalWeight 
      ? Math.round(order.optimizedShipping.totalWeight * 1000) 
      : 500

    // Get IOSS number for EU countries
    const iossNumber = EU_COUNTRIES.includes(data?.['Shipping Country'] || '') ? IOSS_NUMBER : ''

    return {
      order_number: order.pOrderNumber || '',
      shop_account: shopAccount,
      sku: item.sku,
      attributes: this.formatAttributes(item.size, item.color),
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_shipping: includeShipping ? (order.optimizedShipping?.totalCost || 0) : 0,
      currency: 'USD',
      buyer_specified_logistics: carrierCode,
      shipping_warehouse: defaultWarehouse,
      buyer_name: data?.['Shipping Full Name'] || '',
      address1: data?.['Shipping Address 1'] || '',
      address2: data?.['Shipping Address 2'] || '',
      city: data?.['Shipping City'] || '',
      province_state: data?.['Shipping State/Province'] || '',
      country_code: data?.['Shipping Country'] || '',
      postal_code: data?.['Shipping Postal Code'] || '',
      phone: data?.['Shipping Phone'] || '',
      mobile: data?.['Shipping Phone'] || '',
      email: data?.['Email Address'] || '',
      buyer_tax_number: '',
      house_number: '',
      company_name: data?.Company || '',
      order_notes: '',
      image_url: '',
      sales_link: '',
      chinese_customs_name: productNames.chinese,
      english_customs_name: `${productNames.english}-${item.sku}`,
      declared_value_usd: item.unitPrice,
      declared_weight_g: declaredWeightG,
      material: '',
      purpose: '',
      hs_code: this.getHSCode(item.productType),
      customs_attributes: '',
      seller_tax_number_ioss: iossNumber
    }
  }

  /**
   * Get product names in Chinese and English
   */
  private getProductNames(productType: string): { chinese: string; english: string } {
    const lowerType = productType.toLowerCase()
    
    for (const [key, value] of Object.entries(PRODUCT_NAME_MAPPING)) {
      if (lowerType.includes(key)) {
        return value
      }
    }
    
    return PRODUCT_NAME_MAPPING.default
  }

  /**
   * Get carrier code for Dianxiaomi
   */
  private getCarrierCode(carrierName: string): string {
    for (const [key, value] of Object.entries(CARRIER_CODE_MAPPING)) {
      if (carrierName.includes(key)) {
        return value
      }
    }
    return 'YUN' // Default to YUN if no match
  }

  /**
   * Format size and color attributes
   */
  private formatAttributes(size: string, color: string): string {
    const attrs = []
    if (size) attrs.push(`Size: ${size}`)
    if (color) attrs.push(`Color: ${color}`)
    return attrs.join(', ')
  }

  /**
   * Get HS code based on product type
   */
  private getHSCode(productType: string): string {
    const lowerType = productType.toLowerCase()
    
    if (lowerType.includes('shoe') || lowerType.includes('boot') || lowerType.includes('sneaker')) {
      return '6404.19.90'
    }
    if (lowerType.includes('shirt') || lowerType.includes('clothing')) {
      return '6109.10.00'
    }
    if (lowerType.includes('bag')) {
      return '4202.92.90'
    }
    
    return '9999.99.99' // Default/unknown
  }

  /**
   * Convert export data to TSV format
   */
  public convertToTSV(exportData: DianxiaomiExportField[]): string {
    // Define headers in Chinese as per template
    const headers = [
      '*订单号', '*店铺账号', '*sku', '属性 (可填写SKU尺寸、颜色等)', '*数量 （大于0的整数）',
      '*单价', '总运费', '币种（默认USD）', '买家指定物流', '发货仓库', '*买家姓名',
      '*地址1', '地址2', '*城市', '*省/州', '*国家二字码', '*邮编', '电话', '手机',
      'E-mail', '买家税号', '门牌号', '公司名', '订单备注', '图片网址', '售出链接',
      '中文报关名', '英文报关名', '申报金额（USD）', '申报重量（g）', '材质', '用途',
      '海关编码', '报关属性', '卖家税号（IOSS）'
    ]

    // Convert data to TSV rows
    const rows = exportData.map(item => [
      item.order_number,
      item.shop_account,
      item.sku,
      item.attributes,
      item.quantity.toString(),
      item.unit_price.toFixed(2),
      item.total_shipping.toFixed(2),
      item.currency,
      item.buyer_specified_logistics,
      item.shipping_warehouse,
      item.buyer_name,
      item.address1,
      item.address2,
      item.city,
      item.province_state,
      item.country_code,
      item.postal_code,
      item.phone,
      item.mobile,
      item.email,
      item.buyer_tax_number,
      item.house_number,
      item.company_name,
      item.order_notes,
      item.image_url,
      item.sales_link,
      item.chinese_customs_name,
      item.english_customs_name,
      item.declared_value_usd.toFixed(2),
      item.declared_weight_g.toString(),
      item.material,
      item.purpose,
      item.hs_code,
      item.customs_attributes,
      item.seller_tax_number_ioss
    ])

    // Combine headers and rows
    const allRows = [headers, ...rows]
    return allRows.map(row => row.join('\t')).join('\n')
  }

  /**
   * Generate export filename with timestamp
   */
  public generateExportFilename(prefix: string = 'dianxiaomi_export'): string {
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return `${prefix}_${timestamp}.tsv`
  }
}

export default DianxiaomiExporter 