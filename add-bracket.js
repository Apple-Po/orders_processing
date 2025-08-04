const fs = require('fs');
const filePath = './src/components/features/orders/OptimizationPanel.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Add the missing closing bracket
content = content.replace(
  '      </CyberCard>\n\n      {/* Processing Summary */',
  '      </CyberCard>\n      )}\n\n      {/* Processing Summary */'
);

fs.writeFileSync(filePath, content);
console.log('✅ Added closing bracket for conditional rendering');
