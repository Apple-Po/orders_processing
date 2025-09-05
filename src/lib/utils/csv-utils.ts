export interface ParseResult<T> {
  data: T[];
  errors: string[];
  warnings: string[];
}

export function parseCSV<T>(csvText: string): ParseResult<T> {
  // First, sanitize the CSV content to prevent injection attacks
  const sanitizedCsvText = sanitizeCSVContent(csvText);
  
  const lines = sanitizedCsvText.split('\n').map(line => line.trim()).filter(line => line);
  const errors: string[] = [];
  const warnings: string[] = [];
  const data: T[] = [];

  if (lines.length === 0) {
    errors.push('File is empty');
    return { data, errors, warnings };
  }

  const headers = parseCSVLine(lines[0]);
  if (headers.length === 0) {
    errors.push('No headers found');
    return { data, errors, warnings };
  }

  // Sanitize headers to prevent injection
  const sanitizedHeaders = headers.map(header => sanitizeCSVValue(header));

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    
    if (values.length !== headers.length) {
      warnings.push(`Line ${i + 1}: Expected ${headers.length} columns, got ${values.length}`);
    }

    const row: any = {};
    sanitizedHeaders.forEach((header, index) => {
      const rawValue = values[index] || '';
      const sanitizedValue = sanitizeCSVValue(rawValue);
      row[header] = sanitizedValue;
    });

    data.push(row as T);
  }

  return { data, errors, warnings };
}

// Sanitize CSV content to prevent formula injection
function sanitizeCSVContent(csvText: string): string {
  // Remove any potential script injection attempts
  return csvText
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:/gi, '')
    .replace(/vbscript:/gi, '');
}

// Sanitize individual CSV cell values to prevent formula injection
function sanitizeCSVValue(value: string): string {
  if (typeof value !== 'string') {
    return value;
  }

  // Remove leading/trailing whitespace
  let sanitized = value.trim();

  // Check for formula injection patterns
  const formulaPatterns = [
    /^=/, // Excel formulas
    /^\+/, // Alternative formula start
    /^-/, // Alternative formula start  
    /^@/, // Alternative formula start
    /^\|/, // Alternative formula start
  ];

  for (const pattern of formulaPatterns) {
    if (pattern.test(sanitized)) {
      // Prefix with single quote to neutralize formula
      sanitized = `'${sanitized}`;
      break;
    }
  }

  // Additional security sanitization
  sanitized = sanitized
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters except tab and newline
    .replace(/javascript:/gi, '') // Remove javascript: URLs
    .replace(/data:/gi, '') // Remove data: URLs
    .replace(/vbscript:/gi, '') // Remove vbscript: URLs
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
    .replace(/on\w+\s*=\s*["']?[^"']*["']?/gi, ''); // Remove event handlers

  return sanitized;
}

export function parseTSV<T>(tsvText: string): ParseResult<T> {
  const lines = tsvText.split('\n').map(line => line.trim()).filter(line => line);
  const errors: string[] = [];
  const warnings: string[] = [];
  const data: T[] = [];

  if (lines.length === 0) {
    errors.push('File is empty');
    return { data, errors, warnings };
  }

  const headers = lines[0].split('\t');
  if (headers.length === 0) {
    errors.push('No headers found');
    return { data, errors, warnings };
  }

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split('\t');
    
    if (values.length !== headers.length) {
      warnings.push(`Line ${i + 1}: Expected ${headers.length} columns, got ${values.length}`);
    }

    const row: any = {};
    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });

    data.push(row as T);
  }

  return { data, errors, warnings };
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  let i = 0;

  while (i < line.length) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote
        current += '"';
        i += 2;
      } else {
        inQuotes = !inQuotes;
        i++;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
      i++;
    } else {
      current += char;
      i++;
    }
  }

  result.push(current);
  return result;
}

export function exportToCSV<T>(data: T[], filename: string): void {
  if (data.length === 0) return;

  const headers = Object.keys(data[0] as any);
  const csvContent = [
    headers.join(','),
    ...data.map(row => 
      headers.map(header => {
        const value = (row as any)[header];
        // Escape quotes and wrap in quotes if contains comma or quote
        if (value && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value || '';
      }).join(',')
    )
  ].join('\n');

  downloadFile(csvContent, filename);
}

export function exportToTSV<T>(data: T[], filename: string): void {
  if (data.length === 0) return;

  const headers = Object.keys(data[0] as any);
  const tsvContent = [
    headers.join('\t'),
    ...data.map(row => 
      headers.map(header => {
        const value = (row as any)[header];
        // Replace tabs with spaces in TSV
        return value ? String(value).replace(/\t/g, ' ') : '';
      }).join('\t')
    )
  ].join('\n');

  downloadFile(tsvContent, filename);
}

function downloadFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function detectFileFormat(file: File): 'csv' | 'tsv' | 'unknown' {
  const extension = file.name.split('.').pop()?.toLowerCase();
  
  switch (extension) {
    case 'csv':
      return 'csv';
    case 'tsv':
    case 'txt':
      return 'tsv';
    default:
      return 'unknown';
  }
}

export async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
} 