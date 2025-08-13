import { storage, STORES } from './base-storage';

// Load product data from API route
export async function loadProductData() {
  try {
    // Initialize database first
    await storage.init();
    
    const response = await fetch('/api/data/products');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    
    // Store in IndexedDB
    await storage.set(STORES.PRODUCTS, 'database', data.productDatabase);
    await storage.set(STORES.PRODUCT_VALUES, 'values', data.productValues);
    await storage.set(STORES.PACKAGE_EXTRAS, 'extras', data.packageExtras);
    
    return data;
  } catch (error) {
    console.error('Error loading product data:', error);
    throw error;
  }
}

// Load carrier data from API route
export async function loadCarrierData() {
  try {
    // Initialize database first
    await storage.init();
    
    const response = await fetch('/api/data/carriers');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    
    // Add carrier codes to each dataset
    const chinaPostWithCode = (data.chinaPostPrices || []).map((item: any) => ({ ...item, carrier_code: 'CP' }));
    const dhlWithCode = (data.dhlPrices || []).map((item: any) => ({ ...item, carrier_code: 'DHL' }));
    const sfExpressWithCode = (data.sfExpressPrices || []).map((item: any) => ({ ...item, carrier_code: 'SF' }));
    const yunWithCode = (data.yunPrices || []).map((item: any) => ({ ...item, carrier_code: 'YUN' }));
    const fpxWithCode = (data['4pxPrices'] || []).map((item: any) => ({ ...item, carrier_code: '4PX' }));
    
    // Store each carrier separately in IndexedDB
    await storage.set(STORES.CARRIERS, 'china-post', chinaPostWithCode);
    await storage.set(STORES.CARRIERS, 'dhl', dhlWithCode);
    await storage.set(STORES.CARRIERS, 'sf-express', sfExpressWithCode);
    await storage.set(STORES.CARRIERS, 'yun', yunWithCode);
    await storage.set(STORES.CARRIERS, '4px', fpxWithCode);
    
    // Store combined data for "All Carriers" tab
    const allCarriers = [
      ...chinaPostWithCode,
      ...dhlWithCode,
      ...sfExpressWithCode,
      ...yunWithCode,
      ...fpxWithCode
    ];
    await storage.set(STORES.CARRIERS, 'all', allCarriers);
    
    return data;
  } catch (error) {
    console.error('Error loading carrier data:', error);
    throw error;
  }
}

// Load mapping data from API route
export async function loadMappingData() {
  try {
    // Initialize database first
    await storage.init();
    
    const response = await fetch('/api/data/mappings');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    
    // Store in IndexedDB
    await storage.set(STORES.SELLER_ALIASES, 'aliases', data.sellerAliases || []);
    await storage.set(STORES.COLOR_CODES, 'codes', data.colorCodes || []);
    await storage.set(STORES.MAPPINGS, 'product-type-mappings', data.productTypeMappings || []);
    
    return data;
  } catch (error) {
    console.error('Error loading mapping data:', error);
    throw error;
  }
}

// Load all data
export async function loadAllData() {
  // Initialize database first
  await storage.init();
  
  const [productData, carrierData, mappingData] = await Promise.all([
    loadProductData(),
    loadCarrierData(),
    loadMappingData()
  ]);
  
  return {
    ...productData,
    ...carrierData,
    ...mappingData
  };
} 