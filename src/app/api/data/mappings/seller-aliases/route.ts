import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { SellerAliasSchema } from '@/lib/validations/schemas';
import { z } from 'zod';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate the request body
    const SellerAliasArraySchema = z.array(SellerAliasSchema);
    const validation = SellerAliasArraySchema.safeParse(body.aliases);
    
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid seller aliases data', details: validation.error.issues },
        { status: 400 }
      );
    }

    const sellerAliases = validation.data;
    const filePath = path.join(process.cwd(), 'storage/data/mappings/seller-aliases.json');
    
    // Write to JSON file
    await fs.writeFile(filePath, JSON.stringify(sellerAliases, null, 2), 'utf8');
    
    console.log(`📝 Updated seller-aliases.json with ${sellerAliases.length} aliases`);
    
    return NextResponse.json({ 
      success: true, 
      message: `Updated ${sellerAliases.length} seller aliases`,
      count: sellerAliases.length
    });
    
  } catch (error) {
    console.error('Error updating seller aliases:', error);
    return NextResponse.json(
      { error: 'Failed to update seller aliases' },
      { status: 500 }
    );
  }
}
