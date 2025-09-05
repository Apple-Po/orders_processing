#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';

// Define the mapping of CSV files to JSON files
const FILE_MAPPINGS = {
  // Product databases
  'documentation/database/products_packages/Product database.tsv': 'storage/data/products/product-database.json',
  'documentation/database/products_packages/Product Values Database.tsv': 'storage/data/products/product-values.json',
  'documentation/database/products_packages/Package Extra Items Database.tsv': 'storage/data/products/package-extras.json',
  
  // Carrier databases
  'documentation/database/carriers/China Post Carrier Prices.csv': 'storage/data/carriers/china-post-prices.json',
  'documentation/database/carriers/DHL Carrier Prices.csv': 'storage/data/carriers/dhl-prices.json',
  'documentation/database/carriers/SF Express Carrier Prices.csv': 'storage/data/carriers/sf-express-prices.json',
  'documentation/database/carriers/YUN Carrier Prices.csv': 'storage/data/carriers/yun-prices.json',
  'documentation/database/carriers/4PX Carrier Prices.csv': 'storage/data/carriers/4px-prices.json',
  
  // Mappings
  'documentation/database/products_packages/Seller Code Mapping.tsv': 'storage/data/mappings/seller-aliases.json',
  
  // Templates
  'documentation/import_export/Dianxiaomi Upload Template.tsv': 'storage/data/templates/dianxiaomi-template.json',
  'documentation/import_export/od_sample_orders_export.csv': 'storage/data/templates/od-sample-orders.json'
};

interface MigrationResult {
  success: boolean;
  sourcePath: string;
  targetPath: string;
  recordCount: number;
  errors: string[];
}

/**
 * Ensure directory exists, create if not
 */
function ensureDirectoryExists(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Convert CSV/TSV file to JSON
 */
async function convertCsvToJson(sourcePath: string, targetPath: string): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    sourcePath,
    targetPath,
    recordCount: 0,
    errors: []
  };

  try {
    // Check if source file exists
    if (!fs.existsSync(sourcePath)) {
      result.errors.push(`Source file not found: ${sourcePath}`);
      return result;
    }

    // Read the CSV/TSV file
    const fileContent = fs.readFileSync(sourcePath, 'utf-8');
    
    // Parse CSV/TSV with auto-detection of delimiter
    const parseResult = Papa.parse(fileContent, {
      header: true,
      delimiter: 'auto',
      skipEmptyLines: true,
      transformHeader: (header) => {
        // Clean up headers (remove extra spaces, normalize)
        return header.trim().toLowerCase().replace(/\s+/g, '_');
      },
      transform: (value, header) => {
        // Transform values based on header
        const cleanValue = value.trim();
        const headerStr = String(header);
        
        // Handle boolean values
        if (cleanValue.toLowerCase() === 'true') return true;
        if (cleanValue.toLowerCase() === 'false') return false;
        
        // Handle null values
        if (cleanValue === '' || cleanValue.toLowerCase() === 'null') return null;
        
        // Handle numeric values for specific fields
        if (headerStr.includes('weight') || headerStr.includes('cost') || headerStr.includes('fee') || 
            headerStr.includes('value') || headerStr.includes('cmb') || headerStr.includes('quantity')) {
          const numValue = parseFloat(cleanValue);
          if (!isNaN(numValue)) return numValue;
        }
        
        // Handle integer values
        if (headerStr.includes('qty_per_package') || headerStr.includes('quantity')) {
          const intValue = parseInt(cleanValue, 10);
          if (!isNaN(intValue)) return intValue;
        }
        
        return cleanValue;
      }
    });

    // Check for parsing errors
    if (parseResult.errors.length > 0) {
      result.errors.push(...parseResult.errors.map(err => err.message));
      return result;
    }

    // Process the data based on file type
    let processedData = parseResult.data;
    
    // Special processing for different file types
    if (sourcePath.includes('Seller Code Mapping')) {
      // Transform TSV format to seller aliases JSON format
      processedData = processedData
        .filter((row: any) => row.Seller && row.Code) // Skip empty entries
        .map((row: any) => ({
          seller_name: row.Seller,
          seller_alias: row.Code,
          has_package_insert: false
        }));
      
      // Fix duplicate codes
      const codeMap = new Map<string, string[]>();
      processedData.forEach((item: any) => {
        const code = item.seller_alias.toUpperCase();
        if (!codeMap.has(code)) {
          codeMap.set(code, []);
        }
        codeMap.get(code)!.push(item.seller_name);
      });
      
      // Handle duplicates by generating new codes (with special exceptions)
      codeMap.forEach((sellers, code) => {
        if (sellers.length > 1) {
          // Special case: PPR and IFZ are the same seller, both should use "S"
          if (code === 'S' && sellers.includes('PPR') && sellers.includes('IFZ') && sellers.length === 2) {
            console.log(`✅ Special case: PPR and IFZ both use code "S" (same seller)`);
            return; // Skip duplicate resolution for this case
          }
          
          console.log(`⚠️ Duplicate code "${code}" found for sellers: ${sellers.join(', ')}`);
          // Keep first seller with original code, generate new codes for others
          for (let i = 1; i < sellers.length; i++) {
            const seller = sellers[i];
            const sellerData = processedData.find((item: any) => item.seller_name === seller) as any;
            if (sellerData) {
              // Generate alternative code based on seller name
              const sellerUpper = seller.toUpperCase();
              let newCode = sellerUpper.length >= 2 ? sellerUpper.substring(0, 2) : sellerUpper + 'X';
              
              // Ensure uniqueness
              const usedCodes = new Set(processedData.map((item: any) => item.seller_alias.toUpperCase()));
              let counter = 1;
              while (usedCodes.has(newCode.toUpperCase())) {
                newCode = sellerUpper[0] + counter.toString();
                counter++;
              }
              
              sellerData.seller_alias = newCode;
              console.log(`  → Changed ${seller} from "${code}" to "${newCode}"`);
            }
          }
        }
      });
    } else if (sourcePath.includes('Product database')) {
      processedData = processedData.map((row: any) => ({
        ...row,
        id: `${row.product_type}${row.size}`, // Create unique ID
        // Handle special fields
        string_bag_size: row.string_bag_size === 'null' ? null : row.string_bag_size,
        air_bubble_bag_size: row.air_bubble_bag_size || 'small'
      }));
    }
    
    if (sourcePath.includes('Carrier Prices')) {
      processedData = processedData.map((row: any) => ({
        ...row,
        // Convert TRUE/FALSE strings to boolean for po_box
        po_box: row.po_box === 'TRUE' || row.po_box === true,
        // Ensure numeric fields are properly converted
        min_weight: parseFloat(row.min_weight) || 0,
        max_weight: parseFloat(row.max_weight) || 0,
        shipping_cost: parseFloat(row.shipping_cost) || 0,
        dealing_fee: row.dealing_fee ? parseFloat(row.dealing_fee) : undefined,
        extra_fee: row.extra_fee ? parseFloat(row.extra_fee) : undefined
      }));
    }

    // Ensure target directory exists
    ensureDirectoryExists(targetPath);

    // Write JSON file
    fs.writeFileSync(targetPath, JSON.stringify(processedData, null, 2));

    result.success = true;
    result.recordCount = processedData.length;
    
  } catch (error) {
    result.errors.push(`Migration failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  return result;
}

/**
 * Main migration function
 */
async function runMigration(): Promise<void> {
  console.log('🚀 Starting CSV/TSV to JSON migration...\n');
  
  const results: MigrationResult[] = [];
  
  // Process each file mapping
  for (const [sourcePath, targetPath] of Object.entries(FILE_MAPPINGS)) {
    console.log(`📄 Processing: ${sourcePath}`);
    
    const result = await convertCsvToJson(sourcePath, targetPath);
    results.push(result);
    
    if (result.success) {
      console.log(`✅ Success: ${result.recordCount} records → ${targetPath}`);
    } else {
      console.log(`❌ Failed: ${sourcePath}`);
      result.errors.forEach(error => console.log(`   Error: ${error}`));
    }
    console.log('');
  }
  
  // Summary
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  const totalRecords = results.reduce((sum, r) => sum + r.recordCount, 0);
  
  console.log('📊 Migration Summary:');
  console.log(`   ✅ Successful: ${successful} files`);
  console.log(`   ❌ Failed: ${failed} files`);
  console.log(`   📝 Total records: ${totalRecords}`);
  
  if (failed > 0) {
    console.log('\n❌ Failed files:');
    results.filter(r => !r.success).forEach(result => {
      console.log(`   - ${result.sourcePath}`);
      result.errors.forEach(error => console.log(`     Error: ${error}`));
    });
  }
  
  console.log('\n🎉 Migration complete!');
}

/**
 * Create default mappings if they don't exist
 */
function createDefaultMappings(): void {
  const mappingsDir = 'storage/data/mappings';
  
  if (!fs.existsSync(mappingsDir)) {
    fs.mkdirSync(mappingsDir, { recursive: true });
  }
  
  // Create seller aliases mapping
  const sellerAliases = [
    { seller_name: 'OFS', seller_alias: 'OF', has_package_insert: false },
    { seller_name: 'RAW', seller_alias: 'RW', has_package_insert: false },
    { seller_name: 'LLA', seller_alias: 'LA', has_package_insert: false },
    { seller_name: 'SKT', seller_alias: 'SK', has_package_insert: false }
  ];
  
  fs.writeFileSync(
    path.join(mappingsDir, 'seller-aliases.json'),
    JSON.stringify(sellerAliases, null, 2)
  );
  
  // Create color codes mapping
  const colorCodes = [
    { color_name: 'Black', color_code: 'B' },
    { color_name: 'White', color_code: 'W' },
    { color_name: 'Black Sole', color_code: 'B' },
    { color_name: 'White Sole', color_code: 'W' }
  ];
  
  fs.writeFileSync(
    path.join(mappingsDir, 'color-codes.json'),
    JSON.stringify(colorCodes, null, 2)
  );
  
  console.log('✅ Created default mapping files');
}

/**
 * Create rules directory and files
 */
function createDefaultRules(): void {
  const rulesDir = 'storage/data/rules';
  
  if (!fs.existsSync(rulesDir)) {
    fs.mkdirSync(rulesDir, { recursive: true });
  }
  
  // Create special rules file
  const specialRules = [
    {
      id: 'address_char_limit',
      name: 'Address Character Limit',
      description: '30 character limit for each address line',
      active: true,
      type: 'address_formatting'
    },
    {
      id: 'contact_substitution',
      name: 'Contact Number Substitution',
      description: 'Use Derrick\'s number (18305944019) if contact missing',
      active: true,
      type: 'contact_handling'
    },
    {
      id: 'dhl_surcharge',
      name: 'DHL Surcharge',
      description: 'Apply surcharge percentage to DHL shipments',
      active: true,
      type: 'pricing'
    }
  ];
  
  fs.writeFileSync(
    path.join(rulesDir, 'special-rules.json'),
    JSON.stringify(specialRules, null, 2)
  );
  
  console.log('✅ Created default rules files');
}

// Run the migration if this file is executed directly
if (require.main === module) {
  runMigration()
    .then(() => {
      createDefaultMappings();
      createDefaultRules();
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

export { runMigration, convertCsvToJson }; 