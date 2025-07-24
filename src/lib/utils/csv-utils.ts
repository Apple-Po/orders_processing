export interface ParseResult<T> {
  data: T[];
  errors: string[];
  warnings: string[];
}

export function parseCSV<T>(csvText: string): ParseResult<T> {
  const lines = csvText.split('\n').map(line => line.trim()).filter(line => line);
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

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    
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