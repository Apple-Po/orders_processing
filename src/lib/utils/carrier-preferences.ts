import { UserSettings } from '@/lib/validations/schemas'

/**
 * Mapping of carrier display names to preference keys
 */
const CARRIER_NAME_MAPPING = {
  'China Post': 'china-post',
  'DHL': 'dhl',
  'SF Express': 'sf-express',
  'YUN': 'yun',
  '4PX': '4px'
} as const

type CarrierKey = keyof typeof CARRIER_NAME_MAPPING

/**
 * Check if a carrier is enabled in user preferences
 */
export function isCarrierEnabled(carrierName: string, carrierPreferences?: UserSettings['carrier_preferences']): boolean {
  // If no preferences provided, assume all carriers are enabled (default behavior)
  if (!carrierPreferences?.enabled_carriers) {
    return true
  }

  // Map carrier name to preference key
  const preferenceKey = CARRIER_NAME_MAPPING[carrierName as CarrierKey]
  
  // If carrier not found in mapping, assume enabled
  if (!preferenceKey) {
    console.warn(`Unknown carrier name: ${carrierName}`)
    return true
  }

  // Return the preference value (default to true if undefined)
  return carrierPreferences.enabled_carriers[preferenceKey] ?? true
}

/**
 * Filter carrier names based on user preferences
 */
export function filterEnabledCarriers(
  carrierNames: string[], 
  carrierPreferences?: UserSettings['carrier_preferences']
): string[] {
  return carrierNames.filter(carrierName => isCarrierEnabled(carrierName, carrierPreferences))
}

/**
 * Get enabled carrier names from preferences
 */
export function getEnabledCarriers(carrierPreferences?: UserSettings['carrier_preferences']): string[] {
  if (!carrierPreferences?.enabled_carriers) {
    return Object.keys(CARRIER_NAME_MAPPING)
  }

  const enabledKeys = Object.entries(carrierPreferences.enabled_carriers)
    .filter(([key, enabled]) => enabled)
    .map(([key]) => key)

  // Map preference keys back to carrier names
  return Object.entries(CARRIER_NAME_MAPPING)
    .filter(([carrierName, key]) => enabledKeys.includes(key))
    .map(([carrierName]) => carrierName)
}

/**
 * Get disabled carrier names from preferences
 */
export function getDisabledCarriers(carrierPreferences?: UserSettings['carrier_preferences']): string[] {
  if (!carrierPreferences?.enabled_carriers) {
    return []
  }

  const disabledKeys = Object.entries(carrierPreferences.enabled_carriers)
    .filter(([key, enabled]) => !enabled)
    .map(([key]) => key)

  // Map preference keys back to carrier names
  return Object.entries(CARRIER_NAME_MAPPING)
    .filter(([carrierName, key]) => disabledKeys.includes(key))
    .map(([carrierName]) => carrierName)
}

export { CARRIER_NAME_MAPPING }
