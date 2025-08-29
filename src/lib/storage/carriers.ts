import { storage, STORES } from './base-storage';
import { 
  type CarrierPrice,
  validateCarrierPrice
} from '../validations/schemas';

export type CarrierName = 'china-post' | 'dhl' | 'sf-express' | 'yun' | '4px';

export interface ShippingCalculationResult {
  carrier: CarrierName;
  cost: number;
  dealingFee?: number;
  extraFee?: number;
  totalCost: number;
  method: string;
  available: boolean;
  reason?: string;
}

export class CarriersService {
  private readonly carrierNames: CarrierName[] = ['china-post', 'dhl', 'sf-express', 'yun', '4px'];

  /**
   * Get all carriers
   */
  getCarrierNames(): CarrierName[] {
    return [...this.carrierNames];
  }

  /**
   * Get carrier prices for a specific carrier and country
   */
  async getCarrierPrices(carrier: CarrierName, country: string): Promise<CarrierPrice[]> {
    try {
      const carrierData = await storage.get<Record<string, CarrierPrice[]>>(
        STORES.CARRIERS,
        carrier
      );
      
      if (!carrierData) return [];
      
      return carrierData[country] || [];
    } catch (error) {
      console.error('Error getting carrier prices:', error);
      return [];
    }
  }

  /**
   * Get all prices for a specific carrier
   */
  async getAllCarrierPrices(carrier: CarrierName): Promise<CarrierPrice[]> {
    try {
      const carrierData = await storage.get<Record<string, CarrierPrice[]>>(
        STORES.CARRIERS,
        carrier
      );
      
      if (!carrierData) return [];
      
      const allPrices: CarrierPrice[] = [];
      Object.values(carrierData).forEach(prices => {
        allPrices.push(...prices);
      });
      
      return allPrices;
    } catch (error) {
      console.error('Error getting all carrier prices:', error);
      return [];
    }
  }

  /**
   * Calculate shipping cost for a specific carrier
   */
  async calculateShippingCost(
    carrier: CarrierName,
    country: string,
    weight: number,
    surchargePercentage: number = 0
  ): Promise<ShippingCalculationResult> {
    const result: ShippingCalculationResult = {
      carrier,
      cost: 0,
      totalCost: 0,
      method: '',
      available: false,
      reason: 'No pricing data available'
    };

    try {
      const prices = await this.getCarrierPrices(carrier, country);
      
      if (prices.length === 0) {
        result.reason = `No pricing data for ${carrier} to ${country}`;
        return result;
      }

      // Find the appropriate price tier based on weight
      const applicablePrice = prices.find(price => 
        weight >= price.min_weight && weight <= price.max_weight
      );

      if (!applicablePrice) {
        result.reason = `No price tier found for weight ${weight}kg`;
        return result;
      }

      // Calculate base cost
      result.cost = applicablePrice.shipping_cost;
      result.dealingFee = applicablePrice.dealing_fee || undefined;
      result.extraFee = applicablePrice.extra_fee || undefined;
      result.method = applicablePrice.shipping_method;
      result.available = true;
      result.reason = undefined;

      // Calculate total cost
      let totalCost = result.cost + (result.dealingFee || 0) + (result.extraFee || 0);
      
      // Apply surcharge if specified (for DHL)
      if (surchargePercentage > 0) {
        totalCost = totalCost * (1 + surchargePercentage / 100);
      }

      result.totalCost = Math.round(totalCost * 100) / 100; // Round to 2 decimal places

    } catch (error) {
      console.error('Error calculating shipping cost:', error);
      result.reason = `Calculation error: ${error instanceof Error ? error.message : String(error)}`;
    }

    return result;
  }

  /**
   * Find best carrier for a given destination and weight
   */
  async findBestCarrier(
    country: string,
    weight: number,
    surchargePercentage: number = 0
  ): Promise<ShippingCalculationResult[]> {
    const results: ShippingCalculationResult[] = [];

    // Calculate cost for each carrier
    for (const carrier of this.carrierNames) {
      const result = await this.calculateShippingCost(
        carrier,
        country,
        weight,
        carrier === 'dhl' ? surchargePercentage : 0
      );
      results.push(result);
    }

    // Filter available carriers and sort by total cost
    const availableCarriers = results.filter(r => r.available);
    availableCarriers.sort((a, b) => a.totalCost - b.totalCost);

    return availableCarriers;
  }

  /**
   * Get countries supported by a carrier
   */
  async getSupportedCountries(carrier: CarrierName): Promise<string[]> {
    try {
      const carrierData = await storage.get<Record<string, CarrierPrice[]>>(
        STORES.CARRIERS,
        carrier
      );
      
      if (!carrierData) return [];
      
      return Object.keys(carrierData).sort();
    } catch (error) {
      console.error('Error getting supported countries:', error);
      return [];
    }
  }

  /**
   * Get all countries supported by any carrier
   */
  async getAllSupportedCountries(): Promise<string[]> {
    try {
      const allCountries = new Set<string>();
      
      for (const carrier of this.carrierNames) {
        const countries = await this.getSupportedCountries(carrier);
        countries.forEach(country => allCountries.add(country));
      }
      
      return Array.from(allCountries).sort();
    } catch (error) {
      console.error('Error getting all supported countries:', error);
      return [];
    }
  }

  /**
   * Get shipping methods for a carrier
   */
  async getShippingMethods(carrier: CarrierName): Promise<string[]> {
    try {
      const allPrices = await this.getAllCarrierPrices(carrier);
      const methods = new Set<string>();
      
      allPrices.forEach(price => {
        methods.add(price.shipping_method);
      });
      
      return Array.from(methods).sort();
    } catch (error) {
      console.error('Error getting shipping methods:', error);
      return [];
    }
  }

  /**
   * Check if PO Box delivery is supported
   */
  async isPOBoxSupported(carrier: CarrierName, country: string): Promise<boolean> {
    try {
      const prices = await this.getCarrierPrices(carrier, country);
      return prices.some(price => 
        price.po_box === 'TRUE' || price.po_box === 'true'
      );
    } catch (error) {
      console.error('Error checking PO Box support:', error);
      return false;
    }
  }

  /**
   * Get weight ranges for a carrier and country
   */
  async getWeightRanges(carrier: CarrierName, country: string): Promise<{
    min: number;
    max: number;
    method: string;
  }[]> {
    try {
      const prices = await this.getCarrierPrices(carrier, country);
      
      return prices.map(price => ({
        min: price.min_weight,
        max: price.max_weight,
        method: price.shipping_method
      })).sort((a, b) => a.min - b.min);
    } catch (error) {
      console.error('Error getting weight ranges:', error);
      return [];
    }
  }

  /**
   * Update carrier prices
   */
  async updateCarrierPrices(carrier: CarrierName, prices: CarrierPrice[]): Promise<boolean> {
    try {
      // Validate all prices
      for (const price of prices) {
        const validation = validateCarrierPrice(price);
        if (!validation.success) {
          console.error('Carrier price validation failed:', validation.error);
          return false;
        }
      }

      // Group by country for efficient lookup
      const pricesMap: Record<string, CarrierPrice[]> = {};
      prices.forEach(price => {
        if (!pricesMap[price.country]) {
          pricesMap[price.country] = [];
        }
        pricesMap[price.country].push(price);
      });

      await storage.set(STORES.CARRIERS, carrier, pricesMap);
      return true;
    } catch (error) {
      console.error('Error updating carrier prices:', error);
      return false;
    }
  }

  /**
   * Get carrier statistics
   */
  async getCarrierStatistics(): Promise<Record<CarrierName, {
    totalPrices: number;
    countries: number;
    methods: number;
    weightRanges: { min: number; max: number; }[];
  }>> {
    const stats: any = {};

    for (const carrier of this.carrierNames) {
      try {
        const allPrices = await this.getAllCarrierPrices(carrier);
        const countries = await this.getSupportedCountries(carrier);
        const methods = await this.getShippingMethods(carrier);
        
        // Calculate weight ranges
        const weightRanges = allPrices.map(p => ({
          min: p.min_weight,
          max: p.max_weight
        }));
        
        const minWeight = Math.min(...weightRanges.map(r => r.min));
        const maxWeight = Math.max(...weightRanges.map(r => r.max));

        stats[carrier] = {
          totalPrices: allPrices.length,
          countries: countries.length,
          methods: methods.length,
          weightRanges: [{ min: minWeight, max: maxWeight }]
        };
      } catch (error) {
        console.error(`Error getting stats for ${carrier}:`, error);
        stats[carrier] = {
          totalPrices: 0,
          countries: 0,
          methods: 0,
          weightRanges: []
        };
      }
    }

    return stats;
  }

  /**
   * Search carrier prices
   */
  async searchCarrierPrices(
    query: string,
    carrier?: CarrierName
  ): Promise<(CarrierPrice & { carrier: CarrierName })[]> {
    try {
      const results: (CarrierPrice & { carrier: CarrierName })[] = [];
      const carriersToSearch = carrier ? [carrier] : this.carrierNames;
      const lowerQuery = query.toLowerCase();

      for (const carrierName of carriersToSearch) {
        const allPrices = await this.getAllCarrierPrices(carrierName);
        
        const matchingPrices = allPrices.filter(price => 
          price.country.toLowerCase().includes(lowerQuery) ||
          price.shipping_method.toLowerCase().includes(lowerQuery) ||
          (price.states_province && price.states_province.toLowerCase().includes(lowerQuery))
        );

        matchingPrices.forEach(price => {
          results.push({ ...price, carrier: carrierName });
        });
      }

      return results;
    } catch (error) {
      console.error('Error searching carrier prices:', error);
      return [];
    }
  }
}

// Export singleton instance
export const carriersService = new CarriersService(); 