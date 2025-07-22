import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { CarrierRule } from '@/stores/carrier-settings-store'

const RULES_FILE_PATH = path.join(process.cwd(), 'storage/data/rules/optional-rules.json')

// Ensure the directory exists
async function ensureDirectoryExists() {
  const dir = path.dirname(RULES_FILE_PATH)
  try {
    await fs.access(dir)
  } catch {
    await fs.mkdir(dir, { recursive: true })
  }
}

// GET - Read carrier rules
export async function GET() {
  try {
    await ensureDirectoryExists()
    
    try {
      const data = await fs.readFile(RULES_FILE_PATH, 'utf8')
      const rules = JSON.parse(data) as CarrierRule[]
      return NextResponse.json(rules)
    } catch (fileError) {
      // File doesn't exist or is invalid, return empty array
      console.log('Carrier rules file not found or invalid, returning empty array')
      return NextResponse.json([])
    }
  } catch (error) {
    console.error('Error reading carrier rules:', error)
    return NextResponse.json(
      { error: 'Failed to read carrier rules' },
      { status: 500 }
    )
  }
}

// POST - Save carrier rules
export async function POST(request: NextRequest) {
  try {
    const rules = await request.json() as CarrierRule[]
    
    // Validate the rules data
    if (!Array.isArray(rules)) {
      return NextResponse.json(
        { error: 'Invalid rules data - must be an array' },
        { status: 400 }
      )
    }

    // Basic validation of each rule
    for (const rule of rules) {
      if (!rule.id || !rule.name || !rule.type || typeof rule.active !== 'boolean') {
        return NextResponse.json(
          { error: 'Invalid rule data - missing required fields' },
          { status: 400 }
        )
      }
    }

    await ensureDirectoryExists()
    
    // Write to file with pretty formatting
    await fs.writeFile(RULES_FILE_PATH, JSON.stringify(rules, null, 2), 'utf8')
    
    console.log(`Saved ${rules.length} carrier rules to file`)
    
    return NextResponse.json({ 
      success: true, 
      message: `Saved ${rules.length} rules successfully`,
      count: rules.length 
    })
  } catch (error) {
    console.error('Error saving carrier rules:', error)
    return NextResponse.json(
      { error: 'Failed to save carrier rules' },
      { status: 500 }
    )
  }
}

// PUT - Update specific rule
export async function PUT(request: NextRequest) {
  try {
    const { ruleId, rule } = await request.json()
    
    if (!ruleId || !rule) {
      return NextResponse.json(
        { error: 'Missing ruleId or rule data' },
        { status: 400 }
      )
    }

    // Read existing rules
    const existingRules = await GET().then(res => res.json()) as CarrierRule[]
    
    // Find and update the rule
    const ruleIndex = existingRules.findIndex(r => r.id === ruleId)
    
    if (ruleIndex === -1) {
      return NextResponse.json(
        { error: 'Rule not found' },
        { status: 404 }
      )
    }

    existingRules[ruleIndex] = { ...rule, updatedAt: new Date() }
    
    // Save back to file
    await fs.writeFile(RULES_FILE_PATH, JSON.stringify(existingRules, null, 2), 'utf8')
    
    return NextResponse.json({ 
      success: true, 
      message: 'Rule updated successfully' 
    })
  } catch (error) {
    console.error('Error updating carrier rule:', error)
    return NextResponse.json(
      { error: 'Failed to update carrier rule' },
      { status: 500 }
    )
  }
}

// DELETE - Delete specific rule
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const ruleId = searchParams.get('ruleId')
    
    if (!ruleId) {
      return NextResponse.json(
        { error: 'Missing ruleId parameter' },
        { status: 400 }
      )
    }

    // Read existing rules
    const existingRules = await GET().then(res => res.json()) as CarrierRule[]
    
    // Filter out the rule to delete
    const filteredRules = existingRules.filter(r => r.id !== ruleId)
    
    if (filteredRules.length === existingRules.length) {
      return NextResponse.json(
        { error: 'Rule not found' },
        { status: 404 }
      )
    }

    // Save back to file
    await fs.writeFile(RULES_FILE_PATH, JSON.stringify(filteredRules, null, 2), 'utf8')
    
    return NextResponse.json({ 
      success: true, 
      message: 'Rule deleted successfully' 
    })
  } catch (error) {
    console.error('Error deleting carrier rule:', error)
    return NextResponse.json(
      { error: 'Failed to delete carrier rule' },
      { status: 500 }
    )
  }
} 