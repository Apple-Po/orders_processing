import { z } from 'zod'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Zod schema for OD export validation (same as in CsvUploader)
const OrderRowSchema = z.object({
  'Supplier': z.string().min(1, 'Supplier is required'),
  'Seller': z.string().min(1, 'Seller is required'),
  'Order #': z.string().min(1, 'Order # is required'),
  'Product Type': z.string().min(1, 'Product Type is required'),
  'Variant Name': z.string().optional(),
  'Color': z.string().min(1, 'Color is required'),
  'Quantity': z.string().regex(/^\d+$/, 'Quantity must be a number'),
  'P. Order #': z.string().optional(),
  'Eu SIZE': z.string().min(1, 'EU SIZE is required'),
  'Weight Kg': z.string().regex(/^\d*\.?\d+$/, 'Weight must be a valid number'),
  'cmb': z.string().optional(),
  'shipping method': z.enum(['Standard', 'Express'], { 
    errorMap: () => ({ message: 'Shipping method must be Standard or Express' })
  }),
  'Shipping Full Name': z.string().min(1, 'Shipping name is required'),
  'Shipping Address 1': z.string().min(1, 'Shipping address is required'),
  'Shipping Address 2': z.string().optional(),
  'Shipping City': z.string().min(1, 'Shipping city is required'),
  'Shipping State/Province': z.string().optional(),
  'Shipping Postal Code': z.string().min(1, 'Postal code is required'),
  'Shipping Country': z.string().length(2, 'Country must be 2-letter code'),
  'Shipping Phone': z.string().optional(),
  'Email Address': z.string().email('Invalid email format').optional(),
  'EU Country': z.string().optional(),
  'Old Tracking Numbers': z.string().optional()
})

// Test data for validation
const validOrderData: OrderRow[] = [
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
  {
    'Supplier': 'PECH',
    'Seller': 'ROB',
    'Order #': '10572-323529',
    'Product Type': 'Sneakers',
    'Variant Name': "Women's Sneakers Black",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '',
    'Eu SIZE': '36',
    'Weight Kg': '0.51',
    'cmb': '0.0053',
    'shipping method': 'Express',
    'Shipping Full Name': 'NILKA CARABALLO SANABRIA',
    'Shipping Address 1': 'Urb Villa De Castro',
    'Shipping Address 2': 'C-4 G-5',
    'Shipping City': 'Caguas',
    'Shipping State/Province': 'PR',
    'Shipping Postal Code': '725',
    'Shipping Country': 'US',
    'Shipping Phone': '',
    'Email Address': 'nilka_cara@yahoo.com',
    'EU Country': '',
    'Old Tracking Numbers': ''
  }
]

// Invalid test data for validation testing
const invalidOrderData = [
  {
    // Missing required fields
    'Supplier': '',
    'Seller': '',
    'Order #': '',
    'Product Type': '',
    'Color': '',
    'Quantity': 'invalid',
    'P. Order #': '',
    'Eu SIZE': '',
    'Weight Kg': 'invalid',
    'cmb': '',
    'shipping method': 'Invalid',
    'Shipping Full Name': '',
    'Shipping Address 1': '',
    'Shipping Address 2': '',
    'Shipping City': '',
    'Shipping State/Province': '',
    'Shipping Postal Code': '',
    'Shipping Country': 'INVALID',
    'Shipping Phone': '',
    'Email Address': 'invalid-email',
    'EU Country': '',
    'Old Tracking Numbers': ''
  }
]

interface ValidationError {
  field: string
  message: string
  value: string
}

function validateOrderData(data: unknown[]): { validRows: OrderRow[], errors: ValidationError[] } {
  const validRows: OrderRow[] = []
  const errors: ValidationError[] = []

  data.forEach((row, index) => {
    try {
      const validatedRow = OrderRowSchema.parse(row)
      validRows.push(validatedRow)
    } catch (error) {
      if (error instanceof z.ZodError) {
        error.errors.forEach(err => {
          errors.push({
            field: err.path.join('.'),
            message: err.message,
            value: String((row as any)[err.path[0]] || '')
          })
        })
      }
    }
  })

  return { validRows, errors }
}

function validateBusinessRules(orders: OrderRow[]): { validOrders: OrderRow[], errors: string[] } {
  const validOrders: OrderRow[] = []
  const errors: string[] = []

  const eligibleSuppliers = ['HFCH', 'PECH']
  const sellerAliases = ['OFS', 'RAW', 'LLA', 'SKT', 'ROB']
  const validCountryCodes = ['AU', 'US', 'CA', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'CH', 'SE', 'NO', 'DK', 'FI', 'PT', 'GR', 'IE', 'LU', 'CZ', 'SK', 'HU', 'PL', 'SI', 'EE', 'LV', 'LT', 'MT', 'CY', 'BG', 'RO', 'HR']

  orders.forEach((order, index) => {
    let isValid = true
    const rowNumber = index + 2 // +2 to account for header row and 0-based index
    
    // Check supplier eligibility
    if (!eligibleSuppliers.includes(order.Supplier)) {
      errors.push(`Row ${rowNumber}: Supplier "${order.Supplier}" is not eligible. Only HFCH and PECH are supported.`)
      isValid = false
    }

    // Check seller alias exists
    if (!sellerAliases.includes(order.Seller)) {
      errors.push(`Row ${rowNumber}: Seller "${order.Seller}" not found in alias mapping.`)
      isValid = false
    }

    // Check country code is supported
    if (!validCountryCodes.includes(order['Shipping Country'])) {
      errors.push(`Row ${rowNumber}: Country "${order['Shipping Country']}" is not supported for shipping.`)
      isValid = false
    }

    // Check required address fields
    if (!order['Shipping Address 1'] || order['Shipping Address 1'].length < 5) {
      errors.push(`Row ${rowNumber}: Shipping address is too short (minimum 5 characters).`)
      isValid = false
    }

    // Check quantity is positive
    const quantity = parseInt(order.Quantity)
    if (quantity <= 0) {
      errors.push(`Row ${rowNumber}: Quantity must be greater than 0.`)
      isValid = false
    }

    // Check weight is positive
    const weight = parseFloat(order['Weight Kg'])
    if (weight <= 0) {
      errors.push(`Row ${rowNumber}: Weight must be greater than 0.`)
      isValid = false
    }

    if (isValid) {
      validOrders.push(order)
    }
  })

  return { validOrders, errors }
}

describe('OD Export Data Validation', () => {
  describe('Schema Validation', () => {
    test('should validate all required fields are present', () => {
      const result = validateOrderData(validOrderData)
      
      expect(result.validRows).toHaveLength(2)
      expect(result.errors).toHaveLength(0)
      
      // Check specific fields exist
      result.validRows.forEach(order => {
        expect(order.Supplier).toBeDefined()
        expect(order.Seller).toBeDefined()
        expect(order['Order #']).toBeDefined()
        expect(order['Product Type']).toBeDefined()
        expect(order.Color).toBeDefined()
        expect(order.Quantity).toBeDefined()
        expect(order['Eu SIZE']).toBeDefined()
        expect(order['Weight Kg']).toBeDefined()
        expect(order['shipping method']).toBeDefined()
        expect(order['Shipping Full Name']).toBeDefined()
        expect(order['Shipping Address 1']).toBeDefined()
        expect(order['Shipping City']).toBeDefined()
        expect(order['Shipping Postal Code']).toBeDefined()
        expect(order['Shipping Country']).toBeDefined()
      })
    })

    test('should reject invalid data with proper error messages', () => {
      const result = validateOrderData(invalidOrderData)
      
      expect(result.validRows).toHaveLength(0)
      expect(result.errors.length).toBeGreaterThan(0)
      
      console.log('\nValidation Errors Found:')
      result.errors.forEach(error => {
        console.log(`  ${error.field}: ${error.message} (value: "${error.value}")`)
      })
      
      // Check specific error types
      const errorFields = result.errors.map(err => err.field)
      expect(errorFields).toContain('Supplier')
      expect(errorFields).toContain('Seller')
      expect(errorFields).toContain('Order #')
      expect(errorFields).toContain('Product Type')
      expect(errorFields).toContain('Color')
      expect(errorFields).toContain('Quantity')
      expect(errorFields).toContain('Eu SIZE')
      expect(errorFields).toContain('Weight Kg')
      expect(errorFields).toContain('shipping method')
      expect(errorFields).toContain('Shipping Country')
      expect(errorFields).toContain('Email Address')
    })

    test('should validate data types correctly', () => {
      const result = validateOrderData(validOrderData)
      
      result.validRows.forEach(order => {
        // String fields
        expect(typeof order.Supplier).toBe('string')
        expect(typeof order.Seller).toBe('string')
        expect(typeof order['Order #']).toBe('string')
        expect(typeof order['Product Type']).toBe('string')
        expect(typeof order.Color).toBe('string')
        expect(typeof order.Quantity).toBe('string')
        expect(typeof order['Eu SIZE']).toBe('string')
        expect(typeof order['Weight Kg']).toBe('string')
        expect(typeof order['shipping method']).toBe('string')
        expect(typeof order['Shipping Full Name']).toBe('string')
        expect(typeof order['Shipping Address 1']).toBe('string')
        expect(typeof order['Shipping City']).toBe('string')
        expect(typeof order['Shipping Postal Code']).toBe('string')
        expect(typeof order['Shipping Country']).toBe('string')
        
        // Validate numeric string formats
        expect(order.Quantity).toMatch(/^\d+$/)
        expect(order['Weight Kg']).toMatch(/^\d*\.?\d+$/)
        
        // Validate country code format
        expect(order['Shipping Country']).toHaveLength(2)
        
        // Validate shipping method enum
        expect(['Standard', 'Express']).toContain(order['shipping method'])
      })
    })

    test('should validate email format when provided', () => {
      const orderWithValidEmail = { ...validOrderData[0], 'Email Address': 'test@example.com' }
      const orderWithInvalidEmail = { ...validOrderData[0], 'Email Address': 'invalid-email' }
      
      const validResult = validateOrderData([orderWithValidEmail])
      expect(validResult.validRows).toHaveLength(1)
      expect(validResult.errors).toHaveLength(0)
      
      const invalidResult = validateOrderData([orderWithInvalidEmail])
      expect(invalidResult.validRows).toHaveLength(0)
      expect(invalidResult.errors).toHaveLength(1)
      expect(invalidResult.errors[0].field).toBe('Email Address')
      expect(invalidResult.errors[0].message).toBe('Invalid email format')
    })
  })

  describe('Business Rules Validation', () => {
    test('should validate supplier eligibility', () => {
      const result = validateBusinessRules(validOrderData)
      
      expect(result.validOrders).toHaveLength(2)
      expect(result.errors).toHaveLength(0)
      
      // Test with invalid supplier
      const invalidSupplierOrder = { ...validOrderData[0], Supplier: 'INVALID' }
      const invalidResult = validateBusinessRules([invalidSupplierOrder])
      
      expect(invalidResult.validOrders).toHaveLength(0)
      expect(invalidResult.errors).toHaveLength(1)
      expect(invalidResult.errors[0]).toContain('Row 2: Supplier "INVALID" is not eligible. Only HFCH and PECH are supported.')
    })

    test('should validate seller alias mapping', () => {
      // Test with invalid seller
      const invalidSellerOrder = { ...validOrderData[0], Seller: 'INVALID' }
      const result = validateBusinessRules([invalidSellerOrder])
      
      expect(result.validOrders).toHaveLength(0)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]).toContain('Row 2: Seller "INVALID" not found in alias mapping.')
    })

    test('should validate country code support', () => {
      // Test with invalid country
      const invalidCountryOrder = { ...validOrderData[0], 'Shipping Country': 'XX' }
      const result = validateBusinessRules([invalidCountryOrder])
      
      expect(result.validOrders).toHaveLength(0)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]).toContain('Row 2: Country "XX" is not supported for shipping.')
    })

    test('should validate address completeness', () => {
      // Test with short address
      const shortAddressOrder = { ...validOrderData[0], 'Shipping Address 1': '123' }
      const result = validateBusinessRules([shortAddressOrder])
      
      expect(result.validOrders).toHaveLength(0)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]).toContain('Row 2: Shipping address is too short (minimum 5 characters).')
    })

    test('should validate positive quantities and weights', () => {
      // Test with zero quantity
      const zeroQuantityOrder = { ...validOrderData[0], Quantity: '0' }
      const result = validateBusinessRules([zeroQuantityOrder])
      
      expect(result.validOrders).toHaveLength(0)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]).toContain('Row 2: Quantity must be greater than 0.')
      
      // Test with zero weight
      const zeroWeightOrder = { ...validOrderData[0], 'Weight Kg': '0' }
      const weightResult = validateBusinessRules([zeroWeightOrder])
      
      expect(weightResult.validOrders).toHaveLength(0)
      expect(weightResult.errors).toHaveLength(1)
      expect(weightResult.errors[0]).toContain('Row 2: Weight must be greater than 0.')
    })
  })

  describe('Complete Validation Pipeline', () => {
    test('should run complete validation pipeline', () => {
      // Step 1: Schema validation
      const schemaResult = validateOrderData(validOrderData)
      expect(schemaResult.validRows).toHaveLength(2)
      expect(schemaResult.errors).toHaveLength(0)
      
      // Step 2: Business rules validation
      const businessResult = validateBusinessRules(schemaResult.validRows)
      expect(businessResult.validOrders).toHaveLength(2)
      expect(businessResult.errors).toHaveLength(0)
      
      console.log('\nComplete Validation Summary:')
      console.log(`✅ Schema validation: ${schemaResult.validRows.length} valid rows`)
      console.log(`✅ Business rules validation: ${businessResult.validOrders.length} valid orders`)
      console.log(`✅ Total validation errors: ${schemaResult.errors.length + businessResult.errors.length}`)
    })

    test('should handle mixed valid and invalid data', () => {
      const mixedData = [
        validOrderData[0],  // Valid
        invalidOrderData[0], // Invalid schema
        { ...validOrderData[1], Supplier: 'INVALID' } // Invalid business rule
      ]
      
      // Step 1: Schema validation
      const schemaResult = validateOrderData(mixedData)
      expect(schemaResult.validRows).toHaveLength(2) // Only 2 pass schema validation
      expect(schemaResult.errors.length).toBeGreaterThan(0)
      
      // Step 2: Business rules validation
      const businessResult = validateBusinessRules(schemaResult.validRows)
      expect(businessResult.validOrders).toHaveLength(1) // Only 1 passes business rules
      expect(businessResult.errors).toHaveLength(1)
      
      console.log('\nMixed Data Validation Results:')
      console.log(`📊 Initial rows: ${mixedData.length}`)
      console.log(`✅ Passed schema validation: ${schemaResult.validRows.length}`)
      console.log(`✅ Passed business rules: ${businessResult.validOrders.length}`)
      console.log(`❌ Schema errors: ${schemaResult.errors.length}`)
      console.log(`❌ Business rule errors: ${businessResult.errors.length}`)
    })
  })
}) 