const fs = require('fs');
const filePath = './src/components/features/orders/OptimizationPanel.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Find the Optimization Control section and wrap it with a condition
const oldSection = `      {/* Optimization Control */}
      <CyberCard title="Packages & Shipping Optimization">`;

const newSection = `      {/* Optimization Control - Only show if no results yet */}
      {optimizationResults.length === 0 && (
        <CyberCard title="Packages & Shipping Optimization">`;

content = content.replace(oldSection, newSection);

// Find the closing of the CyberCard and add the closing bracket for the condition
const oldClosing = `        </div>
      </CyberCard>

      {/* Processing Summary */}`;

const newClosing = `        </div>
      </CyberCard>
      )}

      {/* Processing Summary */}`;

content = content.replace(oldClosing, newClosing);

fs.writeFileSync(filePath, content);
console.log('✅ Hidden optimization control section when results are available!');
