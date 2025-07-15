const fs = require('fs');
const path = require('path');

// Helper function to convert TSV to JSON
function convertTSVToJSON(inputPath, outputPath, idColumn = null) {
  try {
    console.log(`Converting ${inputPath} to ${outputPath}...`);
    
    // Read the TSV file
    const content = fs.readFileSync(inputPath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      console.log('Empty file');
      return;
    }
    
    // Parse header row and clean up carriage returns
    const headers = lines[0].split('\t').map(h => h.trim().replace(/\r/g, ''));
    console.log('Headers:', headers);
    
    // Parse data rows
    const jsonData = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split('\t').map(v => v.trim().replace(/\r/g, ''));
      
      if (values.length !== headers.length) {
        console.warn(`Row ${i + 1} has ${values.length} columns but expected ${headers.length}`);
        continue;
      }
      
      const row = {};
      
      // Set the ID field if specified
      if (idColumn !== null && headers[idColumn]) {
        row.id = values[idColumn];
      }
      
      // Map all other fields
      for (let j = 0; j < headers.length; j++) {
        const header = headers[j];
        let value = values[j];
        
        // Skip empty first column if it's just an index
        if (j === 0 && !header) {
          row.id = value;
          continue;
        }
        
        // Convert 'null' string to actual null
        if (value === 'null') {
          value = null;
        }
        // Convert numeric values
        else if (!isNaN(value) && value !== '') {
          value = parseFloat(value);
        }
        // Convert boolean values
        else if (value === 'true') {
          value = true;
        } else if (value === 'false') {
          value = false;
        }
        
        if (header) {
          row[header] = value;
        }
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

// Convert all TSV files to JSON
async function convertAllFiles() {
  const baseDir = path.join(__dirname, '..');
  const inputDir = path.join(baseDir, 'documentation', 'database', 'products_packages');
  const outputDir = path.join(baseDir, 'storage', 'data', 'products');
  
  // Product database
  convertTSVToJSON(
    path.join(inputDir, 'Product database.tsv'),
    path.join(outputDir, 'product-database.json'),
    0 // First column is ID
  );
  
  // Product values
  convertTSVToJSON(
    path.join(inputDir, 'Product Values Database.tsv'),
    path.join(outputDir, 'product-values.json')
  );
  
  // Package extras
  convertTSVToJSON(
    path.join(inputDir, 'Package Extra Items Database.tsv'),
    path.join(outputDir, 'package-extras.json')
  );
  
  console.log('All conversions completed!');
}

// Run the conversion
convertAllFiles().catch(console.error); 