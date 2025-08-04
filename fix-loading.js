const fs = require('fs');
const path = './src/components/features/orders/OptimizationPanel.tsx';
let content = fs.readFileSync(path, 'utf8');

// Add minimum display time variables and console log
content = content.replace(
  'setIsOptimizing(true)',
  'const startTime = Date.now();\n    const minDisplayTime = 3000; // 3 seconds minimum\n    console.log(\"🚀 LOADING SCREEN SHOULD BE VISIBLE NOW\");\n    setIsOptimizing(true)'
);

// Modify the finally block to respect minimum display time
content = content.replace(
  '} finally {\n      setIsOptimizing(false)',
  '} finally {\n      // Ensure loading screen shows for minimum time\n      const elapsedTime = Date.now() - startTime;\n      const remainingTime = Math.max(0, minDisplayTime - elapsedTime);\n      \n      if (remainingTime > 0) {\n        console.log(⏰ Keeping loading screen visible for ms more);\n        setTimeout(() => {\n          console.log(\"✅ Loading screen minimum time complete\");\n          setIsOptimizing(false);\n        }, remainingTime);\n      } else {\n        console.log(\"✅ Optimization completed, hiding loading screen\");\n        setIsOptimizing(false);\n      }'
);

fs.writeFileSync(path, content);
console.log('✅ Modified loading screen with minimum display time');
