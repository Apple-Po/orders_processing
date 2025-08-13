import { POrderGenerator } from '@/lib/porder-generator'
import { PostProcessingValidator } from '@/lib/post-processing-validator'
import { OrderRow } from '@/components/features/orders/CsvUploader'
import { mappingsService } from '@/lib/storage/mappings'

// Mock the mappings service
jest.mock('@/lib/storage/mappings', () => ({
  mappingsService: {
    getSellerAliases: jest.fn(),
    clearSellerAliasCache: jest.fn()
  }
}))

describe('Seller Validation Integration', () => {
  const mockDate = new Date('2024-07-02')
  let generator: POrderGenerator
  let validator: PostProcessingValidator
  const mockMappingsService = mappingsService as jest.Mocked<typeof mappingsService>

  beforeEach(() => {
    generator = new POrderGenerator(mockDate)
    validator = new PostProcessingValidator()
    
    // Mock seller aliases - only include known sellers
    mockMappingsService.getSellerAliases.mockResolvedValue({
      'ROB': { seller_name: 'ROB', seller_alias: 'GB', has_package_insert: false },
      'OFS': { seller_name: 'OFS', seller_alias: 'OF', has_package_insert: false }
    })
  })

  const createTestOrder = (seller: string, orderId: string = 'TEST-001'): OrderRow => ({
    'Order #': orderId,
    'Seller': seller,
    'Supplier': 'HFCH',
    'Product Type': 'Boots',
    'Color': 'Black',
    'Quantity': '1',
    'Eu SIZE': '42',
    'Weight Kg': '1.0',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Test User',
    'Shipping Address 1': '123 Test St',
    'Shipping City': 'Test City',
    'Shipping State/Province': 'TX',
    'Shipping Postal Code': '12345',
    'Shipping Country': 'US',
    'Shipping Phone': '1234567890',
    'Email Address': 'test@test.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  })

  it('should show seller validation errors in validation results instead of blocking processing', async () => {
    const orders = [
      createTestOrder('ROB', 'TEST-001'), // Valid seller
      createTestOrder('UNKNOWN_SELLER', 'TEST-002'), // Invalid seller
      createTestOrder('', 'TEST-003') // Empty seller
    ]

    // Process orders - should not throw error
    const result = await generator.processOrders(orders)
    
    // Processing should complete without throwing
    expect(result).toBeDefined()
    expect(result.processedOrders).toHaveLength(3)
    
    // Create processed orders for validation (simulating what ProcessingPanel does)
    const ordersWithPOrderNumbers = orders.map(originalOrder => {
      const processedOrder = result.processedOrders.find(p => p.originalOrder === originalOrder)
      return {
        ...originalOrder,
        'P. Order #': processedOrder?.pOrderNumber || originalOrder['Order #']
      }
    }) as OrderRow[]

    // Run validation
    const validationResult = await validator.validateOrders(ordersWithPOrderNumbers)
    
    // Should find seller validation issues
    const sellerIssues = validationResult.results
      .flatMap(r => r.issues)
      .filter(issue => issue.category === 'seller')
    
    expect(sellerIssues).toHaveLength(2) // UNKNOWN_SELLER and empty seller
    
    // Check specific error messages
    const unknownSellerIssue = sellerIssues.find(issue => 
      issue.message.includes('UNKNOWN_SELLER')
    )
    expect(unknownSellerIssue).toBeDefined()
    expect(unknownSellerIssue?.type).toBe('error')
    expect(unknownSellerIssue?.field).toBe('Seller')
    
    const emptySellerIssue = sellerIssues.find(issue => 
      issue.message.includes('required for P.Order# generation')
    )
    expect(emptySellerIssue).toBeDefined()
    expect(emptySellerIssue?.type).toBe('error')
    expect(emptySellerIssue?.field).toBe('Seller')
  })

  it('should not show seller errors for valid sellers', async () => {
    const orders = [
      createTestOrder('ROB', 'TEST-001'),
      createTestOrder('OFS', 'TEST-002')
    ]

    const result = await generator.processOrders(orders)
    
    const ordersWithPOrderNumbers = orders.map(originalOrder => {
      const processedOrder = result.processedOrders.find(p => p.originalOrder === originalOrder)
      return {
        ...originalOrder,
        'P. Order #': processedOrder?.pOrderNumber || originalOrder['Order #']
      }
    }) as OrderRow[]

    const validationResult = await validator.validateOrders(ordersWithPOrderNumbers)
    
    // Should not find seller validation issues for valid sellers
    const sellerIssues = validationResult.results
      .flatMap(r => r.issues)
      .filter(issue => issue.category === 'seller')
    
    expect(sellerIssues).toHaveLength(0)
  })
})
