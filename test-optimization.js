#!/usr/bin/env node

/**
 * Independent test script to validate the optimization system
 * Run this with: node test-optimization.js
 */

const fs = require('fs');
const path = require('path');

// Sample test data based on the CSV structure
const testOrder = {
  "Order #": "183-9055",
  "Product Type": "Boots",
  "Variant Name": "Women's Sizes",
  "Color": "Black Sole",
  "Quantity": "1",
  "Eu SIZE": "39.5",
  "Weight Kg": "1.2",
  "cmb": "0.0099",
  "shipping method": "Standard",
  "Shipping Full Name": "Danielle Gregory",
  "Shipping Address 1": "2/12 Warren St",
  "Shipping Address 2": "",
  "Shipping City": "Seaham",
  "Shipping State/Province": "NSW",
  "Shipping Postal Code": "2324",
  "Shipping Country": "AU",
  "Shipping Phone": "450005806",
  "Email Address": "lindendanielle@bigpond.com",
  "EU Country": "",
  "Old Tracking Numbers": ""
};

async function testCarrierDataLoading() {
  console.log('=== Testing Carrier Data Loading ===');
  
  const carriersPath = path.join(__dirname, 'storage/data/carriers');
  const carriers = ['china-post-prices.json', 'dhl-prices.json', 'sf-express-prices.json', 'yun-prices.json'];
  
  for (const carrier of carriers) {
    try {
      const filePath = path.join(carriersPath, carrier);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      console.log(`✅ ${carrier}: ${data.length} entries loaded`);
      
      // Check structure of first entry
      if (data.length > 0) {
        const sample = data[0];
        const hasRequiredFields = ['country', 'min_weight', 'max_weight'].every(field => field in sample);
        console.log(`   Structure check: ${hasRequiredFields ? '✅ Valid' : '❌ Invalid'}`);
        
        // Check if AU (Australia) is supported
        const hasAU = data.some(entry => entry.country === 'AU');
        console.log(`   AU support: ${hasAU ? '✅ Yes' : '❌ No'}`);
      }
    } catch (error) {
      console.log(`❌ ${carrier}: Failed to load - ${error.message}`);
    }
  }
}

async function testProductDataLoading() {
  console.log('\n=== Testing Product Data Loading ===');
  
  try {
    const productPath = path.join(__dirname, 'storage/data/products.json');
    const data = JSON.parse(fs.readFileSync(productPath, 'utf8'));
    console.log(`✅ Products: ${data.length} entries loaded`);
    
    // Check if we have the test product
    const testProduct = data.find(p => p.product_type === 'Boots' && p.variant_name === "Women's Sizes");
    console.log(`   Test product (Boots/Women's Sizes): ${testProduct ? '✅ Found' : '❌ Not found'}`);
    
    if (testProduct) {
      console.log(`   Product ID: ${testProduct.id}`);
      console.log(`   Weight: ${testProduct.weight_kg}kg`);
      console.log(`   CMB: ${testProduct.cmb}`);
    }
  } catch (error) {
    console.log(`❌ Products: Failed to load - ${error.message}`);
  }
}

async function testShippingCalculation() {
  console.log('\n=== Testing Shipping Calculation ===');
  
  try {
    // Load carrier data
    const carriersPath = path.join(__dirname, 'storage/data/carriers');
    const dhlData = JSON.parse(fs.readFileSync(path.join(carriersPath, 'dhl-prices.json'), 'utf8'));
    const yunData = JSON.parse(fs.readFileSync(path.join(carriersPath, 'yun-prices.json'), 'utf8'));
    
    const weight = parseFloat(testOrder["Weight Kg"]);
    const destination = testOrder["Shipping Country"];
    
    console.log(`Testing for weight: ${weight}kg, destination: ${destination}`);
    
    // Test DHL
    const dhlEntry = dhlData.find(entry => 
      entry.country === destination && 
      weight >= entry.min_weight && 
      weight <= entry.max_weight
    );
    
    if (dhlEntry) {
      console.log(`✅ DHL: Found pricing entry`);
      console.log(`   Price: $${dhlEntry.price || dhlEntry.shipping_cost}`);
      console.log(`   Weight range: ${dhlEntry.min_weight}kg - ${dhlEntry.max_weight}kg`);
    } else {
      console.log(`❌ DHL: No pricing entry found for ${destination} at ${weight}kg`);
    }
    
    // Test YUN
    const yunEntry = yunData.find(entry => 
      entry.country === destination && 
      weight >= entry.min_weight && 
      weight <= entry.max_weight
    );
    
    if (yunEntry) {
      console.log(`✅ YUN: Found pricing entry`);
      console.log(`   Price: $${yunEntry.price || yunEntry.shipping_cost}`);
      console.log(`   Weight range: ${yunEntry.min_weight}kg - ${yunEntry.max_weight}kg`);
    } else {
      console.log(`❌ YUN: No pricing entry found for ${destination} at ${weight}kg`);
    }
    
  } catch (error) {
    console.log(`❌ Shipping calculation test failed: ${error.message}`);
  }
}

async function testAPI() {
  console.log('\n=== Testing API Endpoints ===');
  
  const testEndpoint = async (endpoint, name) => {
    try {
      const response = await fetch(`http://localhost:3005${endpoint}`);
      if (response.ok) {
        const data = await response.json();
        console.log(`✅ ${name}: API responding`);
        if (name === 'Products') {
          console.log(`   Has productDatabase: ${!!data.productDatabase}`);
          console.log(`   Products count: ${data.productDatabase?.length || 0}`);
        } else if (name === 'Carriers') {
          console.log(`   Has DHL: ${!!data.dhlPrices}`);
          console.log(`   Has YUN: ${!!data.yunPrices}`);
          console.log(`   Has SF: ${!!data.sfExpressPrices}`);
          console.log(`   Has China Post: ${!!data.chinaPostPrices}`);
        }
      } else {
        console.log(`❌ ${name}: API error ${response.status}`);
      }
    } catch (error) {
      console.log(`❌ ${name}: ${error.message}`);
    }
  };
  
  await testEndpoint('/api/data/products', 'Products');
  await testEndpoint('/api/data/carriers', 'Carriers');
}

async function main() {
  console.log('🧪 OPTIMIZATION SYSTEM TEST SUITE');
  console.log('=====================================\n');
  
  await testCarrierDataLoading();
  await testProductDataLoading();
  await testShippingCalculation();
  await testAPI();
  
  console.log('\n=== Test Summary ===');
  console.log('If all tests pass, the optimization system should work correctly.');
  console.log('If any tests fail, those components need to be fixed first.');
}

main().catch(console.error);