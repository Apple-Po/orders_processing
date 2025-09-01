import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import * as fs from 'fs'
import * as path from 'path'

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
  district: string | null
  postal_code: string | null
  note_json: string | null
}

interface CarrierData {
  name: string
  data: CarrierPricing[]
}

export async function GET(request: NextRequest) {
  // Simple auth check
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
  if (!token) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const carriersPath = path.join(process.cwd(), 'storage', 'data', 'carriers')
    
    // Discover all carrier files
    const files = fs.readdirSync(carriersPath)
    const carrierFiles = files.filter(file => file.endsWith('.json'))
    
    const carriers: CarrierData[] = []
    
    // Load all carrier data
    for (const file of carrierFiles) {
      try {
        const filePath = path.join(carriersPath, file)
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as CarrierPricing[]
        
        carriers.push({
          name: file.replace('.json', ''),
          data
        })
      } catch (fileError) {
        console.error(`Failed to load carrier file ${file}:`, fileError)
      }
    }
    
    return NextResponse.json({
      success: true,
      carriers,
      loadedAt: new Date().toISOString(),
      count: carriers.length
    })
    
  } catch (err) {
    console.error('Failed to load carrier data:', err)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to load carrier data',
        details: err instanceof Error ? err.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  return NextResponse.json(
    { error: 'Method not allowed' }, 
    { status: 405 }
  )
}