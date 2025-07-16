import { POrderGenerator } from '@/lib/porder-generator'
import { OrderRow } from '@/components/features/orders/CsvUploader'

// Sample test data from the CSV files (key representative orders)
const sampleOrdersWithoutPOrder: OrderRow[] = [
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9055',
    'Product Type': 'Boots',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for generation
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
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9059',
    'Product Type': 'Slipons',
    'Variant Name': "Women's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for generation
    'Eu SIZE': '41',
    'Weight Kg': '0.81',
    'cmb': '0.0042',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Ros Baylis',
    'Shipping Address 1': '4 Ash Villas',
    'Shipping Address 2': 'Dudleston',
    'Shipping City': 'Ellesmere',
    'Shipping State/Province': 'ENG',
    'Shipping Postal Code': 'SY12 9JU',
    'Shipping Country': 'GB',
    'Shipping Phone': '7940796599',
    'Email Address': 'rosbaylis@btinternet.com',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'OFS',
    'Order #': '183-9059-S1',
    'Product Type': 'Slipons',
    'Variant Name': "Men's Sizes",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for generation
    'Eu SIZE': '43',
    'Weight Kg': '0.84',
    'cmb': '0.0046',
    'shipping method': 'Standard',
    'Shipping Full Name': 'Ros Baylis',
    'Shipping Address 1': '4 Ash Villas',
    'Shipping Address 2': 'Dudleston',
    'Shipping City': 'Ellesmere',
    'Shipping State/Province': 'ENG',
    'Shipping Postal Code': 'SY12 9JU',
    'Shipping Country': 'GB',
    'Shipping Phone': '7940796599',
    'Email Address': 'rosbaylis@btinternet.com',
    'EU Country': 'EU Country',
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '173-87922',
    'Product Type': 'Stickers',
    'Variant Name': 'Free Gift',
    'Color': 'Colorful',
    'Quantity': '1',
    'P. Order #': '', // Empty but should be skipped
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
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '173-87922-S1',
    'Product Type': 'Boots',
    'Variant Name': "Women's Boots",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for generation
    'Eu SIZE': '44',
    'Weight Kg': '1.32',
    'cmb': '0.0099',
    'shipping method': 'Standard',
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
    'Old Tracking Numbers': ''
  },
  {
    'Supplier': 'HFCH',
    'Seller': 'RAW',
    'Order #': '173-87922-S2',
    'Product Type': 'Boots',
    'Variant Name': "Women's Boots",
    'Color': 'Black Sole',
    'Quantity': '1',
    'P. Order #': '', // Empty for generation
    'Eu SIZE': '44',
    'Weight Kg': '1.32',
    'cmb': '0.0099',
    'shipping method': 'Standard',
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
    'P. Order #': '', // Empty for generation
    'Eu SIZE': '36',
    'Weight Kg': '0.51',
    'cmb': '0.0053',
    'shipping method': 'Standard',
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
  },
  {
    'Supplier': 'MCCH', // Not eligible supplier
    'Seller': 'PPR',
    'Order #': '1855-5047079190704_1',
    'Product Type': 'Classicvibecap',
    'Variant Name': '',
    'Color': 'Vibing Color',
    'Quantity': '1',
    'P. Order #': '', // Empty but should be skipped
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
  }
]

// Expected P.Order# results (corrected for fresh start - counter begins at 1)
const expectedPOrders = new Map<string, string>([
  ['183-9055', 'OF-0630-1-1-1-39.5B'],           // First OFS order
  ['183-9059', 'OF-0630-2-1-2-41B'],              // Second OFS order, first item
  ['183-9059-S1', 'OF-0630-2-2-2-43B'],          // Second OFS order, second item
  ['10572-323529', 'PGB-0630-3-1-1-36B'],        // Third order (ROB->PGB)
  ['173-87922-S1', 'RW-0630-4-1-2-44B'],         // Fourth order (RAW->RW), first item
  ['173-87922-S2', 'RW-0630-4-2-2-44B']          // Fourth order (RAW->RW), second item
])

describe('Real Data P.Order# Generation Validation', () => {
  let porderGenerator: POrderGenerator

  beforeAll(() => {
    // Use the date from the P.order# format (0630 = June 30th)
    const selectedDate = new Date('2024-06-30')
    porderGenerator = new POrderGenerator(selectedDate)
  })

  test('should generate P.Order# numbers that match the expected results', () => {
    // Generate P.order# numbers for sample orders
    const result = porderGenerator.processOrders(sampleOrdersWithoutPOrder)

    console.log('\nGeneration Statistics:')
    console.log(`Total orders: ${result.stats.totalOrders}`)
    console.log(`Eligible orders: ${result.stats.eligibleOrders}`)
    console.log(`Generated P.Order#s: ${result.stats.generatedPOrders}`)
    console.log(`Skipped orders: ${result.stats.skippedOrders}`)

    // Track matches and mismatches
    const matches: Array<{orderNumber: string, expected: string, actual: string}> = []
    const mismatches: Array<{orderNumber: string, expected: string, actual: string}> = []

    // Compare generated P.Order# numbers with expected ones
    result.validOrders.forEach(processedOrder => {
      const orderNumber = processedOrder.originalOrder['Order #']
      const expectedPOrder = expectedPOrders.get(orderNumber)
      const actualPOrder = processedOrder.pOrderNumber

      if (expectedPOrder) {
        if (actualPOrder === expectedPOrder) {
          matches.push({
            orderNumber,
            expected: expectedPOrder,
            actual: actualPOrder
          })
        } else {
          mismatches.push({
            orderNumber,
            expected: expectedPOrder,
            actual: actualPOrder || 'NOT_GENERATED'
          })
        }
      }
    })

    console.log(`\nValidation Results:`)
    console.log(`✅ Matches: ${matches.length}`)
    console.log(`❌ Mismatches: ${mismatches.length}`)

    // Log all matches
    if (matches.length > 0) {
      console.log('\nMatches:')
      matches.forEach(match => {
        console.log(`  ${match.orderNumber}: ${match.expected} ✓`)
      })
    }

    // Log all mismatches
    if (mismatches.length > 0) {
      console.log('\nMismatches:')
      mismatches.forEach(mismatch => {
        console.log(`  ${mismatch.orderNumber}:`)
        console.log(`    Expected: ${mismatch.expected}`)
        console.log(`    Actual:   ${mismatch.actual}`)
      })
    }

    // Show skipped orders details
    if (result.skippedOrders.length > 0) {
      console.log('\nSkipped Orders:')
      result.skippedOrders.forEach(skipped => {
        console.log(`  ${skipped.originalOrder['Order #']}: ${skipped.skipReason}`)
      })
    }

    // The test passes if we have matches and no mismatches
    expect(matches.length).toBeGreaterThan(0)
    expect(mismatches.length).toBe(0)
  })

  test('should properly handle stickers and ineligible suppliers', () => {
    const result = porderGenerator.processOrders(sampleOrdersWithoutPOrder)

    // Check that stickers are properly skipped
    const stickerOrders = result.skippedOrders.filter(order => 
      order.originalOrder['Product Type'] === 'Stickers'
    )
    
    console.log(`\nSticker orders (should be skipped): ${stickerOrders.length}`)
    stickerOrders.forEach(order => {
      console.log(`  ${order.originalOrder['Order #']}: ${order.skipReason}`)
    })

    // Check that ineligible suppliers are properly skipped
    const ineligibleSupplierOrders = result.skippedOrders.filter(order => 
      !['HFCH', 'PECH'].includes(order.originalOrder.Supplier)
    )
    
    console.log(`\nIneligible supplier orders (should be skipped): ${ineligibleSupplierOrders.length}`)
    ineligibleSupplierOrders.forEach(order => {
      console.log(`  ${order.originalOrder['Order #']}: ${order.originalOrder.Supplier} - ${order.skipReason}`)
    })

    expect(stickerOrders.length).toBeGreaterThan(0)
    expect(ineligibleSupplierOrders.length).toBeGreaterThan(0)
  })

  test('should generate correct P.Order# format', () => {
    const result = porderGenerator.processOrders(sampleOrdersWithoutPOrder)

    // Check format of generated P.Order# numbers
    const validPOrders = result.validOrders.filter(order => order.pOrderNumber)
    
    console.log(`\nChecking P.Order# format for ${validPOrders.length} orders:`)
    
    validPOrders.forEach(order => {
      const pOrder = order.pOrderNumber!
      console.log(`  ${order.originalOrder['Order #']}: ${pOrder}`)
      
      // Check format: {SellerAlias}-{MMDD}-{OrderCount}-{ItemCount}-{TotalItems}-{Size}{Color}
      const formatRegex = /^[A-Z]{1,4}-\d{4}-\d+-\d+-\d+-.+$/
      expect(pOrder).toMatch(formatRegex)
    })
  })
}) 