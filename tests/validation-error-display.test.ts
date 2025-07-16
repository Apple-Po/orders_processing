import { z } from 'zod'

// Test validation error display functionality
describe('Validation Error Display', () => {
  // Mock validation schema (matching CsvUploader)
  const OrderRowSchema = z.object({
    'Supplier': z.string().min(1, 'Supplier is required'),
    'Seller': z.string().min(1, 'Seller is required'),
    'Order #': z.string().min(1, 'Order # is required'),
    'Product Type': z.string().min(1, 'Product Type is required'),
    'Color': z.string().min(1, 'Color is required'),
    'Quantity': z.string().regex(/^\d+$/, 'Quantity must be a number'),
    'P. Order #': z.string().optional(),
    'Eu SIZE': z.string().min(1, 'EU SIZE is required'),
    'Weight Kg': z.string().regex(/^\d*\.?\d+$/, 'Weight must be a valid number'),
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

  interface ValidationError {
    row: number
    field: string
    message: string
    value: string
  }

  function validateOrderData(data: unknown[]): { validRows: any[], errors: ValidationError[] } {
    const validRows: any[] = []
    const errors: ValidationError[] = []

    data.forEach((row, index) => {
      try {
        const validatedRow = OrderRowSchema.parse(row)
        validRows.push(validatedRow)
      } catch (error) {
        if (error instanceof z.ZodError) {
          error.errors.forEach(err => {
            errors.push({
              row: index + 2, // +2 to account for header row and 0-based index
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

  test('should generate detailed validation errors', () => {
    const invalidData = [
      {
        'Supplier': '', // Missing
        'Seller': 'OFS',
        'Order #': '123',
        'Product Type': '', // Missing
        'Color': 'Blue',
        'Quantity': 'invalid', // Invalid format
        'P. Order #': '',
        'Eu SIZE': '', // Missing
        'Weight Kg': 'not-a-number', // Invalid format
        'shipping method': 'Invalid', // Invalid enum value
        'Shipping Full Name': '', // Missing
        'Shipping Address 1': '', // Missing
        'Shipping City': 'New York',
        'Shipping Postal Code': '10001',
        'Shipping Country': 'USA', // Invalid length
        'Email Address': 'invalid-email', // Invalid format
        'EU Country': ''
      }
    ]

    const result = validateOrderData(invalidData)
    
    expect(result.validRows).toHaveLength(0)
    expect(result.errors.length).toBeGreaterThan(0)
    
    // Check that specific validation errors are present
    const errorFields = result.errors.map(err => err.field)
    expect(errorFields).toContain('Supplier')
    expect(errorFields).toContain('Product Type')
    expect(errorFields).toContain('Quantity')
    expect(errorFields).toContain('Eu SIZE')
    expect(errorFields).toContain('Weight Kg')
    expect(errorFields).toContain('shipping method')
    expect(errorFields).toContain('Shipping Full Name')
    expect(errorFields).toContain('Shipping Address 1')
    expect(errorFields).toContain('Shipping Country')
    expect(errorFields).toContain('Email Address')

    // Check error structure
    result.errors.forEach(error => {
      expect(error).toHaveProperty('row')
      expect(error).toHaveProperty('field')
      expect(error).toHaveProperty('message')
      expect(error).toHaveProperty('value')
      expect(error.row).toBe(2) // Row 2 (accounting for header row)
      expect(typeof error.field).toBe('string')
      expect(typeof error.message).toBe('string')
      expect(typeof error.value).toBe('string')
    })

    console.log('\nGenerated Validation Errors:')
    result.errors.forEach(error => {
      console.log(`  Row ${error.row} | ${error.field}: ${error.message} (value: "${error.value}")`)
    })
  })

  test('should format validation errors for CSV export', () => {
    const errors: ValidationError[] = [
      {
        row: 2,
        field: 'Supplier',
        message: 'Supplier is required',
        value: ''
      },
      {
        row: 2,
        field: 'Quantity',
        message: 'Quantity must be a number',
        value: 'invalid'
      },
      {
        row: 3,
        field: 'Email Address',
        message: 'Invalid email format',
        value: 'bad-email'
      }
    ]

    const csvContent = errors.map(error => 
      `${error.row},${error.field},${error.message},${error.value}`
    ).join('\n')

    const expectedCsv = `2,Supplier,Supplier is required,
2,Quantity,Quantity must be a number,invalid
3,Email Address,Invalid email format,bad-email`

    expect(csvContent).toBe(expectedCsv)
  })

  test('should handle valid data without errors', () => {
    const validData = [
      {
        'Supplier': 'HFCH',
        'Seller': 'OFS',
        'Order #': '183-9055',
        'Product Type': 'Boots',
        'Color': 'Black Sole',
        'Quantity': '1',
        'P. Order #': '',
        'Eu SIZE': '39.5',
        'Weight Kg': '1.2',
        'shipping method': 'Standard',
        'Shipping Full Name': 'John Doe',
        'Shipping Address 1': '123 Main St',
        'Shipping Address 2': '',
        'Shipping City': 'New York',
        'Shipping State/Province': 'NY',
        'Shipping Postal Code': '10001',
        'Shipping Country': 'US',
        'Shipping Phone': '555-1234',
        'Email Address': 'john@example.com',
        'EU Country': '',
        'Old Tracking Numbers': ''
      }
    ]

    const result = validateOrderData(validData)
    
    expect(result.validRows).toHaveLength(1)
    expect(result.errors).toHaveLength(0)
  })

  test('should provide specific error messages for different validation types', () => {
    const testCases = [
      { field: 'Supplier', value: '', expectedMessage: 'Supplier is required' },
      { field: 'Quantity', value: 'abc', expectedMessage: 'Quantity must be a number' },
      { field: 'Weight Kg', value: 'invalid', expectedMessage: 'Weight must be a valid number' },
      { field: 'shipping method', value: 'Invalid', expectedMessage: 'Shipping method must be Standard or Express' },
      { field: 'Shipping Country', value: 'USA', expectedMessage: 'Country must be 2-letter code' },
      { field: 'Email Address', value: 'invalid-email', expectedMessage: 'Invalid email format' }
    ]

    testCases.forEach(({ field, value, expectedMessage }) => {
      const testData = [{
        'Supplier': field === 'Supplier' ? value : 'HFCH',
        'Seller': 'OFS',
        'Order #': '123',
        'Product Type': 'Boots',
        'Color': 'Black',
        'Quantity': field === 'Quantity' ? value : '1',
        'P. Order #': '',
        'Eu SIZE': '39',
        'Weight Kg': field === 'Weight Kg' ? value : '1.2',
        'shipping method': field === 'shipping method' ? value : 'Standard',
        'Shipping Full Name': 'John Doe',
        'Shipping Address 1': '123 Main St',
        'Shipping City': 'New York',
        'Shipping Postal Code': '10001',
        'Shipping Country': field === 'Shipping Country' ? value : 'US',
        'Email Address': field === 'Email Address' ? value : 'john@example.com',
        'EU Country': '',
        'Old Tracking Numbers': ''
      }]

      const result = validateOrderData(testData)
      const fieldError = result.errors.find(err => err.field === field)
      
      expect(fieldError).toBeDefined()
      expect(fieldError!.message).toBe(expectedMessage)
      expect(fieldError!.value).toBe(value)
    })
  })
}) 