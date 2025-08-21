import { z } from 'zod';

// ===== PRODUCT DATABASE SCHEMAS =====

export const ProductSchema = z.object({
  id: z.string(), // Combined product_type + size (e.g., "Activesneakers36")
  product_type: z.string().min(1),
  size: z.union([z.string(), z.number()]).transform(val => String(val)), // Can be string or number
  weight: z.number().positive(),
  cmb: z.number().positive().nullable(),
  air_bubble_bag_size: z.enum(['small', 'medium', 'large']).nullable(),
  string_bag_size: z.enum(['small', 'medium']).nullable(),
  qty_per_package: z.number().int().positive(),
  chinese_name: z.string().min(1),
  hs_code: z.string().min(1)
});

export const ProductValuesSchema = z.object({
  product_type: z.string().min(1),
  country_code: z.string().min(1),
  product_value: z.number().positive(),
  shipment_required_value: z.number().nonnegative()
});

export const PackageExtraItemSchema = z.object({
  product_type: z.string().min(1),
  size: z.string().nullable(),
  weight: z.number().positive()
});

// ===== CARRIER DATABASE SCHEMAS =====

export const CarrierPriceSchema = z.object({
  carrier_code: z.string().min(1), // Added carrier code (DHL, SF, CP, YUN)
  country: z.string().min(2).max(2), // ISO country code
  states_province: z.string().nullable().optional(),
  shipping_method: z.string().min(1),
  min_weight: z.number().nonnegative(),
  max_weight: z.number().positive(),
  shipping_cost: z.number().nonnegative(),
  dealing_fee: z.number().nonnegative().nullable().optional(),
  extra_fee: z.number().nonnegative().nullable().optional(),
  po_box: z.string().optional(), // Changed to string to match JSON (TRUE/FALSE)
  district: z.union([z.string(), z.number()]).nullable().optional(),
  postal_code: z.string().nullable().optional(),
  note_json: z.string().nullable().optional()
});

// ===== MAPPING SCHEMAS =====

export const SellerAliasSchema = z.object({
  seller_name: z.string().min(1),
  seller_alias: z.string(), // Allow empty string for special cases like YWV
  has_package_insert: z.boolean().default(false)
});

export const ColorCodeSchema = z.object({
  color_name: z.string().min(1),
  color_code: z.string().min(1).max(3)
});

// ===== ORDER PROCESSING SCHEMAS =====

export const OrderDataSchema = z.object({
  supplier: z.string().min(1),
  seller: z.string().min(1),
  order_number: z.string().min(1),
  product_type: z.string().min(1),
  eu_size: z.string().min(1),
  color: z.string().min(1),
  quantity: z.number().int().positive(),
  shipping_method: z.enum(['Express', 'Standard']),
  shipping_address_1: z.string().min(1),
  shipping_address_2: z.string().optional(),
  shipping_city: z.string().min(1),
  shipping_state: z.string().optional(),
  shipping_postal_code: z.string().min(1),
  shipping_country: z.string().min(2).max(2),
  shipping_phone: z.string().optional(),
  email_address: z.string().optional()
});

export const ProcessedOrderSchema = z.object({
  id: z.string(),
  original_order: OrderDataSchema,
  p_order_number: z.string().optional(),
  package_weight: z.number().positive(),
  package_value: z.number().positive(),
  carrier: z.string().min(1),
  shipping_cost: z.number().nonnegative(),
  processed_at: z.date(),
  status: z.enum(['success', 'failed']),
  error_message: z.string().optional()
});

// ===== USER SETTINGS SCHEMAS =====

export const UserSettingsSchema = z.object({
  package_split_threshold: z.number().min(0).max(100).default(20),
  dhl_surcharge_percentage: z.number().min(0).max(100).default(0),
  default_contact_number: z.string().default('18305944019'),
  processing_date_preference: z.enum(['yesterday', 'today', 'tomorrow']).default('today'),
  export_preferences: z.object({
    include_failed_orders: z.boolean().default(true),
    auto_download_reports: z.boolean().default(false)
  }).default({
    include_failed_orders: true,
    auto_download_reports: false
  }),
  hs_code_formats: z.object({
    DHL: z.object({
      format_pattern: z.string().default('XXXX.XX.XX'),
      separator: z.string().default('.'),
      total_digits: z.number().default(8)
    }),
    YUN: z.object({
      format_pattern: z.string().default('XXXXXXXX'),
      separator: z.string().default(''),
      total_digits: z.number().default(8)
    }),
    'SF Express': z.object({
      format_pattern: z.string().default('XXXX-XX-XX'),
      separator: z.string().default('-'),
      total_digits: z.number().default(8)
    }),
    'China Post': z.object({
      format_pattern: z.string().default('XXXXXXXX'),
      separator: z.string().default(''),
      total_digits: z.number().default(8)
    }),
    default: z.object({
      format_pattern: z.string().default('XXXX.XX.XX'),
      separator: z.string().default('.'),
      total_digits: z.number().default(8)
    })
  }).default({
    DHL: {
      format_pattern: 'XXXX.XX.XX',
      separator: '.',
      total_digits: 8
    },
    YUN: {
      format_pattern: 'XXXXXXXX',
      separator: '',
      total_digits: 8
    },
    'SF Express': {
      format_pattern: 'XXXX-XX-XX',
      separator: '-',
      total_digits: 8
    },
    'China Post': {
      format_pattern: 'XXXXXXXX',
      separator: '',
      total_digits: 8
    },
    default: {
      format_pattern: 'XXXX.XX.XX',
      separator: '.',
      total_digits: 8
    }
  }),
  carrier_preferences: z.object({
    enabled_carriers: z.object({
      'china-post': z.boolean().default(true),
      'dhl': z.boolean().default(true),
      'sf-express': z.boolean().default(true),
      'yun': z.boolean().default(true),
      '4px': z.boolean().default(true)
    }).default({
      'china-post': true,
      'dhl': true,
      'sf-express': true,
      'yun': true,
      '4px': true
    })
  }).default({
    enabled_carriers: {
      'china-post': true,
      'dhl': true,
      'sf-express': true,
      'yun': true,
      '4px': true
    }
  })
});


// ===== EXPORT SCHEMAS =====

export const DianxiaomiExportSchema = z.object({
  order_number: z.string().min(1),
  store_account: z.string().default(''),
  sku: z.string().min(1), // P.Order#
  attributes: z.string().default(''),
  quantity: z.number().int().positive().default(1),
  unit_price: z.number().positive(),
  total_shipping_cost: z.string().default(''),
  currency: z.string().default('USD'),
  buyer_specified_logistics: z.string().min(1), // Carrier code
  shipping_warehouse: z.string().default('默认仓库'),
  chinese_customs_name: z.string().min(1),
  english_customs_name: z.string().min(1),
  declared_value: z.number().positive(),
  declared_weight: z.number().positive(), // in grams
  hs_code: z.string().min(1),
  seller_tax_number: z.string().optional() // IOSS for EU
});

// ===== VALIDATION HELPERS =====

export const validateProduct = (data: unknown) => {
  return ProductSchema.safeParse(data);
};

export const validateProductValues = (data: unknown) => {
  return ProductValuesSchema.safeParse(data);
};

export const validatePackageExtraItem = (data: unknown) => {
  return PackageExtraItemSchema.safeParse(data);
};

export const validateCarrierPrice = (data: unknown) => {
  return CarrierPriceSchema.safeParse(data);
};

export const validateSellerAlias = (data: unknown) => {
  return SellerAliasSchema.safeParse(data);
};

export const validateColorCode = (data: unknown) => {
  return ColorCodeSchema.safeParse(data);
};

export const validateOrderData = (data: unknown) => {
  return OrderDataSchema.safeParse(data);
};

export const validateProcessedOrder = (data: unknown) => {
  return ProcessedOrderSchema.safeParse(data);
};

export const validateUserSettings = (data: unknown) => {
  return UserSettingsSchema.safeParse(data);
};

export const validateDianxiaomiExport = (data: unknown) => {
  return DianxiaomiExportSchema.safeParse(data);
};


// ===== ARRAY VALIDATION HELPERS =====

export const validateProductArray = (data: unknown[]) => {
  return z.array(ProductSchema).safeParse(data);
};

export const validateProductValuesArray = (data: unknown[]) => {
  return z.array(ProductValuesSchema).safeParse(data);
};

export const validatePackageExtraItemArray = (data: unknown[]) => {
  return z.array(PackageExtraItemSchema).safeParse(data);
};

export const validateCarrierPriceArray = (data: unknown[]) => {
  return z.array(CarrierPriceSchema).safeParse(data);
};

export const validateOrderDataArray = (data: unknown[]) => {
  return z.array(OrderDataSchema).safeParse(data);
};

export const validateProcessedOrderArray = (data: unknown[]) => {
  return z.array(ProcessedOrderSchema).safeParse(data);
};

// ===== TYPE EXPORTS =====

export type Product = z.infer<typeof ProductSchema>;
export type ProductValues = z.infer<typeof ProductValuesSchema>;
export type PackageExtraItem = z.infer<typeof PackageExtraItemSchema>;
export type CarrierPrice = z.infer<typeof CarrierPriceSchema>;
export type SellerAlias = z.infer<typeof SellerAliasSchema>;
export type ColorCode = z.infer<typeof ColorCodeSchema>;
export type OrderData = z.infer<typeof OrderDataSchema>;
export type ProcessedOrder = z.infer<typeof ProcessedOrderSchema>;
export type UserSettings = z.infer<typeof UserSettingsSchema>;
export type DianxiaomiExport = z.infer<typeof DianxiaomiExportSchema>; 