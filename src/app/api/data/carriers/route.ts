import { NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'

interface CarrierPricing {
  country: string
  states_province: string | null
  shipping_method: string
  min_weight: number
  max_weight: number
  shipping_cost: number
  dealing_fee: number | null
  extra_fee: number | null
  po_box: string | null
  district: number | null
  postal_code: string | null
  note_json: string | null
}

interface CarrierInfo {
  name: string
  shippingMethods: string[]
  countries: string[]
  hasStateSpecific: boolean
}

export async function GET() {
  try {
    const carriersDir = path.join(process.cwd(), 'storage', 'data', 'carriers')
    
    // Read all carrier JSON files
    const files = await fs.readdir(carriersDir)
    const carrierFiles = files.filter(file => file.endsWith('.json'))
    
    const carriersData: Record<string, CarrierInfo> = {}
    const carrierPrices: Record<string, CarrierPricing[]> = {}
    
    for (const file of carrierFiles) {
      const filePath = path.join(carriersDir, file)
      const fileContent = await fs.readFile(filePath, 'utf8')
      const pricingData: CarrierPricing[] = JSON.parse(fileContent)
      
      // Extract carrier name from filename (remove -prices.json)
      const carrierName = file
        .replace('-prices.json', '')
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
        .replace('Sf', 'SF') // Fix SF Express capitalization
        .replace('Dhl', 'DHL') // Fix DHL capitalization
        .replace('Yun', 'YUN') // Fix YUN capitalization
        .replace('4px', '4PX') // Fix 4PX capitalization
      
      // Store raw pricing data for shipping calculator (with expected keys)
      if (carrierName === 'China Post') {
        carrierPrices['chinaPostPrices'] = pricingData
      } else if (carrierName === 'DHL') {
        carrierPrices['dhlPrices'] = pricingData
      } else if (carrierName === 'SF Express') {
        carrierPrices['sfExpressPrices'] = pricingData
      } else if (carrierName === 'YUN') {
        carrierPrices['yunPrices'] = pricingData
      } else if (carrierName === '4PX') {
        carrierPrices['4pxPrices'] = pricingData
      }
      
      // Extract unique shipping methods and countries for rule builder
      const shippingMethods = Array.from(new Set(pricingData.map(item => item.shipping_method)))
      const countries = Array.from(new Set(pricingData.map(item => item.country)))
      const hasStateSpecific = pricingData.some(item => item.states_province !== null)
      
      carriersData[carrierName] = {
        name: carrierName,
        shippingMethods: shippingMethods.sort(),
        countries: countries.sort(),
        hasStateSpecific
      }
    }
    
    // Convert to array and sort by name
    const carriers = Object.values(carriersData).sort((a, b) => a.name.localeCompare(b.name))
    
    return NextResponse.json({
      success: true,
      carriers,
      totalCarriers: carriers.length,
      totalShippingMethods: carriers.reduce((sum, carrier) => sum + carrier.shippingMethods.length, 0),
      // Include pricing data for shipping calculator compatibility
      ...carrierPrices
    })
    
  } catch (error) {
    console.error('Error fetching carrier data:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to load carrier data',
        carriers: [],
        totalCarriers: 0,
        totalShippingMethods: 0
      },
      { status: 500 }
    )
  }
} 