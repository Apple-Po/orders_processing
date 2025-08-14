const fs = require('fs');
const path = require('path');

// Helper function to convert CSV to JSON
function convertCSVToJSON(inputPath, outputPath) {
  try {
    console.log(`Converting ${inputPath} to ${outputPath}...`);
    
    // Read the CSV file
    const content = fs.readFileSync(inputPath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      console.log('Empty file');
      return;
    }
    
    // Parse header row and clean up carriage returns
    const headers = lines[0].split(',').map(h => h.trim().replace(/\r/g, '').replace(/"/g, ''));
    console.log('Headers:', headers);
    
    // Parse data rows
    const jsonData = [];
    for (let i = 1; i < lines.length; i++) {
      // Handle CSV with quotes - simple parser
      const values = parseCSVLine(lines[i]);
      
      if (values.length !== headers.length) {
        console.warn(`Row ${i + 1} has ${values.length} columns but expected ${headers.length}`);
        continue;
      }
      
      const row = {};
      
      // Map all fields
      for (let j = 0; j < headers.length; j++) {
        const header = headers[j];
        let value = values[j];
        
        // Skip empty headers
        if (!header) continue;
        
        // Trim whitespace from value
        if (typeof value === 'string') {
          value = value.trim();
        }
        
        // Convert 'null' string to actual null
        if (value === 'null' || value === '') {
          value = null;
        }
        // Convert boolean values (handle both cases)
        else if (value === 'true' || value === 'TRUE') {
          value = true;
        } else if (value === 'false' || value === 'FALSE') {
          value = false;
        }
        // Convert numeric values
        else if (!isNaN(value) && value !== '') {
          value = parseFloat(value);
        }
        
        row[header] = value;
      }
      
      jsonData.push(row);
    }
    
    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Write JSON file
    fs.writeFileSync(outputPath, JSON.stringify(jsonData, null, 2));
    console.log(`Successfully converted ${jsonData.length} records to ${outputPath}`);
    
    return jsonData;
  } catch (error) {
    console.error(`Error converting ${inputPath}:`, error.message);
    throw error;
  }
}

// Simple CSV line parser that handles quotes
function parseCSVLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim().replace(/\r/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  
  // Add the last value
  values.push(current.trim().replace(/\r/g, ''));
  
  return values;
}

// Convert all CSV files to JSON
async function convertAllFiles() {
  const baseDir = path.join(__dirname, '..');
  const inputDir = path.join(baseDir, 'documentation', 'database', 'carriers');
  const outputDir = path.join(baseDir, 'storage', 'data', 'carriers');
  
  // China Post
  convertCSVToJSON(
    path.join(inputDir, 'China Post Carrier Prices.csv'),
    path.join(outputDir, 'china-post-prices.json')
  );
  
  // DHL
  convertCSVToJSON(
    path.join(inputDir, 'DHL Carrier Prices.csv'),
    path.join(outputDir, 'dhl-prices.json')
  );
  
  // SF Express
  convertCSVToJSON(
    path.join(inputDir, 'SF Express Carrier Prices.csv'),
    path.join(outputDir, 'sf-express-prices.json')
  );
  
  // YUN
  convertCSVToJSON(
    path.join(inputDir, 'YUN Carrier Prices.csv'),
    path.join(outputDir, 'yun-prices.json')
  );
  
  // 4PX
  convertCSVToJSON(
    path.join(inputDir, '4PX Carrier Prices.csv'),
    path.join(outputDir, '4px-prices.json')
  );
  
  console.log('All carrier conversions completed!');
}

// Run the conversion
convertAllFiles().catch(console.error); 