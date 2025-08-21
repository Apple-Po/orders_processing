/**
 * Utility functions for validating seller codes and checking for duplicates
 */

import { mappingsService } from '../storage/mappings'

export interface SellerCodeValidation {
  isValid: boolean
  isDuplicate: boolean
  existingCodes: string[]
  conflicts: Array<{code: string, seller: string}>
  suggestions?: string[]
}

/**
 * Validate a proposed seller code against existing codes
 */
export async function validateSellerCode(
  proposedCode: string, 
  sellerName: string
): Promise<SellerCodeValidation> {
  try {
    // Get all existing seller aliases
    const aliases = await mappingsService.getSellerAliases()
    const existingCodes = Object.values(aliases)
      .map(alias => alias.seller_alias)
      .filter(code => code && code.trim() !== '')
    
    const existingCodeSet = new Set(existingCodes.map(code => code.toUpperCase()))
    const proposedUpper = proposedCode.toUpperCase()
    
    // Check for conflicts
    const conflicts = Object.entries(aliases)
      .filter(([_, alias]) => alias.seller_alias.toUpperCase() === proposedUpper)
      .map(([seller, alias]) => ({ code: alias.seller_alias, seller }))
    
    const isDuplicate = existingCodeSet.has(proposedUpper)
    const isValid = proposedCode.length === 2 && /^[A-Z0-9]{2}$/.test(proposedUpper)
    
    const result: SellerCodeValidation = {
      isValid,
      isDuplicate,
      existingCodes,
      conflicts
    }
    
    // Generate suggestions if code is invalid or duplicate
    if (!isValid || isDuplicate) {
      result.suggestions = generateCodeSuggestions(sellerName, existingCodeSet)
    }
    
    return result
  } catch (error) {
    console.error('Error validating seller code:', error)
    return {
      isValid: false,
      isDuplicate: false,
      existingCodes: [],
      conflicts: []
    }
  }
}

/**
 * Generate alternative code suggestions for a seller
 */
function generateCodeSuggestions(sellerName: string, existingCodes: Set<string>): string[] {
  const suggestions: string[] = []
  const sellerUpper = sellerName.toUpperCase()
  
  if (sellerUpper.length < 2) return suggestions
  
  // Strategy 1: First + Last letter
  const firstLast = sellerUpper[0] + sellerUpper[sellerUpper.length - 1]
  if (!existingCodes.has(firstLast)) suggestions.push(firstLast)
  
  // Strategy 2: First + Second letter
  const firstSecond = sellerUpper.substring(0, 2)
  if (!existingCodes.has(firstSecond)) suggestions.push(firstSecond)
  
  // Strategy 3: Second + Last letter
  if (sellerUpper.length > 2) {
    const secondLast = sellerUpper[1] + sellerUpper[sellerUpper.length - 1]
    if (!existingCodes.has(secondLast)) suggestions.push(secondLast)
  }
  
  // Strategy 4: First letter + numbers
  const firstLetter = sellerUpper[0]
  for (let i = 1; i <= 9; i++) {
    const numbered = firstLetter + i.toString()
    if (!existingCodes.has(numbered)) {
      suggestions.push(numbered)
      if (suggestions.length >= 5) break
    }
  }
  
  return suggestions.slice(0, 5) // Return max 5 suggestions
}

/**
 * Get a comprehensive report of all seller codes
 */
export async function getSellerCodeReport(): Promise<{
  totalCodes: number
  usedCodes: string[]
  availableCount: number
  duplicates: Array<{code: string, sellers: string[]}>
}> {
  try {
    const aliases = await mappingsService.getSellerAliases()
    const codeMap = new Map<string, string[]>()
    
    // Group sellers by their codes
    Object.entries(aliases).forEach(([seller, alias]) => {
      const code = alias.seller_alias.toUpperCase()
      if (code && code.trim() !== '') {
        if (!codeMap.has(code)) {
          codeMap.set(code, [])
        }
        codeMap.get(code)!.push(seller)
      }
    })
    
    const usedCodes = Array.from(codeMap.keys()).sort()
    const duplicates = Array.from(codeMap.entries())
      .filter(([_, sellers]) => sellers.length > 1)
      .map(([code, sellers]) => ({ code, sellers }))
    
    // Calculate total possible 2-letter codes (26*26 + 26*10 for alphanumeric)
    const totalPossible = 26 * 26 + 26 * 10 // AA-ZZ + A0-Z9
    const availableCount = totalPossible - usedCodes.length
    
    return {
      totalCodes: usedCodes.length,
      usedCodes,
      availableCount,
      duplicates
    }
  } catch (error) {
    console.error('Error generating seller code report:', error)
    return {
      totalCodes: 0,
      usedCodes: [],
      availableCount: 0,
      duplicates: []
    }
  }
}
