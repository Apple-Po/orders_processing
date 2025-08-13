import Papa from 'papaparse';

export interface FileTypeDetectionResult {
  fileType: DataFileType;
  confidence: number;
  reason: string;
  headers: string[];
  sampleData: Record<string, any>[];
  hasValidStructure: boolean;
  suggestedActions?: string[];
  warnings?: string[];
}

export type DataFileType = 
  | 'carrier-prices' 
  | 'product-database' 
  | 'product-values' 
  | 'package-extras'
  | 'unknown';

export interface DataTypePattern {
  type: DataFileType;
  requiredHeaders: string[];
  optionalHeaders?: string[];
  identifyingHeaders: string[];
  fileNamePatterns?: RegExp[];
  dataValidation?: (data: any[]) => boolean;
}

// Define patterns for each data type
const DATA_TYPE_PATTERNS: DataTypePattern[] = [
  {
    type: 'carrier-prices',
    requiredHeaders: ['country', 'shipping_method', 'min_weight', 'max_weight', 'shipping_cost'],
    optionalHeaders: ['states_province', 'dealing_fee', 'extra_fee', 'po_box', 'district', 'postal_code', 'note_json'],
    identifyingHeaders: ['shipping_cost', 'min_weight', 'max_weight'],
    fileNamePatterns: [/carrier.*prices?/i, /dhl/i, /sf.*express/i, /china.*post/i, /yun/i, /4px/i],
    dataValidation: (data) => data.every(row => 
      typeof row.shipping_cost === 'number' && 
      typeof row.min_weight === 'number' && 
      typeof row.max_weight === 'number'
    )
  },
  {
    type: 'product-database',
    requiredHeaders: ['product_type', 'size', 'weight', 'cmb'],
    optionalHeaders: ['air_bubble_bag_size', 'string_bag_size', 'qty_per_package', 'chinese_name', 'hs_code'],
    identifyingHeaders: ['product_type', 'size', 'weight', 'cmb'],
    fileNamePatterns: [/product.*database/i, /products?/i],
    dataValidation: (data) => data.every(row => 
      row.product_type && 
      typeof row.weight === 'number' && 
      typeof row.cmb === 'number'
    )
  },
  {
    type: 'product-values',
    requiredHeaders: ['product_type', 'country_code', 'product_value'],
    optionalHeaders: ['shipment_required_value'],
    identifyingHeaders: ['product_value', 'country_code'],
    fileNamePatterns: [/product.*values?/i, /values?.*database/i],
    dataValidation: (data) => data.every(row => 
      row.product_type && 
      row.country_code && 
      typeof row.product_value === 'number'
    )
  },
  {
    type: 'package-extras',
    requiredHeaders: ['product_type', 'weight'],
    optionalHeaders: ['size'],
    identifyingHeaders: ['product_type', 'weight'],
    fileNamePatterns: [/package.*extra/i, /extra.*items?/i],
    dataValidation: (data) => data.every(row => 
      row.product_type && 
      typeof row.weight === 'number'
    )
  }
];

/**
 * Detect the type of data file based on headers and content
 */
export async function detectFileType(
  file: File,
  maxSampleRows: number = 10
): Promise<FileTypeDetectionResult> {
  try {
    // Read file content
    const text = await file.text();
    
    // Parse CSV/TSV with Papa Parse
    const parseResult = Papa.parse(text, {
      header: true,
      delimiter: 'auto',
      skipEmptyLines: true,
      preview: maxSampleRows + 1, // +1 for header
      transformHeader: (header) => {
        // Normalize headers to match our patterns
        return header.trim().toLowerCase().replace(/\s+/g, '_');
      },
      transform: (value, header) => {
        const cleanValue = value.trim();
        const headerStr = String(header);
        
        // Handle boolean values
        if (cleanValue.toLowerCase() === 'true' || cleanValue.toLowerCase() === 'false') {
          return cleanValue.toLowerCase() === 'true';
        }
        
        // Handle null values
        if (cleanValue === '' || cleanValue.toLowerCase() === 'null') return null;
        
        // Handle numeric values for specific fields
        if (headerStr.includes('weight') || headerStr.includes('cost') || headerStr.includes('fee') || 
            headerStr.includes('value') || headerStr.includes('cmb') || headerStr.includes('quantity')) {
          const numValue = parseFloat(cleanValue);
          if (!isNaN(numValue)) return numValue;
        }
        
        return cleanValue;
      }
    });

    if (parseResult.errors.length > 0) {
      return {
        fileType: 'unknown',
        confidence: 0,
        reason: `Parse error: ${parseResult.errors[0].message}`,
        headers: [],
        sampleData: [],
        hasValidStructure: false,
        warnings: parseResult.errors.map(err => err.message)
      };
    }

    const headers = parseResult.meta.fields || [];
    const sampleData = parseResult.data as Record<string, any>[];

    if (headers.length === 0 || sampleData.length === 0) {
      return {
        fileType: 'unknown',
        confidence: 0,
        reason: 'No headers or data found',
        headers,
        sampleData,
        hasValidStructure: false
      };
    }

    // Try to match against known patterns
    const matches = DATA_TYPE_PATTERNS.map(pattern => ({
      pattern,
      score: calculatePatternMatch(file.name, headers, sampleData, pattern)
    })).sort((a, b) => b.score - a.score);

    const bestMatch = matches[0];
    
    if (bestMatch.score > 0.5) {
      const warnings: string[] = [];
      const suggestedActions: string[] = [];

      // Check for missing optional headers
      const missingOptional = bestMatch.pattern.optionalHeaders?.filter(
        header => !headers.includes(header)
      );
      
      if (missingOptional && missingOptional.length > 0) {
        warnings.push(`Missing optional columns: ${missingOptional.join(', ')}`);
      }

      // Suggest carrier detection for carrier files
      if (bestMatch.pattern.type === 'carrier-prices') {
        const detectedCarrier = detectCarrierFromFileName(file.name);
        if (detectedCarrier) {
          suggestedActions.push(`Detected carrier: ${detectedCarrier}`);
        }
      }

      return {
        fileType: bestMatch.pattern.type,
        confidence: bestMatch.score,
        reason: generateMatchReason(bestMatch.pattern, headers, file.name),
        headers,
        sampleData,
        hasValidStructure: true,
        suggestedActions,
        warnings
      };
    }

    return {
      fileType: 'unknown',
      confidence: bestMatch.score,
      reason: 'File structure does not match any known data types',
      headers,
      sampleData,
      hasValidStructure: false,
      suggestedActions: ['Please verify the file format and column headers']
    };

  } catch (error) {
    return {
      fileType: 'unknown',
      confidence: 0,
      reason: `Error processing file: ${error instanceof Error ? error.message : String(error)}`,
      headers: [],
      sampleData: [],
      hasValidStructure: false
    };
  }
}

/**
 * Calculate how well a file matches a data type pattern
 */
function calculatePatternMatch(
  fileName: string,
  headers: string[],
  sampleData: Record<string, any>[],
  pattern: DataTypePattern
): number {
  let score = 0;
  const weights = {
    requiredHeaders: 0.4,
    identifyingHeaders: 0.3,
    fileName: 0.2,
    dataValidation: 0.1
  };

  // Check required headers
  const hasAllRequired = pattern.requiredHeaders.every(header => headers.includes(header));
  if (hasAllRequired) {
    score += weights.requiredHeaders;
  } else {
    // Partial credit for some required headers
    const requiredMatches = pattern.requiredHeaders.filter(header => headers.includes(header)).length;
    score += (requiredMatches / pattern.requiredHeaders.length) * weights.requiredHeaders * 0.5;
  }

  // Check identifying headers (these are the most distinctive)
  const identifyingMatches = pattern.identifyingHeaders.filter(header => headers.includes(header)).length;
  score += (identifyingMatches / pattern.identifyingHeaders.length) * weights.identifyingHeaders;

  // Check file name patterns
  if (pattern.fileNamePatterns) {
    const fileNameMatches = pattern.fileNamePatterns.some(regex => regex.test(fileName));
    if (fileNameMatches) {
      score += weights.fileName;
    }
  }

  // Data validation
  if (hasAllRequired && pattern.dataValidation && sampleData.length > 0) {
    try {
      if (pattern.dataValidation(sampleData)) {
        score += weights.dataValidation;
      }
    } catch {
      // Validation failed, no points
    }
  }

  return Math.min(score, 1.0);
}

/**
 * Generate a human-readable reason for the match
 */
function generateMatchReason(pattern: DataTypePattern, headers: string[], fileName: string): string {
  const reasons: string[] = [];

  // Header matches
  const requiredMatches = pattern.requiredHeaders.filter(header => headers.includes(header));
  if (requiredMatches.length > 0) {
    reasons.push(`Found ${requiredMatches.length}/${pattern.requiredHeaders.length} required headers`);
  }

  // File name match
  if (pattern.fileNamePatterns?.some(regex => regex.test(fileName))) {
    reasons.push('File name matches expected pattern');
  }

  // Identifying headers
  const identifyingMatches = pattern.identifyingHeaders.filter(header => headers.includes(header));
  if (identifyingMatches.length > 0) {
    reasons.push(`Contains key columns: ${identifyingMatches.join(', ')}`);
  }

  return reasons.join('; ') || 'Pattern match based on file structure';
}

/**
 * Detect carrier from file name
 */
function detectCarrierFromFileName(fileName: string): string | null {
  const carrierPatterns = [
    { pattern: /dhl/i, name: 'DHL' },
    { pattern: /sf.*express/i, name: 'SF Express' },
    { pattern: /china.*post/i, name: 'China Post' },
    { pattern: /yun/i, name: 'YUN Express' },
    { pattern: /4px/i, name: '4PX' }
  ];

  for (const carrier of carrierPatterns) {
    if (carrier.pattern.test(fileName)) {
      return carrier.name;
    }
  }

  return null;
}

/**
 * Get suggested target path for a detected file type
 */
export function getSuggestedTargetPath(fileType: DataFileType, fileName: string): string {
  const baseName = fileName.replace(/\.[^/.]+$/, '').toLowerCase();
  
  switch (fileType) {
    case 'carrier-prices': {
      const carrier = detectCarrierFromFileName(fileName);
      if (carrier) {
        const carrierCode = carrier.toLowerCase().replace(/\s+/g, '-');
        return `storage/data/carriers/${carrierCode}-prices.json`;
      }
      return `storage/data/carriers/${baseName}-prices.json`;
    }
    case 'product-database':
      return 'storage/data/products/product-database.json';
    case 'product-values':
      return 'storage/data/products/product-values.json';
    case 'package-extras':
      return 'storage/data/products/package-extras.json';
    default:
      return `storage/data/misc/${baseName}.json`;
  }
}

/**
 * Validate file type manually (for user override)
 */
export function validateFileType(
  headers: string[],
  sampleData: Record<string, any>[],
  targetType: DataFileType
): { isValid: boolean; errors: string[] } {
  const pattern = DATA_TYPE_PATTERNS.find(p => p.type === targetType);
  
  if (!pattern) {
    return { isValid: false, errors: ['Unknown data type'] };
  }

  const errors: string[] = [];

  // Check required headers
  const missingRequired = pattern.requiredHeaders.filter(header => !headers.includes(header));
  if (missingRequired.length > 0) {
    errors.push(`Missing required columns: ${missingRequired.join(', ')}`);
  }

  // Data validation
  if (pattern.dataValidation && sampleData.length > 0) {
    try {
      if (!pattern.dataValidation(sampleData)) {
        errors.push('Data validation failed - check data types and values');
      }
    } catch (error) {
      errors.push(`Data validation error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}