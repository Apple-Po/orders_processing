import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const dataPath = path.join(process.cwd(), 'storage/data');
    
    // Load all product-related data files
    const [productDatabase, productValues, packageExtras] = await Promise.all([
      fs.readFile(path.join(dataPath, 'products/product-database.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'products/product-values.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'products/package-extras.json'), 'utf8')
    ]);

    return NextResponse.json({
      productDatabase: JSON.parse(productDatabase),
      productValues: JSON.parse(productValues),
      packageExtras: JSON.parse(packageExtras)
    });
  } catch (error) {
    console.error('Error loading product data:', error);
    return NextResponse.json(
      { error: 'Failed to load product data' },
      { status: 500 }
    );
  }
} 