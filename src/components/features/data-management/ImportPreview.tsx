import React from 'react';
import { CyberCard } from '@/components/ui/cyber-card';

interface ImportValidationError {
  row: number;
  field: string;
  value: any;
  message: string;
}

interface ImportPreviewProps {
  data: any[];
  errors: ImportValidationError[];
  warnings: string[];
  totalRows: number;
  validRows: number;
  invalidRows: number;
  isLoading?: boolean;
}

export const ImportPreview: React.FC<ImportPreviewProps> = ({
  data,
  errors,
  warnings,
  totalRows,
  validRows,
  invalidRows,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <CyberCard className="p-6">
        <div className="flex items-center justify-center py-8">
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
          <span className="ml-3 text-cyan-100">Validating data...</span>
        </div>
      </CyberCard>
    );
  }

  if (data.length === 0 && errors.length === 0) {
    return null;
  }

  const headers = data.length > 0 ? Object.keys(data[0]) : [];

  return (
    <div className="space-y-4">
      {/* Summary Statistics */}
      <CyberCard className="p-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-cyan-100">{totalRows}</div>
            <div className="text-sm text-cyan-300">Total Rows</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{validRows}</div>
            <div className="text-sm text-cyan-300">Valid Rows</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{invalidRows}</div>
            <div className="text-sm text-cyan-300">Invalid Rows</div>
          </div>
        </div>
        
        {warnings.length > 0 && (
          <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded">
            <h4 className="text-yellow-400 font-medium mb-2">Warnings:</h4>
            <ul className="text-sm text-yellow-200 space-y-1">
              {warnings.map((warning, index) => (
                <li key={index}>• {warning}</li>
              ))}
            </ul>
          </div>
        )}
      </CyberCard>

      {/* Validation Errors */}
      {errors.length > 0 && (
        <CyberCard className="p-4">
          <h3 className="text-red-400 font-semibold mb-3 flex items-center">
            <span className="w-2 h-2 bg-red-400 rounded-full mr-2"></span>
            Validation Errors ({errors.length})
          </h3>
          <div className="max-h-64 overflow-y-auto">
            <div className="space-y-2">
              {errors.map((error, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-red-500/10 border border-red-500/30 rounded">
                  <div className="flex-shrink-0">
                    <span className="inline-block w-6 h-6 bg-red-500/20 text-red-400 text-xs font-medium rounded text-center leading-6">
                      {error.row}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-red-300">{error.field}</div>
                    <div className="text-sm text-red-200 truncate">
                      Value: {error.value !== null ? String(error.value) : 'null'}
                    </div>
                    <div className="text-sm text-red-100">{error.message}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CyberCard>
      )}

      {/* Data Preview */}
      {data.length > 0 && (
        <CyberCard className="p-4">
          <h3 className="text-cyan-400 font-semibold mb-3 flex items-center">
            <span className="w-2 h-2 bg-cyan-400 rounded-full mr-2"></span>
            Data Preview ({Math.min(data.length, 10)} of {data.length} rows)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cyan-500/30">
                  {headers.map((header) => (
                    <th key={header} className="text-left py-2 px-3 text-cyan-300 font-medium">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 10).map((row, rowIndex) => {
                  // Check if this row has errors
                  const rowErrors = errors.filter(e => e.row === rowIndex + 1);
                  const hasErrors = rowErrors.length > 0;
                  
                  return (
                    <tr 
                      key={rowIndex} 
                      className={`border-b border-gray-700/50 ${hasErrors ? 'bg-red-500/5' : 'hover:bg-cyan-500/5'}`}
                    >
                      {headers.map((header) => {
                        const cellError = rowErrors.find(e => e.field === header);
                        const cellValue = row[header];
                        
                        return (
                          <td 
                            key={header} 
                            className={`py-2 px-3 ${cellError ? 'bg-red-500/10 text-red-200' : 'text-cyan-100'}`}
                            title={cellError ? cellError.message : undefined}
                          >
                            {cellValue !== null && cellValue !== undefined ? String(cellValue) : (
                              <span className="text-gray-500 italic">null</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.length > 10 && (
            <div className="mt-3 text-sm text-cyan-300 text-center">
              ... and {data.length - 10} more rows
            </div>
          )}
        </CyberCard>
      )}
    </div>
  );
};