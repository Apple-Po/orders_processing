import { openDB, DBSchema, IDBPDatabase } from 'idb';

// Database schema interface
export interface AppDB extends DBSchema {
  products: {
    key: string;
    value: any;
  };
  'product-values': {
    key: string;
    value: any;
  };
  'package-extras': {
    key: string;
    value: any;
  };
  carriers: {
    key: string;
    value: any;
  };
  mappings: {
    key: string;
    value: any;
  };
  'seller-aliases': {
    key: string;
    value: any;
  };
  'color-codes': {
    key: string;
    value: any;
  };
  'processed-orders': {
    key: string;
    value: any;
  };
  'user-settings': {
    key: string;
    value: any;
  };
}

// Database configuration
const DB_NAME = 'yes-we-fulfill-db';
const DB_VERSION = 2; // Increment version to trigger upgrade

// Storage stores
export const STORES = {
  PRODUCTS: 'products',
  PRODUCT_VALUES: 'product-values',
  PACKAGE_EXTRAS: 'package-extras',
  CARRIERS: 'carriers',
  MAPPINGS: 'mappings',
  SELLER_ALIASES: 'seller-aliases',
  COLOR_CODES: 'color-codes',
  PROCESSED_ORDERS: 'processed-orders',
  USER_SETTINGS: 'user-settings',
} as const;

// Type for store names
export type StoreName = keyof AppDB;

class BaseStorage {
  private db: IDBPDatabase<AppDB> | null = null;

  /**
   * Initialize the database connection
   */
  async init(): Promise<void> {
    if (this.db) return;

    try {
      this.db = await openDB<AppDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          // Create object stores if they don't exist
          if (!db.objectStoreNames.contains(STORES.PRODUCTS)) {
            db.createObjectStore(STORES.PRODUCTS);
          }
          if (!db.objectStoreNames.contains(STORES.PRODUCT_VALUES)) {
            db.createObjectStore(STORES.PRODUCT_VALUES);
          }
          if (!db.objectStoreNames.contains(STORES.PACKAGE_EXTRAS)) {
            db.createObjectStore(STORES.PACKAGE_EXTRAS);
          }
          if (!db.objectStoreNames.contains(STORES.CARRIERS)) {
            db.createObjectStore(STORES.CARRIERS);
          }
          if (!db.objectStoreNames.contains(STORES.MAPPINGS)) {
            db.createObjectStore(STORES.MAPPINGS);
          }
          if (!db.objectStoreNames.contains(STORES.SELLER_ALIASES)) {
            db.createObjectStore(STORES.SELLER_ALIASES);
          }
          if (!db.objectStoreNames.contains(STORES.COLOR_CODES)) {
            db.createObjectStore(STORES.COLOR_CODES);
          }
          if (!db.objectStoreNames.contains(STORES.PROCESSED_ORDERS)) {
            db.createObjectStore(STORES.PROCESSED_ORDERS);
          }
          if (!db.objectStoreNames.contains(STORES.USER_SETTINGS)) {
            db.createObjectStore(STORES.USER_SETTINGS);
          }
        },
      });
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw new Error('Database initialization failed');
    }
  }

  /**
   * Ensure database is initialized
   */
  private async ensureDB(): Promise<IDBPDatabase<AppDB>> {
    if (!this.db) {
      await this.init();
    }
    return this.db!;
  }

  /**
   * Set a value in the specified store
   */
  async set<T>(store: StoreName, key: string, value: T): Promise<void> {
    const db = await this.ensureDB();
    await db.put(store as any, value, key);
  }

  /**
   * Get a value from the specified store
   */
  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    const db = await this.ensureDB();
    return await db.get(store as any, key);
  }

  /**
   * Get all values from the specified store
   */
  async getAll<T>(store: StoreName): Promise<T[]> {
    const db = await this.ensureDB();
    return await db.getAll(store as any);
  }

  /**
   * Get all keys from the specified store
   */
  async getAllKeys(store: StoreName): Promise<string[]> {
    const db = await this.ensureDB();
    const keys = await db.getAllKeys(store as any);
    return keys as string[];
  }

  /**
   * Delete a value from the specified store
   */
  async delete(store: StoreName, key: string): Promise<void> {
    const db = await this.ensureDB();
    await db.delete(store as any, key);
  }

  /**
   * Clear all values from the specified store
   */
  async clear(store: StoreName): Promise<void> {
    const db = await this.ensureDB();
    await db.clear(store as any);
  }

  /**
   * Check if a key exists in the specified store
   */
  async has(store: StoreName, key: string): Promise<boolean> {
    const db = await this.ensureDB();
    const value = await db.get(store as any, key);
    return value !== undefined;
  }

  /**
   * Get the count of items in the specified store
   */
  async count(store: StoreName): Promise<number> {
    const db = await this.ensureDB();
    return await db.count(store as any);
  }

  /**
   * Batch set multiple values
   */
  async setBatch<T>(store: StoreName, items: Record<string, T>): Promise<void> {
    const db = await this.ensureDB();
    const tx = db.transaction(store as any, 'readwrite');
    
    await Promise.all([
      ...Object.entries(items).map(([key, value]) => 
        tx.store.put(value, key)
      ),
      tx.done
    ]);
  }

  /**
   * Get multiple values by keys
   */
  async getBatch<T>(store: StoreName, keys: string[]): Promise<Record<string, T>> {
    const db = await this.ensureDB();
    const results: Record<string, T> = {};
    
    await Promise.all(
      keys.map(async (key) => {
        const value = await db.get(store as any, key);
        if (value !== undefined) {
          results[key] = value;
        }
      })
    );
    
    return results;
  }

  /**
   * Close the database connection
   */
  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  /**
   * Clear the entire database (for debugging)
   */
  async clearDatabase(): Promise<void> {
    await this.close();
    
    // Delete the database
    const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
    
    return new Promise((resolve, reject) => {
      deleteRequest.onsuccess = () => {
        console.log('Database cleared successfully');
        resolve();
      };
      
      deleteRequest.onerror = () => {
        console.error('Error clearing database');
        reject(new Error('Failed to clear database'));
      };
    });
  }
}

// Export singleton instance
export const storage = new BaseStorage(); 