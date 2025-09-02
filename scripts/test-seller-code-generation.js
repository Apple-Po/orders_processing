#!/usr/bin/env node

/**
 * Test script to demonstrate the enhanced seller code generation system
 * This script simulates how the P.Order generator handles new sellers and prevents duplicates
 */

const fs = require('fs');
const path = require('path');

// Load current seller aliases
const SELLER_ALIASES_FILE = 'storage/data/mappings/seller-aliases.json';

function loadSellerAliases() {
  try {
    const content = fs.readFileSync(SELLER_ALIASES_FILE, 'utf8');
    const aliases = JSON.parse(content);
    
    const aliasMap = {};
    aliases.forEach(alias => {
      aliasMap[alias.seller_name] = alias.seller_alias;
    });
    
    return { aliases, aliasMap };
  } catch (error) {
    console.error('Error loading seller aliases:', error.message);
    return { aliases: [], aliasMap: {} };
  }
}

function getAllExistingCodes(aliasMap) {
  return new Set(Object.values(aliasMap).map(code => code.toUpperCase()));
}

function generateUniqueSellerCode(seller, existingCodes) {
  if (seller.length < 1) return 'XX';
  if (seller.length === 1) return seller.toUpperCase() + 'X';
  
  const sellerUpper = seller.toUpperCase();
  
  // Generation strategies
  const strategies = [
    // 1. First + Last letter
    { name: 'First+Last', generate: () => sellerUpper[0] + sellerUpper[sellerUpper.length - 1] },
    
    // 2. First + Second letter
    { name: 'First+Second', generate: () => sellerUpper.substring(0, 2) },
    
    // 3. Second + Last letter
    { name: 'Second+Last', generate: () => sellerUpper.length > 2 ? sellerUpper[1] + sellerUpper[sellerUpper.length - 1] : null },
    
    // 4. Consonant pattern
    { name: 'Consonant Pattern', generate: () => {
      const consonants = sellerUpper.match(/[BCDFGHJKLMNPQRSTVWXYZ]/g) || [];
      const vowels = sellerUpper.match(/[AEIOU]/g) || [];
      
      if (consonants.length >= 2) {
        return consonants[0] + consonants[1];
      } else if (consonants.length === 1 && vowels.length >= 1) {
        return consonants[0] + vowels[0];
      }
      return null;
    }},
    
    // 5. Systematic search
    { name: 'Systematic Search', generate: () => {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const firstLetter = sellerUpper[0];
      
      // Try first letter + all other letters
      for (const letter of alphabet) {
        const code = firstLetter + letter;
        if (!existingCodes.has(code)) {
          return code;
        }
      }
      return null;
    }},
    
    // 6. Alphanumeric
    { name: 'Alphanumeric', generate: () => {
      const firstLetter = sellerUpper[0];
      const numbers = '0123456789';
      
      for (const num of numbers) {
        const code = firstLetter + num;
        if (!existingCodes.has(code)) {
          return code;
        }
      }
      return null;
    }}
  ];
  
  // Try each strategy
  for (const strategy of strategies) {
    const code = strategy.generate();
    if (code && !existingCodes.has(code.toUpperCase())) {
      return { code: code.toUpperCase(), strategy: strategy.name };
    }
  }
  
  return { code: 'XX', strategy: 'Fallback' };
}

function testSellerCodeGeneration() {
  console.log('🧪 Testing Enhanced Seller Code Generation System\n');
  
  const { aliases, aliasMap } = loadSellerAliases();
  console.log(`📋 Loaded ${aliases.length} existing seller mappings\n`);
  
  // Show existing mappings
  console.log('📊 Current Seller Mappings:');
  Object.entries(aliasMap).forEach(([seller, code]) => {
    const displayCode = code || '(empty)';
    const specialNote = (seller === 'PPR' || seller === 'IFZ') && code === 'S' ? ' (same seller)' : '';
    console.log(`  ${seller.padEnd(8)} → ${displayCode}${specialNote}`);
  });
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  // Test new sellers
  const testSellers = [
    'NEWBRAND', 'TESTCO', 'ALPHA', 'BETA', 'GAMMA', 'ZULU', 'XRAY', 'ECHO'
  ];
  
  console.log('🔄 Testing New Seller Code Generation:');
  
  const existingCodes = getAllExistingCodes(aliasMap);
  console.log(`\n📋 Existing codes (${existingCodes.size}): ${Array.from(existingCodes).sort().join(', ')}\n`);
  
  const newMappings = [];
  
  testSellers.forEach(seller => {
    if (aliasMap[seller]) {
      console.log(`✅ ${seller.padEnd(12)} → ${aliasMap[seller]} (existing)`);
    } else {
      const result = generateUniqueSellerCode(seller, existingCodes);
      existingCodes.add(result.code); // Add to prevent duplicates in this test
      newMappings.push({ seller, code: result.code, strategy: result.strategy });
      console.log(`🆕 ${seller.padEnd(12)} → ${result.code} (${result.strategy})`);
    }
  });
  
  // Show statistics
  console.log('\n' + '='.repeat(60) + '\n');
  console.log('📊 System Statistics:');
  console.log(`  • Total existing codes: ${existingCodes.size - newMappings.length}`);
  console.log(`  • New codes generated: ${newMappings.length}`);
  console.log(`  • Total codes after test: ${existingCodes.size}`);
  
  // Calculate capacity
  const totalPossible = 26 * 26 + 26 * 10; // AA-ZZ + A0-Z9
  const usagePercentage = ((existingCodes.size / totalPossible) * 100).toFixed(2);
  console.log(`  • System capacity: ${usagePercentage}% used (${existingCodes.size}/${totalPossible})`);
  console.log(`  • Available codes: ${totalPossible - existingCodes.size}`);
  
  // Show strategy usage
  if (newMappings.length > 0) {
    console.log('\n🎯 Strategy Usage:');
    const strategyCount = {};
    newMappings.forEach(({ strategy }) => {
      strategyCount[strategy] = (strategyCount[strategy] || 0) + 1;
    });
    
    Object.entries(strategyCount).forEach(([strategy, count]) => {
      console.log(`  • ${strategy}: ${count} codes`);
    });
  }
  
  console.log('\n✅ Test completed successfully!');
  console.log('\n💡 The system can now:');
  console.log('  • Automatically generate codes for new sellers');
  console.log('  • Prevent duplicate codes across all sellers');
  console.log('  • Handle edge cases like empty codes (YWV)');
  console.log('  • Save new mappings persistently');
  console.log('  • Track system capacity and usage');
}

// Run the test
testSellerCodeGeneration();
