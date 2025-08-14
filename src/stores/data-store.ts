import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { loadAllData, loadProductData, loadCarrierData, loadMappingData } from '../lib/storage/data-loader';
import { storage, STORES } from '../lib/storage/base-storage';
import { type Product, type ProductValues, type CarrierPrice, type SellerAlias, type ColorCode, type PackageExtraItem } from '../lib/validations/schemas';

interface DataState {
  // Loading state
  isLoading: boolean;
  lastLoadTime: Date | null;
  
  // Data availability
  isDataAvailable: boolean;
  dataStatistics: Record<string, number>;
  
  // Error handling
  error: string | null;
  
  // Products data
  products: Product[];
  productValues: ProductValues[];
  packageExtras: PackageExtraItem[];
  productTypes: string[];
  selectedProductType: string | null;
  
  // Carriers data - stored by source
  carriers: {
    all: CarrierPrice[];
    'china-post': CarrierPrice[];
    dhl: CarrierPrice[];
    'sf-express': CarrierPrice[];
    yun: CarrierPrice[];
    '4px': CarrierPrice[];
  };
  carrierNames: string[];
  supportedCountries: string[];
  
  // Mappings data
  sellerAliases: SellerAlias[];
  colorCodes: ColorCode[];
  
  // Actions
  loadAllData: () => Promise<void>;
  refreshData: () => Promise<void>;
  clearCacheAndRefresh: () => Promise<void>; // Add new function for clearing cache
  checkDataAvailability: () => Promise<void>;
  getDataStatistics: () => Promise<void>;
  
  // Product actions
  loadProducts: () => Promise<void>;
  loadProductTypes: () => Promise<void>;
  setSelectedProductType: (type: string | null) => void;
  searchProducts: (query: string) => Promise<Product[]>;
  
  // Carrier actions
  loadCarriers: () => Promise<void>;
  loadSupportedCountries: () => Promise<void>;
  
  // Mapping actions
  loadMappings: () => Promise<void>;
  
  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;
  
  // Import actions
  refreshAfterImport: (dataType: string) => Promise<void>;
  
  // Reset state
  reset: () => void;
}

const initialState = {
  isLoading: false,
  lastLoadTime: null,
  isDataAvailable: false,
  dataStatistics: {},
  error: null,
  products: [],
  productValues: [],
  packageExtras: [],
  productTypes: [],
  selectedProductType: null,
  carriers: {
    all: [],
    'china-post': [],
    dhl: [],
    'sf-express': [],
    yun: [],
    '4px': []
  },
  carrierNames: [],
  supportedCountries: [],
  sellerAliases: [],
  colorCodes: []
};

export const useDataStore = create<DataState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // Load all data from API
      loadAllData: async () => {
        const currentState = get();
        
        // Don't load if already loading or if data is already available
        if (currentState.isLoading || currentState.isDataAvailable) {
          return;
        }
        
        set({ isLoading: true, error: null });
        
        try {
          // Load data from API endpoints and store in IndexedDB
          await loadAllData();
          
          // Load data from storage into state (these functions just read from IndexedDB)
          await Promise.all([
            get().loadProducts(),
            get().loadCarriers(),
            get().loadMappings()
          ]);
          
          set({ 
            lastLoadTime: new Date(),
            isDataAvailable: true
          });
          
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          set({ error: `Failed to load data: ${errorMessage}` });
        } finally {
          set({ isLoading: false });
        }
      },

      // Refresh data
      refreshData: async () => {
        await get().loadAllData();
      },

      // Clear cache and refresh
      clearCacheAndRefresh: async () => {
        try {
          // Clear stored data flags
          set({ 
            ...initialState,
            isLoading: true
          });
          
          // Force reload data from API
          await loadAllData();
          
          // Load data from storage into state
          await Promise.all([
            get().loadProducts(),
            get().loadCarriers(),
            get().loadMappings()
          ]);
          
          set({ 
            lastLoadTime: new Date(),
            isDataAvailable: true,
            isLoading: false
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          set({ error: `Failed to refresh data: ${errorMessage}`, isLoading: false });
        }
      },

      // Check data availability
      checkDataAvailability: async () => {
        try {
          // Initialize database first
          await storage.init();
          
          // Check if we have data by looking at the stores
          const hasProducts = await storage.has(STORES.PRODUCTS, 'database');
          const hasCarriers = await storage.has(STORES.CARRIERS, 'all');
          const isAvailable = hasProducts && hasCarriers;
          set({ isDataAvailable: isAvailable });
        } catch (error) {
          set({ isDataAvailable: false });
        }
      },

      // Get data statistics
      getDataStatistics: async () => {
        try {
          // Initialize database first
          await storage.init();
          
          const [
            productsData,
            productValuesData,
            packageExtrasData,
            allCarriersData,
            sellerAliasesData,
            colorCodesData
          ] = await Promise.all([
            storage.get(STORES.PRODUCTS, 'database'),
            storage.get(STORES.PRODUCT_VALUES, 'values'),
            storage.get(STORES.PACKAGE_EXTRAS, 'extras'),
            storage.get(STORES.CARRIERS, 'all'),
            storage.get(STORES.SELLER_ALIASES, 'aliases'),
            storage.get(STORES.COLOR_CODES, 'codes')
          ]);
          
          const stats = {
            products: Array.isArray(productsData) ? productsData.length : 0,
            productValues: Array.isArray(productValuesData) ? productValuesData.length : 0,
            packageExtras: Array.isArray(packageExtrasData) ? packageExtrasData.length : 0,
            carriers: Array.isArray(allCarriersData) ? allCarriersData.length : 0,
            sellerAliases: Array.isArray(sellerAliasesData) ? sellerAliasesData.length : 0,
            colorCodes: Array.isArray(colorCodesData) ? colorCodesData.length : 0,
          };
          set({ dataStatistics: stats });
        } catch (error) {
          set({ dataStatistics: {} });
        }
      },

      // Load products
      loadProducts: async () => {
        try {
          // Initialize database first
          await storage.init();
          
          const [productsData, productValuesData, packageExtrasData] = await Promise.all([
            storage.get(STORES.PRODUCTS, 'database'),
            storage.get(STORES.PRODUCT_VALUES, 'values'),
            storage.get(STORES.PACKAGE_EXTRAS, 'extras')
          ]);
          
          const products = Array.isArray(productsData) ? productsData : [];
          const productValues = Array.isArray(productValuesData) ? productValuesData : [];
          const packageExtras = Array.isArray(packageExtrasData) ? packageExtrasData : [];
          
          set({ products, productValues, packageExtras });
        } catch (error) {
          set({ products: [], productValues: [], packageExtras: [] });
        }
      },

      // Load product types
      loadProductTypes: async () => {
        try {
          const products = get().products;
          const types = Array.from(new Set(products.map(p => p.product_type))).filter(Boolean);
          set({ productTypes: types });
        } catch (error) {
          set({ productTypes: [] });
        }
      },

      // Set selected product type
      setSelectedProductType: (type: string | null) => {
        set({ selectedProductType: type });
      },

      // Search products
      searchProducts: async (query: string) => {
        try {
          const products = get().products;
          const lowercaseQuery = query.toLowerCase();
          return products.filter(product => 
            product.chinese_name?.toLowerCase().includes(lowercaseQuery) ||
            product.product_type?.toLowerCase().includes(lowercaseQuery) ||
            product.id?.toLowerCase().includes(lowercaseQuery)
          );
        } catch (error) {
          return [];
        }
      },

      // Load carriers
      loadCarriers: async () => {
        try {
          // Initialize database first
          await storage.init();
          
          const [allCarriers, chinaPostData, dhlData, sfExpressData, yunData, fpxData] = await Promise.all([
            storage.get(STORES.CARRIERS, 'all'),
            storage.get(STORES.CARRIERS, 'china-post'),
            storage.get(STORES.CARRIERS, 'dhl'),
            storage.get(STORES.CARRIERS, 'sf-express'),
            storage.get(STORES.CARRIERS, 'yun'),
            storage.get(STORES.CARRIERS, '4px')
          ]);
          
          set({ 
            carriers: {
              all: Array.isArray(allCarriers) ? allCarriers : [],
              'china-post': Array.isArray(chinaPostData) ? chinaPostData : [],
              dhl: Array.isArray(dhlData) ? dhlData : [],
              'sf-express': Array.isArray(sfExpressData) ? sfExpressData : [],
              yun: Array.isArray(yunData) ? yunData : [],
              '4px': Array.isArray(fpxData) ? fpxData : []
            }
          });
        } catch (error) {
          set({ 
            carriers: {
              all: [],
              'china-post': [],
              dhl: [],
              'sf-express': [],
              yun: [],
              '4px': []
            }
          });
        }
      },

      // Load supported countries
      loadSupportedCountries: async () => {
        try {
          const { carriers } = get();
          const allCarriers = carriers.all || [];
          const countries = Array.from(new Set(allCarriers.map(c => c.country))).filter(Boolean);
          set({ supportedCountries: countries });
        } catch (error) {
          set({ supportedCountries: [] });
        }
      },

      // Load mappings
      loadMappings: async () => {
        try {
          // Initialize database first
          await storage.init();
          
          const [sellerAliasesData, colorCodesData] = await Promise.all([
            storage.get(STORES.SELLER_ALIASES, 'aliases'),
            storage.get(STORES.COLOR_CODES, 'codes')
          ]);
          
          const sellerAliases = Array.isArray(sellerAliasesData) ? sellerAliasesData : [];
          const colorCodes = Array.isArray(colorCodesData) ? colorCodesData : [];
          
          set({ sellerAliases, colorCodes });
        } catch (error) {
          set({ sellerAliases: [], colorCodes: [] });
        }
      },

      // Error handling
      setError: (error: string | null) => {
        set({ error });
      },

      clearError: () => {
        set({ error: null });
      },

      // Import actions
      refreshAfterImport: async (dataType: string) => {
        try {
          set({ isLoading: true, error: null });
          
          // Determine which data to reload based on import type
          if (['sf-express', 'yun', 'dhl', 'china-post', '4px'].includes(dataType)) {
            // Reload carrier data
            await get().loadCarriers();
          } else if (dataType === 'products') {
            // Reload product data
            await get().loadProducts();
          } else if (['values', 'extras'].includes(dataType)) {
            // Reload product data (includes values and extras)
            await get().loadProducts();
          } else if (['aliases', 'colors'].includes(dataType)) {
            // Reload mappings
            await get().loadMappings();
          }
          
          set({ 
            lastLoadTime: new Date(),
            isLoading: false 
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          set({ error: `Failed to refresh data after import: ${errorMessage}`, isLoading: false });
        }
      },

      // Reset state
      reset: () => {
        set(initialState);
      }
    }),
    { name: 'data-store' }
  )
); 