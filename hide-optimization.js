const fs = require('fs');
const filePath = './src/components/features/orders/OptimizationPanel.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Add condition to hide optimization control when results are available
content = content.replace(
  '      {/* Optimization Control */}\n      <CyberCard title="Packages & Shipping Optimization">',
  '      {/* Optimization Control - Only show if no results yet */}\n      {optimizationResults.length === 0 && (\n        <CyberCard title="Packages & Shipping Optimization">'
);

// Close the condition after the CyberCard
content = content.replace(
  '        </div>\n      </CyberCard>\n\n      {/* Processing Summary */',
  '        </div>\n        </CyberCard>\n      )}\n\n      {/* Processing Summary */'
);

fs.writeFileSync(filePath, content);
console.log('✅ Successfully hidden optimization control when results are available!');
