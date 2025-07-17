import { describe, it, expect } from '@jest/globals'
import { isCountryValidForShippingMethod, getShippingValidationError, SHIPPING_COUNTRIES } from '@/config/shipping-countries'

describe('Shipping Country Validation', () => {
  describe('isCountryValidForShippingMethod', () => {
    it('should validate standard shipping countries correctly', () => {
      // Test valid standard shipping countries
      expect(isCountryValidForShippingMethod('Standard', 'US')).toBe(true)
      expect(isCountryValidForShippingMethod('Standard', 'CA')).toBe(true)
      expect(isCountryValidForShippingMethod('Standard', 'GB')).toBe(true)
      
      // Test countries that are express-only (not in standard list)
      expect(isCountryValidForShippingMethod('Standard', 'AF')).toBe(false) // Afghanistan - Express only
      expect(isCountryValidForShippingMethod('Standard', 'CN')).toBe(false) // China - Express only
    })

    it('should validate express shipping countries correctly', () => {
      // Test valid express shipping countries
      expect(isCountryValidForShippingMethod('Express', 'US')).toBe(true)
      expect(isCountryValidForShippingMethod('Express', 'AF')).toBe(true) // Afghanistan - Express only
      expect(isCountryValidForShippingMethod('Express', 'CN')).toBe(true) // China - Express only
      
      // Test invalid country codes
      expect(isCountryValidForShippingMethod('Express', 'XX')).toBe(false)
      expect(isCountryValidForShippingMethod('Express', 'ZZ')).toBe(false)
    })

    it('should handle case insensitivity', () => {
      expect(isCountryValidForShippingMethod('standard', 'us')).toBe(true)
      expect(isCountryValidForShippingMethod('express', 'us')).toBe(true)
    })

    it('should return false for invalid shipping methods', () => {
      // @ts-expect-error - Testing invalid input
      expect(isCountryValidForShippingMethod('Invalid', 'US')).toBe(false)
    })
  })

  describe('getShippingValidationError', () => {
    it('should return appropriate error messages for standard shipping', () => {
      const error = getShippingValidationError('Standard', 'CN')
      expect(error).toContain('Standard shipping (Yun SF, CP)')
      expect(error).toContain('CN')
      expect(error).toContain('not available')
    })

    it('should return appropriate error messages for express shipping', () => {
      const error = getShippingValidationError('Express', 'XX')
      expect(error).toContain('Express shipping (DHL)')
      expect(error).toContain('XX')
      expect(error).toContain('not available')
    })
  })

  describe('Country List Coverage', () => {
    it('should have comprehensive country lists', () => {
      // Standard shipping should have at least 180+ countries
      expect(SHIPPING_COUNTRIES.standard.length).toBeGreaterThan(180)
      
      // Express shipping should have at least 200+ countries
      expect(SHIPPING_COUNTRIES.express.length).toBeGreaterThan(200)
    })

    it('should include major countries in both lists', () => {
      const majorCountries = ['US', 'CA', 'GB', 'DE', 'FR', 'AU', 'JP']
      
      majorCountries.forEach(country => {
        expect(SHIPPING_COUNTRIES.standard).toContain(country)
        expect(SHIPPING_COUNTRIES.express).toContain(country)
      })
    })

    it('should have express-only countries', () => {
      // These countries should only be in express, not standard
      const expressOnlyCountries = ['AF', 'CN', 'CU', 'IR', 'KP', 'LY', 'SY']
      
      expressOnlyCountries.forEach(country => {
        expect(SHIPPING_COUNTRIES.express).toContain(country)
        expect(SHIPPING_COUNTRIES.standard).not.toContain(country)
      })
    })

    it('should have all country codes in uppercase', () => {
      SHIPPING_COUNTRIES.standard.forEach(country => {
        expect(country).toEqual(country.toUpperCase())
        expect(country).toMatch(/^[A-Z]{2}$/)
      })
      
      SHIPPING_COUNTRIES.express.forEach(country => {
        expect(country).toEqual(country.toUpperCase())
        expect(country).toMatch(/^[A-Z]{2}$/)
      })
    })
  })

  describe('Integration with Validation Schema', () => {
    it('should validate shipping method + country combinations', () => {
      // Valid combinations
      expect(isCountryValidForShippingMethod('Standard', 'US')).toBe(true)
      expect(isCountryValidForShippingMethod('Express', 'US')).toBe(true)
      expect(isCountryValidForShippingMethod('Express', 'AF')).toBe(true)
      
      // Invalid combinations
      expect(isCountryValidForShippingMethod('Standard', 'AF')).toBe(false)
      expect(isCountryValidForShippingMethod('Standard', 'CN')).toBe(false)
    })
  })
})