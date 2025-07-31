import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const dataPath = path.join(process.cwd(), 'storage/data');
    
    // Load all mapping-related data files
    const [sellerAliases, colorCodes, productTypeMappings, packageExtrasMappings] = await Promise.all([
      fs.readFile(path.join(dataPath, 'mappings/seller-aliases.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'mappings/color-codes.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'mappings/product-type-mappings.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'mappings/package-extras-mappings.json'), 'utf8')
    ]);

    return NextResponse.json({
      sellerAliases: JSON.parse(sellerAliases),
      colorCodes: JSON.parse(colorCodes),
      productTypeMappings: JSON.parse(productTypeMappings),
      packageExtrasMappings: JSON.parse(packageExtrasMappings)
    });
  } catch (error) {
    console.error('Error loading mapping data:', error);
    return NextResponse.json(
      { error: 'Failed to load mapping data' },
      { status: 500 }
    );
  }
} 