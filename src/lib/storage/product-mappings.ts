import { storage, STORES } from './base-storage';

export interface ProductTypeMapping {
  canonical_name: string;
  aliases: string[];
}

export interface PackageExtraMapping {
  canonical_name: string;
  aliases: string[];
}

export class ProductMappingsService {
  private productTypeMappings: ProductTypeMapping[] = [];
  private packageExtraMappings: PackageExtraMapping[] = [];
  private productTypeMap: Map<string, string> = new Map();
  private packageExtraMap: Map<string, string> = new Map();

  /**
   * Load all mapping data from storage
   */
  async loadMappings(): Promise<void> {
    try {
      // Load product type mappings
      const productTypeResponse = await fetch('/api/data/mappings');
      if (productTypeResponse.ok) {
        const data = await productTypeResponse.json();
        
        if (data.productTypeMappings) {
          this.productTypeMappings = data.productTypeMappings;
          this.buildProductTypeMap();
        }
        
        if (data.packageExtrasMappings) {
          this.packageExtraMappings = data.packageExtrasMappings;
          this.buildPackageExtraMap();
        }
      }
    } catch (error) {
      console.error('Error loading product mappings:', error);
    }
  }

  /**
   * Build reverse lookup map for product types
   */
  private buildProductTypeMap(): void {
    this.productTypeMap.clear();
    
    this.productTypeMappings.forEach(mapping => {
      // Map canonical name to itself
      this.productTypeMap.set(mapping.canonical_name.toLowerCase(), mapping.canonical_name);
      
      // Map all aliases to canonical name
      mapping.aliases.forEach(alias => {
        this.productTypeMap.set(alias.toLowerCase(), mapping.canonical_name);
      });
    });
  }

  /**
   * Build reverse lookup map for package extras
   */
  private buildPackageExtraMap(): void {
    this.packageExtraMap.clear();
    
    this.packageExtraMappings.forEach(mapping => {
      // Map canonical name to itself
      this.packageExtraMap.set(mapping.canonical_name.toLowerCase(), mapping.canonical_name);
      
      // Map all aliases to canonical name
      mapping.aliases.forEach(alias => {
        this.packageExtraMap.set(alias.toLowerCase(), mapping.canonical_name);
      });
    });
  }

  /**
   * Normalize a product type name to its canonical form
   */
  normalizeProductType(productType: string): string {
    if (!productType) return productType;
    
    const normalized = this.productTypeMap.get(productType.toLowerCase());
    return normalized || productType; // Return original if no mapping found
  }

  /**
   * Normalize a package extra name to its canonical form
   */
  normalizePackageExtra(extraName: string): string {
    if (!extraName) return extraName;
    
    const normalized = this.packageExtraMap.get(extraName.toLowerCase());
    return normalized || extraName; // Return original if no mapping found
  }

  /**
   * Check if a product type is valid (has a mapping)
   */
  isValidProductType(productType: string): boolean {
    return this.productTypeMap.has(productType.toLowerCase());
  }

  /**
   * Check if a package extra is valid (has a mapping)
   */
  isValidPackageExtra(extraName: string): boolean {
    return this.packageExtraMap.has(extraName.toLowerCase());
  }

  /**
   * Get all canonical product types
   */
  getAllCanonicalProductTypes(): string[] {
    return this.productTypeMappings.map(m => m.canonical_name);
  }

  /**
   * Get all canonical package extras
   */
  getAllCanonicalPackageExtras(): string[] {
    return this.packageExtraMappings.map(m => m.canonical_name);
  }

  /**
   * Get all aliases for a canonical product type
   */
  getProductTypeAliases(canonicalName: string): string[] {
    const mapping = this.productTypeMappings.find(m => m.canonical_name === canonicalName);
    return mapping ? mapping.aliases : [];
  }

  /**
   * Get all aliases for a canonical package extra
   */
  getPackageExtraAliases(canonicalName: string): string[] {
    const mapping = this.packageExtraMappings.find(m => m.canonical_name === canonicalName);
    return mapping ? mapping.aliases : [];
  }

  /**
   * Add a new product type mapping
   */
  async addProductTypeMapping(mapping: ProductTypeMapping): Promise<void> {
    this.productTypeMappings.push(mapping);
    this.buildProductTypeMap();
    // TODO: Save to storage if needed
  }

  /**
   * Add a new package extra mapping
   */
  async addPackageExtraMapping(mapping: PackageExtraMapping): Promise<void> {
    this.packageExtraMappings.push(mapping);
    this.buildPackageExtraMap();
    // TODO: Save to storage if needed
  }

  /**
   * Search for product types by partial name
   */
  searchProductTypes(query: string): string[] {
    const lowerQuery = query.toLowerCase();
    const matches = new Set<string>();
    
    this.productTypeMappings.forEach(mapping => {
      // Check canonical name
      if (mapping.canonical_name.toLowerCase().includes(lowerQuery)) {
        matches.add(mapping.canonical_name);
      }
      
      // Check aliases
      mapping.aliases.forEach(alias => {
        if (alias.toLowerCase().includes(lowerQuery)) {
          matches.add(mapping.canonical_name);
        }
      });
    });
    
    return Array.from(matches);
  }
}

// Export singleton instance
export const productMappingsService = new ProductMappingsService();