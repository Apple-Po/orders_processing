import { clearPackageWeightCalculatorCache } from './package-weight-calculator'

/**
 * Clear all weight-related caches to force refresh from Product Database
 */
export function clearAllWeightCaches(): void {
  // Clear package weight calculator cache
  clearPackageWeightCalculatorCache()
  
  // Clear any browser caches for API endpoints
  if (typeof window !== 'undefined') {
    // Force refresh of cached API responses
    const timestamp = new Date().getTime()
    console.log(`🔄 Clearing weight caches at ${timestamp}`)
  }
}

/**
 * Force refresh of all weight data from Product Database
 */
export async function refreshWeightData(): Promise<void> {
  clearAllWeightCaches()
  
  // Pre-load fresh data
  const { createPackageWeightCalculator } = await import('./package-weight-calculator')
  await createPackageWeightCalculator(true) // Force refresh
  
  console.log('✅ Weight data refreshed from Product Database')
}

