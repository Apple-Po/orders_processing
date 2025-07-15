import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { dataLoader, type LoadingResult } from '../lib/storage/data-loader';
import { productsService } from '../lib/storage/products';
import { carriersService } from '../lib/storage/carriers';
import { mappingsService } from '../lib/storage/mappings';
import { type Product, type ProductValues, type CarrierPrice, type SellerAlias, type ColorCode } from '../lib/validations/schemas';

interface DataState {
  // Loading state
  isLoading: boolean;
  loadingResults: LoadingResult[];
  lastLoadTime: Date | null;
  
  // Data availability
  isDataAvailable: boolean;
  dataStatistics: Record<string, number>;
  
  // Error handling
  error: string | null;
  
  // Products data
  products: Product[];
  productTypes: string[];
  selectedProductType: string | null;
  
  // Carriers data
  carrierNames: string[];
  supportedCountries: string[];
  
  // Mappings data
  sellerAliases: SellerAlias[];
  colorCodes: ColorCode[];
  
  // Actions
  loadAllData: () => Promise<void>;
  refreshData: () => Promise<void>;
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
  
  // Reset state
  reset: () => void;
}

const initialState = {
  isLoading: false,
  loadingResults: [],
  lastLoadTime: null,
  isDataAvailable: false,
  dataStatistics: {},
  error: null,
  products: [],
  productTypes: [],
  selectedProductType: null,
  carrierNames: [],
  supportedCountries: [],
  sellerAliases: [],
  colorCodes: []
};

export const useDataStore = create<DataState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // Load all data from storage
      loadAllData: async () => {
        set({ isLoading: true, error: null });
        
        try {
          const results = await dataLoader.loadAllData();
          
          // Check if any loading failed
          const failedLoads = results.filter(r => !r.success);
          if (failedLoads.length > 0) {
            const errorMessages = failedLoads.map(r => 
              `${r.dataType}: ${r.errors.join(', ')}`
            ).join('; ');
            set({ error: `Some data failed to load: ${errorMessages}` });
          }
          
          set({ 
            loadingResults: results, 
            lastLoadTime: new Date() 
          });
          
          // Load additional data
          await Promise.all([
            get().loadProducts(),
            get().loadCarriers(),
            get().loadMappings()
          ]);
          
          await get().checkDataAvailability();
          await get().getDataStatistics();
          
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

      // Check data availability
      checkDataAvailability: async () => {
        try {
          const isAvailable = await dataLoader.isDataAvailable();
          set({ isDataAvailable: isAvailable });
        } catch (error) {
          console.error('Error checking data availability:', error);
          set({ isDataAvailable: false });
        }
      },

      // Get data statistics
      getDataStatistics: async () => {
        try {
          const stats = await dataLoader.getDataStatistics();
          set({ dataStatistics: stats });
        } catch (error) {
          console.error('Error getting data statistics:', error);
          set({ dataStatistics: {} });
        }
      },

      // Load products
      loadProducts: async () => {
        try {
          const products = await productsService.getAllProducts();
          set({ products });
        } catch (error) {
          console.error('Error loading products:', error);
          set({ products: [] });
        }
      },

      // Load product types
      loadProductTypes: async () => {
        try {
          const types = await productsService.getProductTypes();
          set({ productTypes: types });
        } catch (error) {
          console.error('Error loading product types:', error);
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
          return await productsService.searchProducts(query);
        } catch (error) {
          console.error('Error searching products:', error);
          return [];
        }
      },

      // Load carriers
      loadCarriers: async () => {
        try {
          const carrierNames = carriersService.getCarrierNames();
          set({ carrierNames });
        } catch (error) {
          console.error('Error loading carriers:', error);
          set({ carrierNames: [] });
        }
      },

      // Load supported countries
      loadSupportedCountries: async () => {
        try {
          const countries = await carriersService.getAllSupportedCountries();
          set({ supportedCountries: countries });
        } catch (error) {
          console.error('Error loading supported countries:', error);
          set({ supportedCountries: [] });
        }
      },

      // Load mappings
      loadMappings: async () => {
        try {
          const aliases = await mappingsService.getSellerAliases();
          const codes = await mappingsService.getColorCodes();
          
          set({ 
            sellerAliases: Object.values(aliases),
            colorCodes: Object.values(codes)
          });
        } catch (error) {
          console.error('Error loading mappings:', error);
          set({ sellerAliases: [], colorCodes: [] });
        }
      },

      // Set error
      setError: (error: string | null) => {
        set({ error });
      },

      // Clear error
      clearError: () => {
        set({ error: null });
      },

      // Reset state
      reset: () => {
        set(initialState);
      }
    }),
    {
      name: 'data-store',
      partialize: (state: DataState) => ({
        lastLoadTime: state.lastLoadTime,
        isDataAvailable: state.isDataAvailable,
        dataStatistics: state.dataStatistics
      })
    }
  )
); 