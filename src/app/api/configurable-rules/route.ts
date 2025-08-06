import { NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'

interface ConfigurableRule {
  id: string
  name: string
  description: string
  active: boolean
  type: string
  category: 'configurable'
  icon?: string
  value: number
  unit: string
  min: number
  max: number
  step: number
  conditions: any
  action: any
  updatedAt: string
  formats?: {
    [carrierName: string]: {
      format_pattern: string
      separator: string
      total_digits: number
    }
  }
}

const RULES_FILE = path.join(process.cwd(), 'storage', 'data', 'rules', 'configurable-rules.json')

// GET /api/configurable-rules - Read all configurable rules
export async function GET() {
  try {
    const fileContent = await fs.readFile(RULES_FILE, 'utf8')
    const rules: ConfigurableRule[] = JSON.parse(fileContent)
    
    return NextResponse.json(rules)
  } catch (error) {
    // If file doesn't exist, return empty array
    if ((error as any).code === 'ENOENT') {
      return NextResponse.json([])
    }
    
    console.error('Error reading configurable rules:', error)
    return NextResponse.json({ error: 'Failed to read rules' }, { status: 500 })
  }
}

// POST /api/configurable-rules - Save all configurable rules
export async function POST(request: Request) {
  try {
    const rules: ConfigurableRule[] = await request.json()
    
    // Validate rules
    for (const rule of rules) {
      if (!rule.id || !rule.name || typeof rule.value !== 'number') {
        return NextResponse.json({ error: 'Invalid rule format' }, { status: 400 })
      }
      
      // Validate value within bounds
      if (rule.value < rule.min || rule.value > rule.max) {
        return NextResponse.json({ 
          error: `Rule ${rule.name}: value must be between ${rule.min} and ${rule.max}` 
        }, { status: 400 })
      }
    }
    
    // Update timestamps
    const updatedRules = rules.map(rule => ({
      ...rule,
      updatedAt: new Date().toISOString()
    }))
    
    // Ensure directory exists
    const dir = path.dirname(RULES_FILE)
    await fs.mkdir(dir, { recursive: true })
    
    // Write to file
    await fs.writeFile(RULES_FILE, JSON.stringify(updatedRules, null, 2))
    
    return NextResponse.json({ success: true, rules: updatedRules })
  } catch (error) {
    console.error('Error saving configurable rules:', error)
    return NextResponse.json({ error: 'Failed to save rules' }, { status: 500 })
  }
}

// PUT /api/configurable-rules - Update a specific rule by ID
export async function PUT(request: Request) {
  try {
    const updatedRule: ConfigurableRule = await request.json()
    
    if (!updatedRule.id) {
      return NextResponse.json({ error: 'Rule ID is required' }, { status: 400 })
    }
    
    // Validate value within bounds (skip for HS code formats which use formats field)
    if (updatedRule.type !== 'hs_code_formats') {
      if (updatedRule.value < updatedRule.min || updatedRule.value > updatedRule.max) {
        return NextResponse.json({ 
          error: `Value must be between ${updatedRule.min} and ${updatedRule.max}` 
        }, { status: 400 })
      }
    }
    
    // Read current rules
    const fileContent = await fs.readFile(RULES_FILE, 'utf8')
    const rules: ConfigurableRule[] = JSON.parse(fileContent)
    
    // Find and update the rule
    const ruleIndex = rules.findIndex(rule => rule.id === updatedRule.id)
    if (ruleIndex === -1) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 })
    }
    
    // Update rule with timestamp
    rules[ruleIndex] = {
      ...updatedRule,
      updatedAt: new Date().toISOString()
    }
    
    // Write to file
    await fs.writeFile(RULES_FILE, JSON.stringify(rules, null, 2))
    
    return NextResponse.json({ success: true, rule: rules[ruleIndex] })
  } catch (error) {
    console.error('Error updating configurable rule:', error)
    return NextResponse.json({ error: 'Failed to update rule' }, { status: 500 })
  }
} 