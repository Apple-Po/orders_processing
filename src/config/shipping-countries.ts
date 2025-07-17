/**
 * Shipping Countries Configuration
 * 
 * This file defines which countries are supported for each shipping method.
 * 
 * Standard Shipping: Handled by Yun SF, CP (China Post)
 * Express Shipping: Handled by DHL
 * 
 * To update country lists:
 * 1. Add/remove country codes in the appropriate arrays
 * 2. Country codes must be 2-letter ISO codes (e.g., 'US', 'CA', 'GB')
 * 3. Save the file - changes will be reflected in validation immediately
 */

export interface ShippingCountryConfig {
  standard: string[]
  express: string[]
}

export const SHIPPING_COUNTRIES: ShippingCountryConfig = {
  // Standard Shipping Countries (Yun SF, CP)
  standard: [
    'AD', 'AE', 'AG', 'AI', 'AL', 'AM', 'AO', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BO', 'BQ', 'BR', 'BS', 'BW', 'BZ', 'CA', 'CC', 'CF', 'CG', 'CH', 'CK', 'CL', 'CM', 'CO', 'CR', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EE', 'EG', 'EH', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GQ', 'GR', 'GU', 'GW', 'GY', 'HK', 'HL', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KR', 'KW', 'KZ', 'LB', 'LC', 'LI', 'LK', 'LS', 'LT', 'LU', 'LV', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MP', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NC', 'NE', 'NF', 'NG', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM', 'PA', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PR', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC', 'SE', 'SG', 'SH', 'SI', 'SK', 'SM', 'SN', 'SR', 'ST', 'SV', 'SX', 'SZ', 'TC', 'TD', 'TG', 'TH', 'TK', 'TL', 'TN', 'TO', 'TR', 'TT', 'TZ', 'UA', 'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VG', 'VI', 'VN', 'VU', 'WF', 'WS', 'XK', 'ZA', 'ZM', 'ZW'
  ],
  
  // Express Shipping Countries (DHL)
  express: [
    'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AR', 'AS', 'AT', 'AU', 'AW', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BW', 'BY', 'BZ', 'CA', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC', 'EE', 'EG', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GR', 'GT', 'GU', 'GW', 'GY', 'HK', 'HN', 'HR', 'HT', 'HU', 'IC', 'ID', 'IE', 'IL', 'IN', 'IQ', 'IR', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NC', 'NE', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PR', 'PT', 'PW', 'PY', 'QA', 'QC', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SY', 'SZ', 'TC', 'TD', 'TG', 'TH', 'TJ', 'TL', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ', 'UA', 'UG', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU', 'WS', 'XK', 'YE', 'YT', 'ZA', 'ZM', 'ZW'
  ]
}

/**
 * Validates if a country is supported for the given shipping method
 * @param shippingMethod - 'Standard' or 'Express'
 * @param countryCode - 2-letter ISO country code
 * @returns boolean indicating if the combination is valid
 */
export function isCountryValidForShippingMethod(
  shippingMethod: 'Standard' | 'Express',
  countryCode: string
): boolean {
  const normalizedMethod = shippingMethod.toLowerCase() as keyof ShippingCountryConfig
  if (!SHIPPING_COUNTRIES[normalizedMethod]) {
    return false
  }
  return SHIPPING_COUNTRIES[normalizedMethod].includes(countryCode.toUpperCase())
}

/**
 * Gets the list of supported countries for a shipping method
 * @param shippingMethod - 'Standard' or 'Express'
 * @returns array of 2-letter ISO country codes
 */
export function getSupportedCountries(shippingMethod: 'Standard' | 'Express'): string[] {
  const normalizedMethod = shippingMethod.toLowerCase() as keyof ShippingCountryConfig
  return SHIPPING_COUNTRIES[normalizedMethod]
}

/**
 * Gets a human-readable error message for invalid shipping method + country combinations
 * @param shippingMethod - 'Standard' or 'Express'
 * @param countryCode - 2-letter ISO country code
 * @returns error message string
 */
export function getShippingValidationError(
  shippingMethod: 'Standard' | 'Express',
  countryCode: string
): string {
  const carrierInfo = shippingMethod === 'Standard' ? 'Standard shipping (Yun SF, CP)' : 'Express shipping (DHL)'
  return `${carrierInfo} is not available for country ${countryCode}. Please select a different shipping method or check the country code.`
}