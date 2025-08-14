import { 
  CarrierPriceSchema, 
  ProductSchema, 
  ProductValuesSchema, 
  PackageExtraItemSchema, 
  SellerAliasSchema, 
  ColorCodeSchema,
  validateCarrierPriceArray,
  validateProductArray,
  validateProductValuesArray,
  validatePackageExtraItemArray
} from '@/lib/validations/schemas';
import { z } from 'zod';
import path from 'path';

export type ImportDataType = 
  | 'sf-express' 
  | 'yun' 
  | 'dhl' 
  | 'china-post' 
  | '4px'
  | 'products' 
  | 'values' 
  | 'extras' 
  | 'aliases' 
  | 'colors';

export type ImportConfig = {
  dataType: ImportDataType;
  displayName: string;
  schema: z.ZodSchema;
  arrayValidator: (data: unknown[]) => z.SafeParseReturnType<unknown, any[]>;
  filePath: string;
  storageKeys: {
    store: string;
    key: string;
  }[];
  requiresCarrierCodeInjection?: boolean;
  carrierCode?: string;
  sampleHeaders: string[];
  description: string;
};

export const IMPORT_CONFIGS: Record<ImportDataType, ImportConfig> = {
  // Carrier configurations
  'sf-express': {
    dataType: 'sf-express',
    displayName: 'SF Express Pricing',
    schema: CarrierPriceSchema.omit({ carrier_code: true }), // carrier_code is injected
    arrayValidator: (data: unknown[]) => validateCarrierPriceArray(
      data.map((item: any) => ({ ...item, carrier_code: 'SF' }))
    ),
    filePath: path.join('storage', 'data', 'carriers', 'sf-express-prices.json'),
    storageKeys: [
      { store: 'carriers', key: 'sf-express' },
      { store: 'carriers', key: 'all' } // Will be regenerated
    ],
    requiresCarrierCodeInjection: true,
    carrierCode: 'SF',
    sampleHeaders: [
      'country', 'states_province', 'shipping_method', 'min_weight', 'max_weight', 
      'shipping_cost', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'
    ],
    description: 'Import SF Express carrier pricing data. The carrier_code will be automatically set to "SF".'
  },

  'yun': {
    dataType: 'yun',
    displayName: 'YUN Express Pricing',
    schema: CarrierPriceSchema.omit({ carrier_code: true }),
    arrayValidator: (data: unknown[]) => validateCarrierPriceArray(
      data.map((item: any) => ({ ...item, carrier_code: 'YUN' }))
    ),
    filePath: path.join('storage', 'data', 'carriers', 'yun-prices.json'),
    storageKeys: [
      { store: 'carriers', key: 'yun' },
      { store: 'carriers', key: 'all' }
    ],
    requiresCarrierCodeInjection: true,
    carrierCode: 'YUN',
    sampleHeaders: [
      'country', 'states_province', 'shipping_method', 'min_weight', 'max_weight', 
      'shipping_cost', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'
    ],
    description: 'Import YUN Express carrier pricing data. The carrier_code will be automatically set to "YUN".'
  },

  'dhl': {
    dataType: 'dhl',
    displayName: 'DHL Pricing',
    schema: CarrierPriceSchema.omit({ carrier_code: true }),
    arrayValidator: (data: unknown[]) => validateCarrierPriceArray(
      data.map((item: any) => ({ ...item, carrier_code: 'DHL' }))
    ),
    filePath: path.join('storage', 'data', 'carriers', 'dhl-prices.json'),
    storageKeys: [
      { store: 'carriers', key: 'dhl' },
      { store: 'carriers', key: 'all' }
    ],
    requiresCarrierCodeInjection: true,
    carrierCode: 'DHL',
    sampleHeaders: [
      'country', 'states_province', 'shipping_method', 'min_weight', 'max_weight', 
      'shipping_cost', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'
    ],
    description: 'Import DHL carrier pricing data. The carrier_code will be automatically set to "DHL".'
  },

  'china-post': {
    dataType: 'china-post',
    displayName: 'China Post Pricing',
    schema: CarrierPriceSchema.omit({ carrier_code: true }),
    arrayValidator: (data: unknown[]) => validateCarrierPriceArray(
      data.map((item: any) => ({ ...item, carrier_code: 'CP' }))
    ),
    filePath: path.join('storage', 'data', 'carriers', 'china-post-prices.json'),
    storageKeys: [
      { store: 'carriers', key: 'china-post' },
      { store: 'carriers', key: 'all' }
    ],
    requiresCarrierCodeInjection: true,
    carrierCode: 'CP',
    sampleHeaders: [
      'country', 'states_province', 'shipping_method', 'min_weight', 'max_weight', 
      'shipping_cost', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'
    ],
    description: 'Import China Post carrier pricing data. The carrier_code will be automatically set to "CP".'
  },

  '4px': {
    dataType: '4px',
    displayName: '4PX Pricing',
    schema: CarrierPriceSchema.omit({ carrier_code: true }),
    arrayValidator: (data: unknown[]) => validateCarrierPriceArray(
      data.map((item: any) => ({ ...item, carrier_code: '4PX' }))
    ),
    filePath: path.join('storage', 'data', 'carriers', '4px-prices.json'),
    storageKeys: [
      { store: 'carriers', key: '4px' },
      { store: 'carriers', key: 'all' }
    ],
    requiresCarrierCodeInjection: true,
    carrierCode: '4PX',
    sampleHeaders: [
      'country', 'states_province', 'shipping_method', 'min_weight', 'max_weight', 
      'shipping_cost', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'
    ],
    description: 'Import 4PX carrier pricing data. The carrier_code will be automatically set to "4PX".'
  },

  // Product configurations
  'products': {
    dataType: 'products',
    displayName: 'Product Database',
    schema: ProductSchema,
    arrayValidator: validateProductArray,
    filePath: path.join('storage', 'data', 'products', 'product-database.json'),
    storageKeys: [
      { store: 'products', key: 'database' }
    ],
    sampleHeaders: [
      'id', 'product_type', 'size', 'weight', 'cmb', 'air_bubble_bag_size', 
      'string_bag_size', 'qty_per_package', 'chinese_name', 'hs_code'
    ],
    description: 'Import product database with all product information including weights, dimensions, and packaging details.'
  },

  'values': {
    dataType: 'values',
    displayName: 'Product Values',
    schema: ProductValuesSchema,
    arrayValidator: validateProductValuesArray,
    filePath: path.join('storage', 'data', 'products', 'product-values.json'),
    storageKeys: [
      { store: 'product-values', key: 'values' }
    ],
    sampleHeaders: [
      'product_type', 'country_code', 'product_value', 'shipment_required_value'
    ],
    description: 'Import product values and shipment requirements by country.'
  },

  'extras': {
    dataType: 'extras',
    displayName: 'Package Extras',
    schema: PackageExtraItemSchema,
    arrayValidator: validatePackageExtraItemArray,
    filePath: path.join('storage', 'data', 'products', 'package-extras.json'),
    storageKeys: [
      { store: 'package-extras', key: 'extras' }
    ],
    sampleHeaders: [
      'product_type', 'size', 'weight'
    ],
    description: 'Import package extra items like air bubble bags and string bags.'
  },

  // Mapping configurations
  'aliases': {
    dataType: 'aliases',
    displayName: 'Seller Aliases',
    schema: SellerAliasSchema,
    arrayValidator: (data: unknown[]) => z.array(SellerAliasSchema).safeParse(data),
    filePath: path.join('storage', 'data', 'mappings', 'seller-aliases.json'),
    storageKeys: [
      { store: 'seller-aliases', key: 'aliases' }
    ],
    sampleHeaders: [
      'seller_name', 'seller_alias', 'has_package_insert'
    ],
    description: 'Import seller name aliases and package insert preferences.'
  },

  'colors': {
    dataType: 'colors',
    displayName: 'Color Codes',
    schema: ColorCodeSchema,
    arrayValidator: (data: unknown[]) => z.array(ColorCodeSchema).safeParse(data),
    filePath: path.join('storage', 'data', 'mappings', 'color-codes.json'),
    storageKeys: [
      { store: 'color-codes', key: 'codes' }
    ],
    sampleHeaders: [
      'color_name', 'color_code'
    ],
    description: 'Import color name to code mappings.'
  }
};

export function getImportConfig(dataType: ImportDataType): ImportConfig | undefined {
  return IMPORT_CONFIGS[dataType];
}

export function getCarrierImportConfigs(): ImportConfig[] {
  return [
    IMPORT_CONFIGS['sf-express'],
    IMPORT_CONFIGS['yun'],
    IMPORT_CONFIGS['dhl'],
    IMPORT_CONFIGS['china-post'],
    IMPORT_CONFIGS['4px']
  ];
}

export function getAllImportConfigs(): ImportConfig[] {
  return Object.values(IMPORT_CONFIGS);
}

export function getImportConfigsByCategory() {
  return {
    carriers: [
      IMPORT_CONFIGS['sf-express'],
      IMPORT_CONFIGS['yun'],
      IMPORT_CONFIGS['dhl'],
      IMPORT_CONFIGS['china-post'],
      IMPORT_CONFIGS['4px']
    ],
    products: [
      IMPORT_CONFIGS['products'],
      IMPORT_CONFIGS['values'],
      IMPORT_CONFIGS['extras']
    ],
    mappings: [
      IMPORT_CONFIGS['aliases'],
      IMPORT_CONFIGS['colors']
    ]
  };
}