import { NextRequest, NextResponse } from 'next/server';
import { getImportConfig, getImportConfigsByCategory, type ImportDataType } from './configs';
import { parseCSV } from '@/lib/utils/csv-utils';
import { validateFileUpload, sanitizeFilePath, logSecurityEvent } from '@/lib/auth/api-middleware';
import { getToken } from 'next-auth/jwt';
import fs from 'fs/promises';
import path from 'path';

interface ImportValidationError {
  row: number;
  field: string;
  value: any;
  message: string;
}

interface ImportResponse {
  success: boolean;
  message: string;
  totalRows?: number;
  validRows?: number;
  invalidRows?: number;
  errors?: ImportValidationError[];
  warnings?: string[];
  previewData?: any[];
}

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized - Authentication required' },
        { status: 401 }
      );
    }
    
    // Admin check
    if (token.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const dataType = formData.get('dataType') as ImportDataType;
    const preview = formData.get('preview') === 'true';

    if (!file) {
      logSecurityEvent('FILE_UPLOAD_NO_FILE', { dataType }, request);
      return NextResponse.json({
        success: false,
        message: 'No file provided'
      }, { status: 400 });
    }

    // Validate file upload
    const fileValidation = await validateFileUpload(file);
    if (!fileValidation.valid) {
      logSecurityEvent('FILE_UPLOAD_INVALID', { 
        fileName: file.name, 
        fileSize: file.size, 
        fileType: file.type, 
        error: fileValidation.error 
      }, request);
      return NextResponse.json({
        success: false,
        message: fileValidation.error
      }, { status: 400 });
    }

    if (!dataType) {
      return NextResponse.json({
        success: false,
        message: 'No data type specified'
      }, { status: 400 });
    }

    const config = getImportConfig(dataType);
    if (!config) {
      return NextResponse.json({
        success: false,
        message: `Invalid data type: ${dataType}`
      }, { status: 400 });
    }

    // Read and parse CSV file
    const csvText = await file.text();
    const parseResult = parseCSV(csvText);

    if (parseResult.errors.length > 0) {
      return NextResponse.json({
        success: false,
        message: 'CSV parsing failed',
        errors: parseResult.errors.map((error, index) => ({
          row: index,
          field: 'file',
          value: null,
          message: error
        }))
      }, { status: 400 });
    }

    // Transform and validate data
    let transformedData = parseResult.data;
    
    // Inject carrier code if required
    if (config.requiresCarrierCodeInjection && config.carrierCode) {
      transformedData = transformedData.map(row => {
        // Ensure row is an object before spreading
        if (row && typeof row === 'object' && !Array.isArray(row)) {
          return {
            ...row,
            carrier_code: config.carrierCode
          };
        }
        return row;
      });
    }

    // Convert string values to appropriate types
    transformedData = transformedData.map((row, index) => {
      const transformedRow: any = {};
      
      for (const [key, value] of Object.entries(row as Record<string, any>)) {
        let transformedValue = value;
        
        // Convert empty strings to null
        if (value === '' || value === undefined) {
          transformedValue = null;
        }
        // Convert numeric strings to numbers
        else if (typeof value === 'string' && !isNaN(Number(value)) && value.trim() !== '') {
          transformedValue = Number(value);
        }
        // Convert boolean strings, but not for country/states_province fields
        else if (typeof value === 'string' && !['country', 'states_province'].includes(key)) {
          const lowerValue = value.toLowerCase();
          if (lowerValue === 'true' || lowerValue === 'yes' || lowerValue === '1') {
            // Keep po_box as string to match schema
            transformedValue = key === 'po_box' ? 'true' : true;
          } else if (lowerValue === 'false' || lowerValue === 'no' || lowerValue === '0') {
            // Keep po_box as string to match schema
            transformedValue = key === 'po_box' ? 'false' : false;
          }
        }
        
        transformedRow[key] = transformedValue;
      }
      
      return transformedRow;
    });

    // Validate data using the config's array validator
    const validationResult = config.arrayValidator(transformedData);

    if (!validationResult.success) {
      const errors: ImportValidationError[] = [];
      
      if (validationResult.error?.issues) {
        for (const issue of validationResult.error.issues) {
          const pathParts = issue.path;
          const rowIndex = typeof pathParts[0] === 'number' ? pathParts[0] : 0;
          const fieldName = pathParts[1] as string || 'unknown';
          
          errors.push({
            row: rowIndex + 1, // 1-based row numbers for user display
            field: fieldName,
            value: (transformedData[rowIndex] as Record<string, any>)?.[fieldName],
            message: issue.message
          });
        }
      }

      return NextResponse.json({
        success: false,
        message: 'Data validation failed',
        totalRows: transformedData.length,
        validRows: 0,
        invalidRows: transformedData.length,
        errors,
        previewData: transformedData.slice(0, 5) // Show first 5 rows for debugging
      }, { status: 400 });
    }

    const validData = validationResult.data;

    // If this is just a preview request, return the validated data
    if (preview) {
      return NextResponse.json({
        success: true,
        message: 'Data validation successful',
        totalRows: validData.length,
        validRows: validData.length,
        invalidRows: 0,
        warnings: parseResult.warnings,
        previewData: validData.slice(0, 10) // Show first 10 rows for preview
      });
    }

    // Create backup of existing data with sanitized path
    const sanitizedConfigPath = sanitizeFilePath(config.filePath);
    const filePath = path.join(process.cwd(), sanitizedConfigPath);
    
    // Ensure the file path is within the expected directory
    const allowedBasePath = path.join(process.cwd(), 'storage', 'data');
    const resolvedPath = path.resolve(filePath);
    if (!resolvedPath.startsWith(allowedBasePath)) {
      logSecurityEvent('PATH_TRAVERSAL_ATTEMPT', { 
        configPath: config.filePath, 
        resolvedPath 
      }, request);
      return NextResponse.json({
        success: false,
        message: 'Invalid file path'
      }, { status: 400 });
    }
    let existingData: any = null;
    
    try {
      const existingContent = await fs.readFile(filePath, 'utf8');
      existingData = JSON.parse(existingContent);
    } catch (error) {
      // File doesn't exist or is invalid, which is fine for new data
      console.log(`No existing data found at ${filePath}, creating new file`);
    }

    // Write new data to file
    try {
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      
      // Write the new data
      await fs.writeFile(filePath, JSON.stringify(validData, null, 2));
      
      // For carrier data, we need to regenerate the "all" carriers file
      if (config.dataType.endsWith('-express') || ['yun', 'dhl', 'china-post', '4px'].includes(config.dataType)) {
        await regenerateAllCarriersFile();
      }

      // Log successful import
      logSecurityEvent('DATA_IMPORT_SUCCESS', {
        dataType,
        recordCount: validData.length,
        userId: token.sub
      }, request);

      return NextResponse.json({
        success: true,
        message: `Successfully imported ${validData.length} records`,
        totalRows: validData.length,
        validRows: validData.length,
        invalidRows: 0,
        warnings: parseResult.warnings
      });

    } catch (writeError) {
      // Restore backup if write failed
      if (existingData) {
        try {
          await fs.writeFile(filePath, JSON.stringify(existingData, null, 2));
        } catch (restoreError) {
          console.error('Failed to restore backup:', restoreError);
        }
      }
      
      console.error('Failed to write import data:', writeError);
      return NextResponse.json({
        success: false,
        message: 'Failed to save imported data'
      }, { status: 500 });
    }

  } catch (error) {
    console.error('Import API error:', error);
    logSecurityEvent('IMPORT_API_ERROR', { error: String(error) }, request);
    return NextResponse.json({
      success: false,
      message: 'Internal server error during import'
    }, { status: 500 });
  }
}

// Helper function to regenerate the combined carriers file
async function regenerateAllCarriersFile() {
  try {
    const carriersDir = path.join(process.cwd(), 'storage', 'data', 'carriers');
    const allCarriersPath = path.join(carriersDir, 'all-carriers.json');
    
    const carrierFiles = ['china-post-prices.json', 'dhl-prices.json', 'sf-express-prices.json', 'yun-prices.json', '4px-prices.json'];
    const carrierCodes = ['CP', 'DHL', 'SF', 'YUN', '4PX'];
    
    const allCarriers: any[] = [];
    
    for (let i = 0; i < carrierFiles.length; i++) {
      const filePath = path.join(carriersDir, carrierFiles[i]);
      try {
        const content = await fs.readFile(filePath, 'utf8');
        const data = JSON.parse(content);
        
        // Add carrier code to each record
        const dataWithCode = data.map((item: any) => ({
          ...item,
          carrier_code: carrierCodes[i]
        }));
        
        allCarriers.push(...dataWithCode);
      } catch (error) {
        console.warn(`Could not read carrier file ${carrierFiles[i]}:`, error);
      }
    }
    
    // Write the combined file
    await fs.writeFile(allCarriersPath, JSON.stringify(allCarriers, null, 2));
    console.log(`Regenerated all-carriers.json with ${allCarriers.length} records`);
    
  } catch (error) {
    console.error('Failed to regenerate all carriers file:', error);
  }
}

// GET endpoint to retrieve import configurations
export async function GET(request: NextRequest) {
  try {
    // Authentication check
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized - Authentication required' },
        { status: 401 }
      );
    }
    
    // Admin check
    if (token.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }
    const configs = getImportConfigsByCategory();
    
    return NextResponse.json({
      success: true,
      configs
    });
  } catch (error) {
    console.error('Failed to get import configs:', error);
    return NextResponse.json({
      success: false,
      message: 'Failed to retrieve import configurations'
    }, { status: 500 });
  }
}