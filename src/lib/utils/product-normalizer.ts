import { productMappingsService } from '../storage/product-mappings';

/**
 * Utility functions for normalizing product names and types
 */
export class ProductNormalizer {
  private static instance: ProductNormalizer;
  private initialized = false;

  private constructor() {}

  static getInstance(): ProductNormalizer {
    if (!ProductNormalizer.instance) {
      ProductNormalizer.instance = new ProductNormalizer();
    }
    return ProductNormalizer.instance;
  }

  /**
   * Initialize the normalizer by loading mappings
   */
  async initialize(): Promise<void> {
    if (!this.initialized) {
      await productMappingsService.loadMappings();
      this.initialized = true;
    }
  }

  /**
   * Normalize a product type from CSV/input to canonical database form
   */
  normalizeProductType(productType: string): string {
    if (!productType) return productType;

    // First try direct mapping
    const normalized = productMappingsService.normalizeProductType(productType);
    
    // If no mapping found, try some common transformations
    if (normalized === productType) {
      return this.applyCommonTransformations(productType);
    }
    
    return normalized;
  }

  /**
   * Apply common transformations for product types not in mappings
   */
  private applyCommonTransformations(productType: string): string {
    let transformed = productType;

    // Remove common prefixes/suffixes
    transformed = transformed.replace(/^(Women's|Men's|Kid's|Children's)\s+/i, '');
    transformed = transformed.replace(/\s+(Shoes|Boots|Sneakers|Caps|Hats)$/i, '');
    
    // Handle size variations
    transformed = transformed.replace(/\s+Sizes?$/i, '');
    
    // Handle sole colors
    transformed = transformed.replace(/\s+(Black|White)\s+Sole$/i, '');
    
    // Remove extra spaces and normalize case
    transformed = transformed.trim();
    
    // Convert to title case for consistency
    transformed = transformed.split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');

    return transformed;
  }

  /**
   * Normalize package extra names
   */
  normalizePackageExtra(extraName: string): string {
    if (!extraName) return extraName;
    
    return productMappingsService.normalizePackageExtra(extraName);
  }

  /**
   * Check if a product type is valid
   */
  isValidProductType(productType: string): boolean {
    return productMappingsService.isValidProductType(productType);
  }

  /**
   * Get suggestions for similar product types
   */
  getSimilarProductTypes(productType: string): string[] {
    return productMappingsService.searchProductTypes(productType);
  }

  /**
   * Normalize an entire order row's product type
   */
  normalizeOrderProductType(order: any): any {
    if (!order || !order['Product Type']) return order;

    const normalizedOrder = { ...order };
    normalizedOrder['Product Type'] = this.normalizeProductType(order['Product Type']);
    
    return normalizedOrder;
  }

  /**
   * Batch normalize multiple orders
   */
  normalizeOrders(orders: any[]): any[] {
    return orders.map(order => this.normalizeOrderProductType(order));
  }

  /**
   * Generate a product ID using normalized product type and size
   */
  generateProductId(productType: string, size: string | number): string {
    const normalizedType = this.normalizeProductType(productType);
    return `${normalizedType}${size}`;
  }

  /**
   * Validate and suggest corrections for unknown product types
   */
  validateProductType(productType: string): {
    isValid: boolean;
    normalized: string;
    suggestions: string[];
  } {
    const normalized = this.normalizeProductType(productType);
    const isValid = this.isValidProductType(normalized);
    const suggestions = isValid ? [] : this.getSimilarProductTypes(productType);

    return {
      isValid,
      normalized,
      suggestions
    };
  }
}

// Export singleton instance
export const productNormalizer = ProductNormalizer.getInstance();