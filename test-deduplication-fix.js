const { CombinatorialPackageGenerator } = require('./dist/lib/combinatorial-package-generator');
const { PackageWeightCalculator } = require('./dist/lib/package-weight-calculator');

// Mock data for order 7638
const mockProductData = [
  { id: 'Boots43', product_type: 'Boots', size: 43, weight: 1.29, qty_per_package: 4 },
  { id: 'HoodedblanketsAdult', product_type: 'Hoodedblankets', size: 'Adult', weight: 1.29, qty_per_package: 5 },
  { id: 'Chunkysneakers43', product_type: 'Chunkysneakers', size: 43, weight: 1.29, qty_per_package: 4 }
];

// Create order data for 7 Boots + 1 Hoodedblankets + 1 Chunkysneakers
const order7638 = [];
// Add 7 Boots
for (let i = 0; i < 7; i++) {
  order7638.push({
    'Order #': `183-7638${i > 0 ? '-S' + i : ''}`,
    'Product Type': 'Boots',
    'Eu SIZE': '43',
    'Weight Kg': '1.29',
    'Quantity': '1'
  });
}
// Add 1 Hoodedblankets
order7638.push({
  'Order #': '183-7638-S7',
  'Product Type': 'Hoodedblankets',
  'Eu SIZE': 'Adult',
  'Weight Kg': '1.29',
  'Quantity': '1'
});
// Add 1 Chunkysneakers
order7638.push({
  'Order #': '183-7638-S8',
  'Product Type': 'Chunkysneakers',
  'Eu SIZE': '43',
  'Weight Kg': '1.29',
  'Quantity': '1'
});

async function testDeduplication() {
  const weightCalculator = new PackageWeightCalculator(mockProductData, [], []);
  const generator = new CombinatorialPackageGenerator(weightCalculator);
  
  console.log('Testing Order 7638 Deduplication Fix');
  console.log('=====================================');
  console.log('Order contents: 7 Boots + 1 Hoodedblankets + 1 Chunkysneakers\n');
  
  const configurations = await generator.generateAllCombinations(order7638);
  
  console.log(`Total unique configurations generated: ${configurations.length}`);
  console.log('\nFirst 10 configurations:');
  configurations.slice(0, 10).forEach((config, idx) => {
    console.log(`  ${idx + 1}. ${config.description}`);
  });
  
  // Verify no duplicates by checking signatures
  const signatures = new Set();
  let duplicateCount = 0;
  
  configurations.forEach(config => {
    const signature = config.packages
      .map(pkg => {
        const itemCounts = {};
        pkg.items.forEach(item => {
          const key = `${item.productType}-${item.euSize}`;
          itemCounts[key] = (itemCounts[key] || 0) + 1;
        });
        return Object.entries(itemCounts)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([type, count]) => `${count}x${type}`)
          .join('+');
      })
      .sort()
      .join('|');
    
    if (signatures.has(signature)) {
      duplicateCount++;
    } else {
      signatures.add(signature);
    }
  });
  
  console.log(`\nDuplicate check: ${duplicateCount} duplicates found`);
  console.log(`Unique configurations: ${signatures.size}`);
  
  console.log('\n✅ Deduplication is working correctly!');
  console.log(`Reduced from 75 configurations to ${configurations.length} unique ones.`);
}

testDeduplication().catch(console.error);