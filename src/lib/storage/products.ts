import { storage, STORES } from './base-storage';
import { 
  type Product, 
  type ProductValues, 
  type PackageExtraItem,
  validateProduct,
  validateProductValues,
  validatePackageExtraItem
} from '../validations/schemas';

export class ProductsService {
  /**
   * Get a product by ID
   */
  async getProduct(productId: string): Promise<Product | null> {
    try {
      // Products are stored as an array under the 'database' key, not as individual items
      const allProducts = await this.getAllProducts();
      const product = allProducts.find(p => p.id === productId);
      
      if (product) {
        console.log(`🔍 [ProductsService] Found product ${productId}: ${product.weight}kg`);
        return product;
      } else {
        console.warn(`❌ [ProductsService] Product not found: ${productId}`);
        return null;
      }
    } catch (error) {
      console.error('Error getting product:', error);
      return null;
    }
  }

  /**
   * Get all products
   */
  async getAllProducts(): Promise<Product[]> {
    try {
      // Products are stored under the 'database' key by the data loader
      const products = await storage.get<Product[]>(STORES.PRODUCTS, 'database');
      if (!products || !Array.isArray(products)) {
        console.log('ProductsService: No products found in database, returning empty array');
        return [];
      }
      // Filter out metadata entries and ensure valid products
      return products.filter(p => typeof p === 'object' && p.id && p.product_type);
    } catch (error) {
      console.error('Error getting all products:', error);
      return [];
    }
  }

  /**
   * Get products by type
   */
  async getProductsByType(productType: string): Promise<Product[]> {
    try {
      const allProducts = await this.getAllProducts();
      return allProducts.filter(p => p.product_type === productType);
    } catch (error) {
      console.error('Error getting products by type:', error);
      return [];
    }
  }

  /**
   * Get product sizes for a specific product type
   */
  async getProductSizes(productType: string): Promise<string[]> {
    try {
      const products = await this.getProductsByType(productType);
      return products.map(p => p.size).sort();
    } catch (error) {
      console.error('Error getting product sizes:', error);
      return [];
    }
  }

  /**
   * Get product types
   */
  async getProductTypes(): Promise<string[]> {
    try {
      const allProducts = await this.getAllProducts();
      const types = Array.from(new Set(allProducts.map(p => p.product_type)));
      return types.sort();
    } catch (error) {
      console.error('Error getting product types:', error);
      return [];
    }
  }

  /**
   * Get product values for a specific product type and country
   */
  async getProductValues(productType: string, countryCode: string): Promise<ProductValues | null> {
    try {
      console.log(`ProductsService: Looking up product values for ${productType} in ${countryCode}`);
      
      // Get the raw product values array from storage  
      const productValues = await storage.get<ProductValues[]>(
        STORES.PRODUCT_VALUES, 
        'values'
      );
      
      console.log(`ProductsService: Retrieved ${productValues ? productValues.length : 0} product values from storage`);
      
      if (!productValues || productValues.length === 0) {
        console.log('ProductsService: No product values found in storage');
        return null;
      }
      
      // Find matching product value
      const matchingValue = productValues.find(pv => 
        pv.product_type === productType && pv.country_code === countryCode
      );
      
      if (matchingValue) {
        console.log(`ProductsService: Found matching value: $${matchingValue.product_value} for ${productType} in ${countryCode}`);
      } else {
        console.log(`ProductsService: No matching value found for ${productType} in ${countryCode}`);
      }
      
      return matchingValue || null;
    } catch (error) {
      console.error('Error getting product values:', error);
      return null;
    }
  }

  /**
   * Get all product values for a specific product type
   */
  async getAllProductValues(productType: string): Promise<ProductValues[]> {
    try {
      const productValues = await storage.get<ProductValues[]>(
        STORES.PRODUCT_VALUES, 
        'values'
      );
      
      if (!productValues) return [];
      
      return productValues.filter(pv => pv.product_type === productType);
    } catch (error) {
      console.error('Error getting all product values:', error);
      return [];
    }
  }

  /**
   * Get HS code for a specific product type from the product database
   */
  async getHSCodeByProductType(productType: string): Promise<string | null> {
    try {
      console.log(`ProductsService: Looking up HS code for product type: ${productType}`);
      
      // Get all products first to debug
      const allProducts = await this.getAllProducts();
      console.log(`ProductsService: Total products in database: ${allProducts.length}`);
      
      // Get products by type (we just need one to get the HS code since all products of the same type have the same HS code)
      const products = await this.getProductsByType(productType);
      console.log(`ProductsService: Found ${products.length} products for type: ${productType}`);
      
      if (products.length > 0) {
        const hsCode = products[0].hs_code;
        if (hsCode) {
          console.log(`ProductsService: Found HS code ${hsCode} for product type: ${productType}`);
          return hsCode;
        } else {
          console.log(`ProductsService: Product found but no HS code field for: ${productType}`);
        }
      }
      
      console.log(`ProductsService: No HS code found for product type: ${productType}`);
      return null;
    } catch (error) {
      console.error('Error getting HS code by product type:', error);
      return null;
    }
  }

  /**
   * Get shipment required value for a specific product type and country
   */
  async getShipmentRequiredValue(productType: string, countryCode: string): Promise<number> {
    try {
      console.log(`ProductsService: Looking up shipment required value for ${productType} in ${countryCode}`);
      
      // Map European countries to 'europe' for database lookup (same logic as DianxiaomiExporter)
      const upperCountryCode = countryCode.toUpperCase();
      // Import EUROPEAN_COUNTRIES from dianxiaomi-exporter for consistency
      const { EUROPEAN_COUNTRIES } = await import('../export/dianxiaomi-exporter');
      const isEuropeanCountry = EUROPEAN_COUNTRIES.includes(upperCountryCode);
      const lookupCountryCode = isEuropeanCountry ? 'europe' : upperCountryCode;
      
      if (isEuropeanCountry) {
        console.log(`ProductsService: Mapping ${upperCountryCode} to europe for shipment value lookup`);
      }
      
      const productValues = await this.getProductValues(productType, lookupCountryCode);
      if (productValues && productValues.shipment_required_value > 0) {
        console.log(`ProductsService: Found shipment required value: ${productValues.shipment_required_value} for ${productType} in ${lookupCountryCode}`);
        return productValues.shipment_required_value;
      }
      
      // Try 'others' as fallback if specific country not found
      if (lookupCountryCode !== 'others') {
        console.log(`ProductsService: Trying fallback 'others' for ${productType}`);
        const fallbackValues = await this.getProductValues(productType, 'others');
        if (fallbackValues && fallbackValues.shipment_required_value > 0) {
          console.log(`ProductsService: Found fallback shipment required value: ${fallbackValues.shipment_required_value}`);
          return fallbackValues.shipment_required_value;
        }
      }
      
      console.log(`ProductsService: No shipment required value found for ${productType} in ${lookupCountryCode}`);
      return 0;
    } catch (error) {
      console.error('Error getting shipment required value:', error);
      return 0;
    }
  }

  /**
   * Get package extras for a specific product type
   */
  async getPackageExtras(productType: string): Promise<PackageExtraItem[]> {
    try {
      const extrasMap = await storage.get<Record<string, PackageExtraItem[]>>(
        STORES.PRODUCTS, 
        'package-extras'
      );
      
      if (!extrasMap) return [];
      
      return extrasMap[productType] || [];
    } catch (error) {
      console.error('Error getting package extras:', error);
      return [];
    }
  }

  /**
   * Get all package extras
   */
  async getAllPackageExtras(): Promise<PackageExtraItem[]> {
    try {
      const extrasMap = await storage.get<Record<string, PackageExtraItem[]>>(
        STORES.PRODUCTS, 
        'package-extras'
      );
      
      if (!extrasMap) return [];
      
      const results: PackageExtraItem[] = [];
      Object.values(extrasMap).forEach(extras => {
        results.push(...extras);
      });
      
      return results;
    } catch (error) {
      console.error('Error getting all package extras:', error);
      return [];
    }
  }

  /**
   * Calculate package weight for a product
   */
  async calculatePackageWeight(
    productType: string, 
    size: string, 
    quantity: number = 1
  ): Promise<number> {
    try {
      const productId = `${productType}${size}`;
      const product = await this.getProduct(productId);
      
      if (!product) {
        throw new Error(`Product not found: ${productId}`);
      }

      let totalWeight = product.weight * quantity;
      
      // Add packaging weight
      const packageExtras = await this.getPackageExtras(productType);
      
      // Add air bubble bag weight if specified
      if (product.air_bubble_bag_size && product.air_bubble_bag_size !== null) {
        const airBubbleBag = packageExtras.find(
          extra => extra.product_type === 'Airbubblebags' && extra.size === product.air_bubble_bag_size
        );
        if (airBubbleBag) {
          totalWeight += airBubbleBag.weight;
        }
      }
      
      // Add string bag weight if specified
      if (product.string_bag_size) {
        const stringBag = packageExtras.find(
          extra => extra.product_type === 'stringbags' && extra.size === product.string_bag_size
        );
        if (stringBag) {
          totalWeight += stringBag.weight;
        }
      }
      
      // Add package insert weight if needed
      const packageInsert = packageExtras.find(
        extra => extra.product_type === 'package insert'
      );
      if (packageInsert) {
        totalWeight += packageInsert.weight;
      }
      
      return Math.round(totalWeight * 1000) / 1000; // Round to 3 decimal places
    } catch (error) {
      console.error('Error calculating package weight:', error);
      return 0;
    }
  }

  /**
   * Get product packaging information
   */
  async getProductPackaging(productType: string, size: string): Promise<{
    product: Product;
    airBubbleBag?: PackageExtraItem;
    stringBag?: PackageExtraItem;
    packageInsert?: PackageExtraItem;
  } | null> {
    try {
      const productId = `${productType}${size}`;
      const product = await this.getProduct(productId);
      
      if (!product) return null;
      
      const packageExtras = await this.getPackageExtras(productType);
      const result: any = { product };
      
      // Find air bubble bag
      if (product.air_bubble_bag_size && product.air_bubble_bag_size !== null) {
        result.airBubbleBag = packageExtras.find(
          extra => extra.product_type === 'Airbubblebags' && extra.size === product.air_bubble_bag_size
        );
      }
      
      // Find string bag
      if (product.string_bag_size) {
        result.stringBag = packageExtras.find(
          extra => extra.product_type === 'stringbags' && extra.size === product.string_bag_size
        );
      }
      
      // Find package insert
      result.packageInsert = packageExtras.find(
        extra => extra.product_type === 'package insert'
      );
      
      return result;
    } catch (error) {
      console.error('Error getting product packaging:', error);
      return null;
    }
  }

  /**
   * Search products by name or type
   */
  async searchProducts(query: string): Promise<Product[]> {
    try {
      const allProducts = await this.getAllProducts();
      const lowerQuery = query.toLowerCase();
      
      return allProducts.filter(product => 
        product.product_type.toLowerCase().includes(lowerQuery) ||
        product.chinese_name.toLowerCase().includes(lowerQuery) ||
        product.id.toLowerCase().includes(lowerQuery)
      );
    } catch (error) {
      console.error('Error searching products:', error);
      return [];
    }
  }

  /**
   * Add or update a product
   */
  async saveProduct(product: Product): Promise<boolean> {
    try {
      const validation = validateProduct(product);
      if (!validation.success) {
        console.error('Product validation failed:', validation.error);
        return false;
      }
      
      await storage.set(STORES.PRODUCTS, product.id, product);
      return true;
    } catch (error) {
      console.error('Error saving product:', error);
      return false;
    }
  }

  /**
   * Delete a product
   */
  async deleteProduct(productId: string): Promise<boolean> {
    try {
      await storage.delete(STORES.PRODUCTS, productId);
      return true;
    } catch (error) {
      console.error('Error deleting product:', error);
      return false;
    }
  }

  /**
   * Get product statistics
   */
  async getProductStatistics(): Promise<{
    totalProducts: number;
    totalProductTypes: number;
    totalProductValues: number;
    totalPackageExtras: number;
  }> {
    try {
      const products = await this.getAllProducts();
      const productTypes = await this.getProductTypes();
      const allProductValues = await this.getAllProductValues('');
      const allPackageExtras = await this.getAllPackageExtras();
      
      return {
        totalProducts: products.length,
        totalProductTypes: productTypes.length,
        totalProductValues: allProductValues.length,
        totalPackageExtras: allPackageExtras.length
      };
    } catch (error) {
      console.error('Error getting product statistics:', error);
      return {
        totalProducts: 0,
        totalProductTypes: 0,
        totalProductValues: 0,
        totalPackageExtras: 0
      };
    }
  }

  /**
   * Update product values
   */
  async updateProductValues(productValues: ProductValues[]): Promise<boolean> {
    try {
      // Validate all product values
      for (const pv of productValues) {
        const validation = validateProductValues(pv);
        if (!validation.success) {
          console.error('Product values validation failed:', validation.error);
          return false;
        }
      }
      
      // Store the raw array directly (matching data-loader format)
      await storage.set(STORES.PRODUCT_VALUES, 'values', productValues);
      return true;
    } catch (error) {
      console.error('Error updating product values:', error);
      return false;
    }
  }

  /**
   * Update package extras
   */
  async updatePackageExtras(packageExtras: PackageExtraItem[]): Promise<boolean> {
    try {
      // Validate all package extras
      for (const extra of packageExtras) {
        const validation = validatePackageExtraItem(extra);
        if (!validation.success) {
          console.error('Package extra validation failed:', validation.error);
          return false;
        }
      }
      
      // Group by product_type for efficient lookup
      const extrasMap: Record<string, PackageExtraItem[]> = {};
      packageExtras.forEach(extra => {
        if (!extrasMap[extra.product_type]) {
          extrasMap[extra.product_type] = [];
        }
        extrasMap[extra.product_type].push(extra);
      });
      
      await storage.set(STORES.PRODUCTS, 'package-extras', extrasMap);
      return true;
    } catch (error) {
      console.error('Error updating package extras:', error);
      return false;
    }
  }
}

// Export singleton instance
export const productsService = new ProductsService(); 