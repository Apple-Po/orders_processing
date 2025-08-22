'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDataStore } from '@/stores/data-store';

import { CyberCard } from '@/components/ui/cyber-card';
import { CyberTable } from '@/components/ui/cyber-table';
import { CyberButton } from '@/components/ui/cyber-button';
import { SettingsPanel } from '@/components/features/settings/settings-panel';
import { ColumnDef } from '@tanstack/react-table';
import { CarrierPrice, Product, ProductValues, PackageExtraItem, SellerAlias, ColorCode } from '@/lib/validations/schemas';
import { exportToCSV, exportToTSV, parseCSV, parseTSV, detectFileFormat, readFileAsText } from '@/lib/utils/csv-utils';
import { Cog6ToothIcon, CloudArrowUpIcon } from '@heroicons/react/24/outline';
import { ImportDialog } from '@/components/features/data-management/ImportDialog';
import type { ImportDataType } from '@/app/api/data/import/configs';

// Import new hooks
import { useDebounce } from '@/hooks/useDebounce';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import { useDeferredValue } from 'react';

type DataType = 'carriers' | 'products' | 'values' | 'extras' | 'aliases' | 'colors' | 'dhl' | 'sf' | 'china_post' | 'yun' | '4px';

// Refactored pagination hook
const usePagination = (data: any[], pageSize: number = 20) => {
  const [currentPage, setCurrentPage] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paginatedData, setPaginatedData] = useState<any[]>([]);
  const [filteredData, setFilteredData] = useState<any[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const deferredSearchTerm = useDeferredValue(debouncedSearchTerm);

  useEffect(() => {
    let cancelled = false;
    setIsProcessing(true);

    const processData = () => {
      if (cancelled) return;

      const lowercaseSearch = deferredSearchTerm.toLowerCase();
      const filtered = !lowercaseSearch.trim() 
        ? data 
        : data.filter((item: any) => 
            Object.values(item).some(value => 
              value?.toString().toLowerCase().includes(lowercaseSearch)
            )
          );

      const tPages = Math.ceil(filtered.length / pageSize);
      const start = currentPage * pageSize;
      const end = start + pageSize;
      const paginated = filtered.slice(start, end);

      if (!cancelled) {
        setFilteredData(filtered);
        setPaginatedData(paginated);
        setTotalPages(tPages);
        setTotalItems(filtered.length);
        setIsProcessing(false);
      }
    };

    if ('requestIdleCallback' in window) {
      const idleId = requestIdleCallback(processData);
      return () => cancelIdleCallback(idleId);
    } else {
      const timeoutId = setTimeout(processData, 0);
      return () => clearTimeout(timeoutId);
    }

    return () => { cancelled = true; };
  }, [data, deferredSearchTerm, currentPage, pageSize]);

  // Reset page on data change
  useEffect(() => {
    setCurrentPage(0);
  }, [data]);

  const goToPage = useCallback((page: number) => {
    setCurrentPage(Math.max(0, Math.min(page, totalPages - 1)));
  }, [totalPages]);

  const nextPage = useCallback(() => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
    }
  }, [currentPage, totalPages]);

  const prevPage = useCallback(() => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  }, [currentPage]);

  return {
    currentPage,
    totalPages,
    paginatedData,
    filteredData,
    totalItems,
    searchTerm,
    setSearchTerm,
    goToPage,
    nextPage,
    prevPage,
    hasNext: currentPage < totalPages - 1,
    hasPrev: currentPage > 0,
    isProcessing
  };
};

const DataManagementPage = () => {
  const { carriers, products, productValues, packageExtras, sellerAliases, colorCodes, isLoading, error } = useDataStore();
  const { exchangeRate, convertRmbToUsd, loading: exchangeLoading } = useExchangeRate();
  const [activeTab, setActiveTab] = useState<DataType>('carriers');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  
  // Get UI preferences from localStorage for now
  const getUIPreferences = () => {
    try {
      const saved = localStorage.getItem('ui_preferences');
      return saved ? JSON.parse(saved) : { enableInlineEdit: true, itemsPerPage: 20 };
    } catch {
      return { enableInlineEdit: true, itemsPerPage: 20 };
    }
  };
  
  const { enableInlineEdit, itemsPerPage } = getUIPreferences();

  // Load data only once when component mounts
  useEffect(() => {
    let mounted = true;
    
    const loadData = async () => {
      if (dataLoaded) return; // Prevent multiple loads
      
      try {
        console.log('Starting data load...');
        await useDataStore.getState().loadAllData();
        
        if (mounted) {
          setDataLoaded(true);
          console.log('Data load completed');
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      }
    };
    
    loadData();
    
    return () => {
      mounted = false;
    };
  }, []); // Only run once on mount

  // Memoize carrier data by type - only recalculate when carriers change
  const carrierDataByType = useMemo(() => {
    if (!carriers || typeof carriers !== 'object') {
      return {
        carriers: [],
        dhl: [],
        sf: [],
        china_post: [],
        yun: [],
        '4px': []
      };
    }
    
    return {
      carriers: carriers.all || [],
      dhl: carriers.dhl || [],
      sf: carriers['sf-express'] || [],
      china_post: carriers['china-post'] || [],
      yun: carriers.yun || [],
      '4px': carriers['4px'] || []
    };
  }, [carriers]);

  // Get raw data for current tab - no processing here
  const getRawData = useCallback(() => {
    switch (activeTab) {
      case 'carriers':
        return carrierDataByType.carriers;
      case 'dhl':
        return carrierDataByType.dhl;
      case 'sf':
        return carrierDataByType.sf;
      case 'china_post':
        return carrierDataByType.china_post;
      case 'yun':
        return carrierDataByType.yun;
      case '4px':
        return carrierDataByType['4px'];
      case 'products':
        return products || [];
      case 'values':
        return productValues || [];
      case 'extras':
        return packageExtras || [];
      case 'aliases':
        return sellerAliases || [];
      case 'colors':
        return colorCodes || [];
      default:
        return [];
    }
  }, [activeTab, carrierDataByType, products, productValues, packageExtras, sellerAliases, colorCodes]);

  // Get current raw data and setup pagination
  const currentRawData = getRawData();
  const pagination = usePagination(currentRawData, itemsPerPage);

  // Calculate tab counts - only when data actually changes
  const tabCounts = useMemo(() => {
    if (!dataLoaded) {
      return {
        carriers: 0,
        dhl: 0,
        sf: 0,
        china_post: 0,
        yun: 0,
        '4px': 0,
        products: 0,
        values: 0,
        extras: 0,
        aliases: 0,
        colors: 0
      };
    }
    
    return {
      carriers: carrierDataByType.carriers.length,
      dhl: carrierDataByType.dhl.length,
      sf: carrierDataByType.sf.length,
      china_post: carrierDataByType.china_post.length,
      yun: carrierDataByType.yun.length,
      '4px': carrierDataByType['4px'].length,
      products: products?.length || 0,
      values: productValues?.length || 0,
      extras: packageExtras?.length || 0,
      aliases: sellerAliases?.length || 0,
      colors: colorCodes?.length || 0
    };
  }, [dataLoaded, carrierDataByType, products, productValues, packageExtras, sellerAliases, colorCodes]);

  // Tabs configuration - memoized
  const tabs = useMemo(() => [
    { id: 'carriers', label: 'All Carriers', count: tabCounts.carriers },
    { id: 'dhl', label: 'DHL', count: tabCounts.dhl },
    { id: 'sf', label: 'SF Express', count: tabCounts.sf },
    { id: 'china_post', label: 'China Post', count: tabCounts.china_post },
    { id: 'yun', label: 'YUN Express', count: tabCounts.yun },
    { id: '4px', label: '4PX', count: tabCounts['4px'] },
    { id: 'products', label: 'Products', count: tabCounts.products },
    { id: 'values', label: 'Values', count: tabCounts.values },
    { id: 'extras', label: 'Extras', count: tabCounts.extras },
    { id: 'aliases', label: 'Seller Aliases', count: tabCounts.aliases },
    { id: 'colors', label: 'Color Codes', count: tabCounts.colors }
  ], [tabCounts]);

  // Handle tab change
  const handleTabChange = useCallback((tabId: DataType) => {
    setActiveTab(tabId);
  }, []);

  // Get the import data type based on active tab
  const getImportDataType = (): ImportDataType | undefined => {
    switch (activeTab) {
      case 'sf':
        return 'sf-express';
      case 'yun':
        return 'yun';
      case 'dhl':
        return 'dhl';
      case 'china_post':
        return 'china-post';
      case '4px':
        return '4px';
      case 'products':
        return 'products';
      case 'values':
        return 'values';
      case 'extras':
        return 'extras';
      case 'aliases':
        return 'aliases';
      case 'colors':
        return 'colors';
      default:
        return undefined;
    }
  };

  // Handle opening import dialog
  const handleOpenImportDialog = useCallback(() => {
    setIsImportDialogOpen(true);
  }, []);

  // Handle import success
  const handleImportSuccess = useCallback(async () => {
    showNotification('success', 'Data imported successfully');
    
    // Refresh data store to reflect changes
    try {
      const dataType = getImportDataType();
      if (dataType) {
        await useDataStore.getState().refreshAfterImport(dataType);
      }
    } catch (error) {
      showNotification('error', 'Failed to refresh data after import');
    }
  }, [activeTab]);

  // Show notification
  const showNotification = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // Handle cell saving for inline editing (placeholder for future implementation)
  const handleSaveCell = useCallback(async () => {
    // TODO: Implement actual data update functionality
    showNotification('success', 'Data updated successfully (demo)');
  }, [showNotification]);

  // Handle file import
  const handleImport = useCallback(async (file: File) => {
    try {
      const text = await readFileAsText(file);
      const format = detectFileFormat(file);
      
      if (format === 'unknown') {
        showNotification('error', 'Unsupported file format. Please use CSV or TSV files.');
        return;
      }

      const parseResult = format === 'csv' ? parseCSV(text) : parseTSV(text);
      
      if (parseResult.errors.length > 0) {
        showNotification('error', `Import failed: ${parseResult.errors.join(', ')}`);
        return;
      }

      if (parseResult.warnings.length > 0) {
        showNotification('success', `Import completed with ${parseResult.warnings.length} warnings`);
      }

      showNotification('success', `Successfully imported ${parseResult.data.length} records`);
      
    } catch (error) {
      showNotification('error', 'Failed to import file');
    }
  }, [showNotification]);

  // Handle export
  const handleExport = useCallback((format: 'csv' | 'tsv') => {
    const data = currentRawData as any[]; // Cast to any[] to handle different data types
    const filename = `${activeTab}_data_${new Date().toISOString().split('T')[0]}.${format}`;
    
    if (format === 'csv') {
      exportToCSV(data, filename);
    } else {
      exportToTSV(data, filename);
    }
    
    showNotification('success', `Data exported successfully`);
  }, [activeTab, currentRawData, showNotification]);

  // Custom pagination component
  const PaginationControls = () => {
    if (pagination.totalPages <= 1) return null;

    return (
      <div className="flex items-center justify-between mt-4 p-4 bg-gray-800/50 rounded-lg border border-cyan-500/30">
        <div className="flex items-center space-x-4">
          <span className="text-cyan-100 text-sm">
            Page {pagination.currentPage + 1} of {pagination.totalPages}
          </span>
          <span className="text-cyan-300 text-sm">
            ({pagination.totalItems} total items)
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          <CyberButton
            onClick={pagination.prevPage}
            disabled={!pagination.hasPrev}
            className="px-3 py-1 text-sm"
          >
            Previous
          </CyberButton>
          
          <div className="flex space-x-1">
            {[...Array(Math.min(pagination.totalPages, 5))].map((_, i) => {
              const pageNum = i;
              const isActive = pageNum === pagination.currentPage;
              
              return (
                <button
                  key={i}
                  onClick={() => pagination.goToPage(pageNum)}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    isActive
                      ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-500/50'
                      : 'text-cyan-300 hover:bg-cyan-500/20'
                  }`}
                >
                  {pageNum + 1}
                </button>
              );
            })}
          </div>
          
          <CyberButton
            onClick={pagination.nextPage}
            disabled={!pagination.hasNext}
            className="px-3 py-1 text-sm"
          >
            Next
          </CyberButton>
        </div>
      </div>
    );
  };

  // Search component
  const SearchControls = () => (
    <div className="mb-4 flex items-center space-x-4">
      <div className="flex-1">
        <input
          type="text"
          placeholder={getSearchPlaceholder()}
          value={pagination.searchTerm}
          onChange={(e) => pagination.setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 bg-gray-800/50 border border-cyan-500/30 rounded-lg text-cyan-100 placeholder-cyan-300/60 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400"
        />
      </div>
      <div className="flex space-x-2">
        {getImportDataType() && (
          <CyberButton
            onClick={handleOpenImportDialog}
            className="px-4 py-2 text-sm bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-500/50 flex items-center space-x-2"
          >
            <CloudArrowUpIcon className="w-4 h-4" />
            <span>Import</span>
          </CyberButton>
        )}
        <CyberButton
          onClick={() => handleExport('csv')}
          className="px-4 py-2 text-sm bg-magenta-500/20 hover:bg-magenta-500/30 border-magenta-500/50"
        >
          Export CSV
        </CyberButton>
        <CyberButton
          onClick={() => handleExport('tsv')}
          className="px-4 py-2 text-sm bg-magenta-500/20 hover:bg-magenta-500/30 border-magenta-500/50"
        >
          Export TSV
        </CyberButton>
      </div>
    </div>
  );

  // Column definitions
  const carrierColumns: ColumnDef<CarrierPrice>[] = [
    {
      accessorKey: 'carrier_code',
      header: 'Carrier',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100 bg-cyan-500/20 px-2 py-1 rounded text-sm">
          {row.getValue('carrier_code')}
        </span>
      ),
    },
    {
      accessorKey: 'country',
      header: 'Country',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('country')}</span>
      ),
    },
    {
      accessorKey: 'states_province',
      header: 'State/Province',
      cell: ({ row }) => (
        <span className="text-cyan-300">{row.getValue('states_province') || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'shipping_method',
      header: 'Shipping Method',
      cell: ({ row }) => (
        <span className="text-cyan-300">{row.getValue('shipping_method')}</span>
      ),
    },
    {
      accessorKey: 'min_weight',
      header: 'Min Weight (kg)',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('min_weight')}</span>
      ),
    },
    {
      accessorKey: 'max_weight',
      header: 'Max Weight (kg)',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('max_weight')}</span>
      ),
    },
    {
      accessorKey: 'shipping_cost',
      header: 'Shipping Cost (USD)',
      cell: ({ row }) => {
        const rmbCost = row.getValue('shipping_cost') as number;
        const usdCost = convertRmbToUsd(rmbCost);
        return (
          <span className="text-green-400 font-mono">
            ${usdCost.toFixed(2)}
          </span>
        );
      },
    },
    {
      accessorKey: 'dealing_fee',
      header: 'Dealing Fee (USD)',
      cell: ({ row }) => {
        const rmbValue = row.getValue('dealing_fee') as number;
        if (!rmbValue) return <span className="text-gray-400">N/A</span>;
        const usdValue = convertRmbToUsd(rmbValue);
        return (
          <span className="text-yellow-400 font-mono">
            ${usdValue.toFixed(2)}
          </span>
        );
      },
    },
    {
      accessorKey: 'extra_fee',
      header: 'Extra Fee (USD)',
      cell: ({ row }) => {
        const rmbValue = row.getValue('extra_fee') as number;
        if (!rmbValue) return <span className="text-gray-400">N/A</span>;
        const usdValue = convertRmbToUsd(rmbValue);
        return (
          <span className="text-orange-400 font-mono">
            ${usdValue.toFixed(2)}
          </span>
        );
      },
    },
    {
      accessorKey: 'po_box',
      header: 'PO Box',
      cell: ({ row }) => {
        const value = row.getValue('po_box') as boolean | null;
        if (value === true) {
          return <span className="text-green-400 font-medium">Yes</span>;
        } else if (value === false) {
          return <span className="text-red-400 font-medium">No</span>;
        } else {
          return <span className="text-gray-400">N/A</span>;
        }
      },
    },
    {
      accessorKey: 'district',
      header: 'District',
      cell: ({ row }) => (
        <span className="text-cyan-300">{row.getValue('district') || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'postal_code',
      header: 'Postal Code',
      cell: ({ row }) => {
        const postalCode = row.getValue('postal_code');
        if (!postalCode) return <span className="text-cyan-300">N/A</span>;
        
        const postalCodeStr = String(postalCode);
        const truncated = postalCodeStr.length > 80 
          ? `${postalCodeStr.substring(0, 80)}...` 
          : postalCodeStr;
          
        return (
          <span 
            className="text-cyan-300 whitespace-nowrap overflow-hidden text-ellipsis max-w-[200px] inline-block" 
            title={postalCodeStr}
          >
            {truncated}
          </span>
        );
      },
    },
    {
      accessorKey: 'note_json',
      header: 'Notes',
      cell: ({ row }) => (
        <span className="text-cyan-200">{row.getValue('note_json') || 'N/A'}</span>
      ),
    },
  ];

  const productColumns: ColumnDef<Product>[] = [
    {
      accessorKey: 'product_type',
      header: 'Product Type',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('product_type')}</span>
      ),
    },
    {
      accessorKey: 'size',
      header: 'Size',
      cell: ({ row }) => (
        <span className="text-cyan-300">{row.getValue('size')}</span>
      ),
    },
    {
      accessorKey: 'weight',
      header: 'Weight (kg)',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('weight')}</span>
      ),
    },
    {
      accessorKey: 'cmb',
      header: 'CMB',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('cmb')}</span>
      ),
    },
    {
      accessorKey: 'air_bubble_bag_size',
      header: 'Air Bubble Bag Size',
      cell: ({ row }) => (
        <span className="text-cyan-200">{row.getValue('air_bubble_bag_size') || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'string_bag_size',
      header: 'String Bag Size',
      cell: ({ row }) => (
        <span className="text-cyan-200">{row.getValue('string_bag_size') || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'qty_per_package',
      header: 'Qty per Package',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('qty_per_package')}</span>
      ),
    },
    {
      accessorKey: 'chinese_name',
      header: 'Chinese Name',
      cell: ({ row }) => (
        <span className="text-cyan-200">{row.getValue('chinese_name')}</span>
      ),
    },
    {
      accessorKey: 'hs_code',
      header: 'HS Code',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('hs_code')}</span>
      ),
    },
  ];

  const productValueColumns: ColumnDef<ProductValues>[] = [
    {
      accessorKey: 'product_type',
      header: 'Product Type',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('product_type')}</span>
      ),
    },
    {
      accessorKey: 'country_code',
      header: 'Country Code',
      cell: ({ row }) => (
        <span className="text-cyan-300">{row.getValue('country_code')}</span>
      ),
    },
    {
      accessorKey: 'product_value',
      header: 'Product Value',
      cell: ({ row }) => (
        <span className="text-green-400 font-mono">${row.getValue('product_value')}</span>
      ),
    },
    {
      accessorKey: 'shipment_required_value',
      header: 'Shipment Required Value',
      cell: ({ row }) => (
        <span className="text-yellow-400 font-mono">${row.getValue('shipment_required_value')}</span>
      ),
    },
  ];

  const packageExtraColumns: ColumnDef<PackageExtraItem>[] = [
    {
      accessorKey: 'product_type',
      header: 'Product Type',
      cell: ({ row }) => (
        <span className="font-mono text-cyan-300">{row.getValue('product_type')}</span>
      ),
    },
    {
      accessorKey: 'size',
      header: 'Size',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('size') || 'N/A'}</span>
      ),
    },
    {
      accessorKey: 'weight',
      header: 'Weight (kg)',
      cell: ({ row }) => (
        <span className="text-cyan-100 font-mono">{row.getValue('weight')}</span>
      ),
    },
  ];

  const sellerAliasColumns: ColumnDef<SellerAlias>[] = [
    {
      accessorKey: 'seller_name',
      header: 'Seller Name',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('seller_name')}</span>
      ),
    },
    {
      accessorKey: 'seller_alias',
      header: 'Seller Alias',
      cell: ({ row }) => (
        <span className="font-mono text-cyan-300 bg-cyan-500/20 px-2 py-1 rounded text-sm">
          {row.getValue('seller_alias')}
        </span>
      ),
    },
    {
      accessorKey: 'has_package_insert',
      header: 'Package Insert',
      cell: ({ row }) => {
        const value = row.getValue('has_package_insert') as boolean;
        return (
          <span className={`font-medium ${value ? 'text-green-400' : 'text-gray-400'}`}>
            {value ? 'Yes' : 'No'}
          </span>
        );
      },
    },
  ];

  const colorCodeColumns: ColumnDef<ColorCode>[] = [
    {
      accessorKey: 'color_name',
      header: 'Color Name',
      cell: ({ row }) => (
        <span className="font-medium text-cyan-100">{row.getValue('color_name')}</span>
      ),
    },
    {
      accessorKey: 'color_code',
      header: 'Color Code',
      cell: ({ row }) => (
        <span className="font-mono text-magenta-300 bg-magenta-500/20 px-2 py-1 rounded text-sm">
          {row.getValue('color_code')}
        </span>
      ),
    },
  ];

  // Get current columns based on active tab
  const getCurrentColumns = useCallback(() => {
    switch (activeTab) {
      case 'carriers':
      case 'dhl':
      case 'sf':
      case 'china_post':
      case 'yun':
      case '4px':
        return carrierColumns;
      case 'products':
        return productColumns;
      case 'values':
        return productValueColumns;
      case 'extras':
        return packageExtraColumns;
      case 'aliases':
        return sellerAliasColumns;
      case 'colors':
        return colorCodeColumns;
      default:
        return carrierColumns;
    }
  }, [activeTab]);

  // Get search placeholder
  const getSearchPlaceholder = useCallback(() => {
    switch (activeTab) {
      case 'carriers':
        return 'Search carriers, countries, shipping methods, weight ranges...';
      case 'dhl':
        return 'Search DHL services, countries, shipping methods, weight ranges...';
      case 'sf':
        return 'Search SF Express services, countries, shipping methods, weight ranges...';
      case 'china_post':
        return 'Search China Post services, countries, shipping methods, weight ranges...';
      case 'yun':
        return 'Search YUN Express services, countries, shipping methods, weight ranges...';
      case '4px':
        return 'Search 4PX services, countries, shipping methods, weight ranges...';
      case 'products':
        return 'Search product types, sizes, weights, HS codes, Chinese names...';
      case 'values':
        return 'Search product types, country codes, product values...';
      case 'extras':
        return 'Search package extras, product types, sizes, weights...';
      case 'aliases':
        return 'Search seller names, aliases...';
      case 'colors':
        return 'Search color names, color codes...';
      default:
        return 'Search...';
    }
  }, [activeTab]);

  if (isLoading || !dataLoaded || pagination.isProcessing || exchangeLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-cyan-100 text-lg mb-4">Loading data...</div>
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 text-lg mb-4">Error: {error}</div>
          <CyberButton
            onClick={() => {
              setDataLoaded(false);
              useDataStore.getState().loadAllData();
            }}
            className="bg-red-500/20 hover:bg-red-500/30 border-red-500/50"
          >
            Retry
          </CyberButton>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 relative">
      {/* Animated background */}
      <div className="fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-gray-900 to-black" />
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:radial-gradient(ellipse_at_center,white,transparent)]" />
      </div>

      {/* Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 p-4 rounded-lg ${
          notification.type === 'success' ? 'bg-green-500/20 text-green-100' : 'bg-red-500/20 text-red-100'
        } border ${
          notification.type === 'success' ? 'border-green-500/30' : 'border-red-500/30'
        }`}>
          {notification.message}
        </div>
      )}

      {/* Settings Panel */}
      <SettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      {/* Content */}
      <div className="relative z-10 p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8 flex justify-between items-center">
            <div>
              <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-400 mb-2">
                Data Management
              </h1>
              <p className="text-cyan-100/80 text-lg">
                Manage carrier pricing, products, and package data
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <CyberButton
                variant="outline"
                onClick={() => useDataStore.getState().clearCacheAndRefresh()}
                className="flex items-center space-x-2"
              >
                <span>Refresh Data</span>
              </CyberButton>
              <CyberButton
                variant="outline"
                onClick={() => setIsSettingsOpen(true)}
                className="flex items-center space-x-2"
              >
                <Cog6ToothIcon className="h-5 w-5" />
                <span>Settings</span>
              </CyberButton>
            </div>
          </div>

          {/* Tabs */}
          <div className="mb-8">
            <div className="flex flex-wrap gap-1 bg-gray-900/50 p-1 rounded-lg border border-cyan-500/30">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id as DataType)}
                  className={`px-4 py-2 rounded-md font-medium transition-all duration-200 ${
                    activeTab === tab.id
                      ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-500/30'
                      : 'text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/10'
                  }`}
                  disabled={isLoading}
                >
                  {tab.label}
                  <span className="ml-2 text-sm opacity-60">
                    ({tab.count})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <CyberCard className="p-6">
            <SearchControls />
            <CyberTable
              data={pagination.paginatedData}
              columns={getCurrentColumns() as any[]}
              searchPlaceholder={getSearchPlaceholder()}
              pageSize={Math.min(itemsPerPage || 20, 50)} // Limit to max 50 rows per page
              enableGlobalFilter={false} // Disable built-in search since we have our own
              enableAdvancedFilter={true}
              enableInlineEdit={enableInlineEdit}
              onSaveCell={handleSaveCell}
              onExport={handleExport}
              onImport={handleImport}
            />
            <PaginationControls />
          </CyberCard>
        </div>
      </div>

      {/* Import Dialog */}
      <ImportDialog
        isOpen={isImportDialogOpen}
        onClose={() => setIsImportDialogOpen(false)}
        onImportSuccess={handleImportSuccess}
        initialDataType={getImportDataType()}
      />
    </div>
  );
};

export default DataManagementPage; 