import { storage, STORES } from './base-storage';
import { 
  type SellerAlias, 
  type ColorCode,
  validateSellerAlias,
  validateColorCode
} from '../validations/schemas';

export class MappingsService {
  /**
   * Clear cached seller aliases and force reload from API
   */
  async clearSellerAliasCache(): Promise<void> {
    try {
      await storage.delete(STORES.SELLER_ALIASES, 'aliases');
      console.log('MappingsService: Cleared seller alias cache');
    } catch (error) {
      console.error('Error clearing seller alias cache:', error);
    }
  }

  /**
   * Get all seller aliases
   */
  async getSellerAliases(): Promise<Record<string, SellerAlias>> {
    try {
      // First try to get from IndexedDB
      let aliases = await storage.get<SellerAlias[]>(
        STORES.SELLER_ALIASES,
        'aliases'
      );
      
      // If no aliases found in storage, try loading from API
      if (!aliases || !Array.isArray(aliases) || aliases.length === 0) {
        console.log('MappingsService: No seller aliases found in storage, loading from API');
        try {
          const response = await fetch('/api/data/mappings');
          if (response.ok) {
            const data = await response.json();
            const apiAliases = data.sellerAliases || [];
            
            // Store in IndexedDB for future use
            if (apiAliases.length > 0) {
              aliases = apiAliases;
              await storage.set(STORES.SELLER_ALIASES, 'aliases', aliases);
              console.log('MappingsService: Stored', apiAliases.length, 'seller aliases from API');
            }
          }
        } catch (apiError) {
          console.error('Error fetching seller aliases from API:', apiError);
        }
      }
      
      if (!aliases || !Array.isArray(aliases)) {
        console.log('MappingsService: No seller aliases available');
        return {};
      }
      
      // Convert array to record keyed by seller_name
      const aliasRecord: Record<string, SellerAlias> = {};
      aliases.forEach(alias => {
        if (alias && alias.seller_name && alias.seller_alias !== undefined) {
          aliasRecord[alias.seller_name] = alias;
        }
      });
      
      console.log('MappingsService: Loaded', Object.keys(aliasRecord).length, 'seller aliases');
      return aliasRecord;
    } catch (error) {
      console.error('Error getting seller aliases:', error);
      return {};
    }
  }

  /**
   * Get seller alias by seller name
   */
  async getSellerAlias(sellerName: string): Promise<SellerAlias | null> {
    try {
      const aliases = await this.getSellerAliases();
      return aliases[sellerName] || null;
    } catch (error) {
      console.error('Error getting seller alias:', error);
      return null;
    }
  }

  /**
   * Get all color codes
   */
  async getColorCodes(): Promise<Record<string, ColorCode>> {
    try {
      const codes = await storage.get<Record<string, ColorCode>>(
        STORES.MAPPINGS,
        'color-codes'
      );
      return codes || {};
    } catch (error) {
      console.error('Error getting color codes:', error);
      return {};
    }
  }

  /**
   * Get color code by color name
   */
  async getColorCode(colorName: string): Promise<ColorCode | null> {
    try {
      const codes = await this.getColorCodes();
      return codes[colorName] || null;
    } catch (error) {
      console.error('Error getting color code:', error);
      return null;
    }
  }

  /**
   * Search for color code by partial name match
   */
  async searchColorCode(partialName: string): Promise<ColorCode | null> {
    try {
      const codes = await this.getColorCodes();
      const lowerPartial = partialName.toLowerCase();
      
      // Try exact match first
      const exactMatch = Object.values(codes).find(
        code => code.color_name.toLowerCase() === lowerPartial
      );
      if (exactMatch) return exactMatch;
      
      // Try partial match
      const partialMatch = Object.values(codes).find(
        code => code.color_name.toLowerCase().includes(lowerPartial)
      );
      
      return partialMatch || null;
    } catch (error) {
      console.error('Error searching color code:', error);
      return null;
    }
  }

  /**
   * Add or update a seller alias
   */
  async saveSellerAlias(alias: SellerAlias): Promise<boolean> {
    try {
      const validation = validateSellerAlias(alias);
      if (!validation.success) {
        console.error('Seller alias validation failed:', validation.error);
        return false;
      }

      const aliases = await this.getSellerAliases();
      aliases[alias.seller_name] = alias;
      
      await storage.set(STORES.MAPPINGS, 'seller-aliases', aliases);
      return true;
    } catch (error) {
      console.error('Error saving seller alias:', error);
      return false;
    }
  }

  /**
   * Add or update a color code
   */
  async saveColorCode(code: ColorCode): Promise<boolean> {
    try {
      const validation = validateColorCode(code);
      if (!validation.success) {
        console.error('Color code validation failed:', validation.error);
        return false;
      }

      const codes = await this.getColorCodes();
      codes[code.color_name] = code;
      
      await storage.set(STORES.MAPPINGS, 'color-codes', codes);
      return true;
    } catch (error) {
      console.error('Error saving color code:', error);
      return false;
    }
  }

  /**
   * Delete a seller alias
   */
  async deleteSellerAlias(sellerName: string): Promise<boolean> {
    try {
      const aliases = await this.getSellerAliases();
      delete aliases[sellerName];
      
      await storage.set(STORES.MAPPINGS, 'seller-aliases', aliases);
      return true;
    } catch (error) {
      console.error('Error deleting seller alias:', error);
      return false;
    }
  }

  /**
   * Delete a color code
   */
  async deleteColorCode(colorName: string): Promise<boolean> {
    try {
      const codes = await this.getColorCodes();
      delete codes[colorName];
      
      await storage.set(STORES.MAPPINGS, 'color-codes', codes);
      return true;
    } catch (error) {
      console.error('Error deleting color code:', error);
      return false;
    }
  }

  /**
   * Add or update a single seller alias
   */
  async addSellerAlias(seller_name: string, seller_alias: string, has_package_insert: boolean = false): Promise<boolean> {
    try {
      const newAlias: SellerAlias = { seller_name, seller_alias, has_package_insert };
      
      // Validate the new alias
      const validation = validateSellerAlias(newAlias);
      if (!validation.success) {
        console.error(`Seller alias validation failed for ${seller_name} → ${seller_alias}:`, validation.error?.issues || validation.error);
        return false;
      }
      
      console.log(`✅ Validation passed for ${seller_name} → ${seller_alias}`);

      // Get existing aliases
      const existingAliases = await this.getSellerAliases();
      
      // Add or update the alias
      existingAliases[seller_name] = newAlias;
      
      // Convert back to array and update
      const aliasArray = Object.values(existingAliases);
      const updateResult = await this.updateSellerAliases(aliasArray);
      
      if (updateResult) {
        console.log(`💾 Successfully persisted ${seller_name} → ${seller_alias}`);
      } else {
        console.error(`❌ Failed to persist ${seller_name} → ${seller_alias}`);
      }
      
      return updateResult;
    } catch (error) {
      console.error('Error adding seller alias:', error);
      return false;
    }
  }

  /**
   * Update all seller aliases
   */
  async updateSellerAliases(aliases: SellerAlias[]): Promise<boolean> {
    try {
      // Validate all aliases
      for (const alias of aliases) {
        const validation = validateSellerAlias(alias);
        if (!validation.success) {
          console.error('Seller alias validation failed:', validation.error);
          return false;
        }
      }

      // Convert to map
      const aliasMap: Record<string, SellerAlias> = {};
      aliases.forEach(alias => {
        aliasMap[alias.seller_name] = alias;
      });

      // Save to IndexedDB
      await storage.set(STORES.MAPPINGS, 'seller-aliases', aliasMap);
      
      // Also update the JSON file via API so the server has the latest data
      try {
        const response = await fetch('/api/data/mappings/seller-aliases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aliases })
        });
        
        if (!response.ok) {
          console.warn('Failed to update JSON file, but IndexedDB updated successfully');
        } else {
          console.log('✅ Updated both IndexedDB and JSON file');
        }
      } catch (apiError) {
        console.warn('API call failed, but IndexedDB updated:', apiError);
      }
      
      return true;
    } catch (error) {
      console.error('Error updating seller aliases:', error);
      return false;
    }
  }

  /**
   * Update all color codes
   */
  async updateColorCodes(codes: ColorCode[]): Promise<boolean> {
    try {
      // Validate all codes
      for (const code of codes) {
        const validation = validateColorCode(code);
        if (!validation.success) {
          console.error('Color code validation failed:', validation.error);
          return false;
        }
      }

      // Convert to map
      const codeMap: Record<string, ColorCode> = {};
      codes.forEach(code => {
        codeMap[code.color_name] = code;
      });

      await storage.set(STORES.MAPPINGS, 'color-codes', codeMap);
      return true;
    } catch (error) {
      console.error('Error updating color codes:', error);
      return false;
    }
  }

  /**
   * Get all seller names
   */
  async getSellerNames(): Promise<string[]> {
    try {
      const aliases = await this.getSellerAliases();
      return Object.keys(aliases).sort();
    } catch (error) {
      console.error('Error getting seller names:', error);
      return [];
    }
  }

  /**
   * Get all color names
   */
  async getColorNames(): Promise<string[]> {
    try {
      const codes = await this.getColorCodes();
      return Object.keys(codes).sort();
    } catch (error) {
      console.error('Error getting color names:', error);
      return [];
    }
  }

  /**
   * Get mappings statistics
   */
  async getMappingsStatistics(): Promise<{
    totalSellerAliases: number;
    totalColorCodes: number;
    sellerAliasesWithPackageInsert: number;
  }> {
    try {
      const aliases = await this.getSellerAliases();
      const codes = await this.getColorCodes();
      
      const withPackageInsert = Object.values(aliases).filter(
        alias => alias.has_package_insert
      ).length;

      return {
        totalSellerAliases: Object.keys(aliases).length,
        totalColorCodes: Object.keys(codes).length,
        sellerAliasesWithPackageInsert: withPackageInsert
      };
    } catch (error) {
      console.error('Error getting mappings statistics:', error);
      return {
        totalSellerAliases: 0,
        totalColorCodes: 0,
        sellerAliasesWithPackageInsert: 0
      };
    }
  }

  /**
   * Search seller aliases
   */
  async searchSellerAliases(query: string): Promise<SellerAlias[]> {
    try {
      const aliases = await this.getSellerAliases();
      const lowerQuery = query.toLowerCase();
      
      return Object.values(aliases).filter(alias => 
        alias.seller_name.toLowerCase().includes(lowerQuery) ||
        alias.seller_alias.toLowerCase().includes(lowerQuery)
      );
    } catch (error) {
      console.error('Error searching seller aliases:', error);
      return [];
    }
  }

  /**
   * Search color codes
   */
  async searchColorCodes(query: string): Promise<ColorCode[]> {
    try {
      const codes = await this.getColorCodes();
      const lowerQuery = query.toLowerCase();
      
      return Object.values(codes).filter(code => 
        code.color_name.toLowerCase().includes(lowerQuery) ||
        code.color_code.toLowerCase().includes(lowerQuery)
      );
    } catch (error) {
      console.error('Error searching color codes:', error);
      return [];
    }
  }

  /**
   * Check if seller has package insert
   */
  async hasPackageInsert(sellerName: string): Promise<boolean> {
    try {
      const alias = await this.getSellerAlias(sellerName);
      return alias?.has_package_insert || false;
    } catch (error) {
      console.error('Error checking package insert:', error);
      return false;
    }
  }

  /**
   * Get seller alias code
   */
  async getSellerAliasCode(sellerName: string): Promise<string | null> {
    try {
      const alias = await this.getSellerAlias(sellerName);
      return alias?.seller_alias || null;
    } catch (error) {
      console.error('Error getting seller alias code:', error);
      return null;
    }
  }

  /**
   * Get color code by name
   */
  async getColorCodeByName(colorName: string): Promise<string | null> {
    try {
      const colorCode = await this.getColorCode(colorName);
      return colorCode?.color_code || null;
    } catch (error) {
      console.error('Error getting color code by name:', error);
      return null;
    }
  }
}

// Export singleton instance
export const mappingsService = new MappingsService(); 