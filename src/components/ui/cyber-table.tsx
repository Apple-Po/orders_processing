'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  ColumnDef,
  SortingState,
  FilterFn,
  Row,
} from '@tanstack/react-table';
import { ChevronUpIcon, ChevronDownIcon } from '@heroicons/react/24/outline';
import { CyberButton } from './cyber-button';
import { useDeferredValue } from 'react';

// Custom filter functions
const fuzzyFilter: FilterFn<any> = (row, columnId, value, _addMeta) => {
  const itemRank = value.toLowerCase();
  const cellValue = row.getValue(columnId);
  
  if (cellValue == null) return false;
  
  const searchValue = String(cellValue).toLowerCase();
  return searchValue.includes(itemRank);
};

const globalFilter: FilterFn<any> = (row, _columnId, value, _addMeta) => {
  const search = value.toLowerCase();
  
  return Object.values(row.original).some((cellValue) => {
    if (cellValue == null) return false;
    return String(cellValue).toLowerCase().includes(search);
  });
};

// Debounced search hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

interface AdvancedFilterProps {
  columns: ColumnDef<any>[];
  onFilterChange: (filters: Record<string, any>) => void;
  filters: Record<string, any>;
}

const AdvancedFilter: React.FC<AdvancedFilterProps> = ({ columns, onFilterChange, filters }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localFilters, setLocalFilters] = useState<Record<string, string>>(filters);

  const debouncedLocalFilters = useDebounce(localFilters, 300);

  useEffect(() => {
    const debouncedStr = JSON.stringify(debouncedLocalFilters);
    const filtersStr = JSON.stringify(filters);
    if (debouncedStr !== filtersStr) {
      onFilterChange(debouncedLocalFilters);
    }
  }, [debouncedLocalFilters, filters, onFilterChange]);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const updateFilter = useCallback((columnId: string, value: string) => {
    setLocalFilters(prev => {
      const newLocal = { ...prev };
      if (value) {
        newLocal[columnId] = value;
      } else {
        delete newLocal[columnId];
      }
      return newLocal;
    });
  }, []);

  return (
    <div className="relative mb-4">
      <CyberButton
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="mb-2"
      >
        Advanced Filters {Object.keys(filters).length > 0 && `(${Object.keys(filters).length})`}
      </CyberButton>
      
      {isOpen && (
        <div className="absolute top-full left-0 right-0 z-10 bg-gray-800/95 backdrop-blur-md border border-cyan-500/30 rounded-lg p-4 shadow-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {columns.map((column) => {
              const columnId = column.id || (column as any).accessorKey;
              if (!columnId) return null;
              
              const localValue = localFilters[columnId] || '';

              return (
                <div key={columnId} className="space-y-2">
                  <label className="text-sm font-medium text-cyan-300 capitalize">
                    {columnId.replace('_', ' ')}
                  </label>
                  <input
                    type="text"
                    value={localValue}
                    onChange={(e) => updateFilter(columnId, e.target.value)}
                    placeholder={`Filter ${columnId}...`}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 placeholder-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex justify-end space-x-2">
            <CyberButton
              variant="outline"
              size="sm"
              onClick={() => {
                setLocalFilters({});
                onFilterChange({});
                setIsOpen(false);
              }}
            >
              Clear All
            </CyberButton>
            <CyberButton
              variant="primary"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              Apply
            </CyberButton>
          </div>
        </div>
      )}
    </div>
  );
};

interface EditableCellProps {
  value: any;
  row: Row<any>;
  column: any;
  onSave: (rowIndex: number, columnId: string, value: any) => void;
}

const EditableCell: React.FC<EditableCellProps> = ({ value, row, column, onSave }) => {
  const [editValue, setEditValue] = useState(value);
  const [isEditing, setIsEditing] = useState(false);

  const handleSave = () => {
    if (editValue !== value) {
      onSave(row.index, column.id, editValue);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditValue(value);
      setIsEditing(false);
    }
  };

  return (
    <div className="relative">
      {isEditing ? (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className="w-full px-2 py-1 bg-gray-900/50 border border-cyan-500/30 rounded text-cyan-100 focus:outline-none focus:ring-1 focus:ring-cyan-500/50"
          autoFocus
        />
      ) : (
        <div
          onClick={() => setIsEditing(true)}
          className="px-2 py-1 cursor-pointer hover:bg-cyan-500/10 rounded transition-colors"
        >
          {value}
        </div>
      )}
    </div>
  );
};

interface CyberTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  pageSize?: number;
  enableGlobalFilter?: boolean;
  enableAdvancedFilter?: boolean;
  enableInlineEdit?: boolean;
  onSaveCell?: (rowIndex: number, columnId: string, value: any) => void;
  onExport?: (format: 'csv' | 'tsv') => void;
  onImport?: (file: File) => void;
}

export const CyberTable = <T,>({
  data,
  columns,
  searchPlaceholder = 'Search...',
  pageSize = 10,
  enableGlobalFilter = true,
  enableAdvancedFilter = true,
  enableInlineEdit = false,
  onSaveCell,
  onExport,
  onImport,
}: CyberTableProps<T>) => {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilterValue, setGlobalFilterValue] = useState('');
  const [advancedFilters, setAdvancedFilters] = useState<Record<string, any>>({});
  
  const debouncedGlobalFilter = useDebounce(globalFilterValue, 300);
  const debouncedAdvancedFilters = useDebounce(advancedFilters, 300);
  const deferredFilters = useDeferredValue(debouncedAdvancedFilters);

  // Enhanced columns with inline editing support
  const enhancedColumns = useMemo(() => {
    if (!enableInlineEdit) return columns;

    return columns.map((column) => ({
      ...column,
      cell: (context: any) => {
        const value = context.getValue();
        const originalCell = column.cell;
        
        if (originalCell && typeof originalCell === 'function') {
          return originalCell(context);
        }

        return (
          <EditableCell
            value={value}
            row={context.row}
            column={context.column}
            onSave={onSaveCell || (() => {})}
          />
        );
      },
    }));
  }, [columns, enableInlineEdit, onSaveCell]);

  const table = useReactTable({
    data,
    columns: enhancedColumns,
    state: {
      sorting,
      globalFilter: debouncedGlobalFilter,
      columnFilters: Object.entries(deferredFilters).map(([id, value]) => ({
        id,
        value,
      })),
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: globalFilter,
    filterFns: {
      fuzzy: fuzzyFilter,
    },
    initialState: {
      pagination: {
        pageSize,
      },
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onImport) {
      onImport(file);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex-1 max-w-md">
          {enableGlobalFilter && (
            <input
              type="text"
              value={globalFilterValue}
              onChange={(e) => setGlobalFilterValue(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full px-4 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-lg text-cyan-100 placeholder-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
            />
          )}
        </div>
        
        <div className="flex gap-2">
          {onImport && (
            <div className="relative">
              <input
                type="file"
                accept=".csv,.tsv"
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <CyberButton variant="outline" size="sm">
                Import
              </CyberButton>
            </div>
          )}
          
          {onExport && (
            <div className="flex gap-1">
              <CyberButton
                variant="outline"
                size="sm"
                onClick={() => onExport('csv')}
              >
                Export CSV
              </CyberButton>
              <CyberButton
                variant="outline"
                size="sm"
                onClick={() => onExport('tsv')}
              >
                Export TSV
              </CyberButton>
            </div>
          )}
        </div>
      </div>

      {/* Advanced Filters */}
      {enableAdvancedFilter && (
        <AdvancedFilter
          columns={columns}
          onFilterChange={setAdvancedFilters}
          filters={advancedFilters}
        />
      )}

      {/* Results Info */}
      <div className="text-sm text-cyan-300/80">
        Showing {table.getFilteredRowModel().rows.length} of {data.length} results
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    onClick={header.column.getToggleSortingHandler()}
                    className="px-4 py-3 text-left text-sm font-medium text-cyan-300 border-b border-cyan-500/30 cursor-pointer hover:bg-cyan-500/10 transition-colors"
                  >
                    <div className="flex items-center space-x-2">
                      <span>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())
                        }
                      </span>
                      {header.column.getCanSort() && (
                        <span className="text-cyan-400">
                          {header.column.getIsSorted() === 'desc' ? (
                            <ChevronDownIcon className="h-4 w-4" />
                          ) : header.column.getIsSorted() === 'asc' ? (
                            <ChevronUpIcon className="h-4 w-4" />
                          ) : (
                            <div className="h-4 w-4" />
                          )}
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="hover:bg-cyan-500/5 transition-colors border-b border-cyan-500/10"
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3 text-sm text-cyan-100">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-cyan-300">
            Page {table.getState().pagination.pageIndex + 1} of{' '}
            {table.getPageCount()}
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <CyberButton
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </CyberButton>
          <CyberButton
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </CyberButton>
        </div>
      </div>
    </div>
  );
}; 