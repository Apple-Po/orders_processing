import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const dataPath = path.join(process.cwd(), 'storage/data');
    
    // Load all carrier-related data files
    const [chinaPostPrices, dhlPrices, sfExpressPrices, yunPrices] = await Promise.all([
      fs.readFile(path.join(dataPath, 'carriers/china-post-prices.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'carriers/dhl-prices.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'carriers/sf-express-prices.json'), 'utf8'),
      fs.readFile(path.join(dataPath, 'carriers/yun-prices.json'), 'utf8')
    ]);

    return NextResponse.json({
      chinaPostPrices: JSON.parse(chinaPostPrices),
      dhlPrices: JSON.parse(dhlPrices),
      sfExpressPrices: JSON.parse(sfExpressPrices),
      yunPrices: JSON.parse(yunPrices)
    });
  } catch (error) {
    console.error('Error loading carrier data:', error);
    return NextResponse.json(
      { error: 'Failed to load carrier data' },
      { status: 500 }
    );
  }
} 