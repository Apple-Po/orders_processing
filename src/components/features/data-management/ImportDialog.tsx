import React, { useState, useCallback, useRef, useEffect } from 'react';
import { CyberButton } from '@/components/ui/cyber-button';
import { CyberCard } from '@/components/ui/cyber-card';
import { ImportPreview } from './ImportPreview';
import { XMarkIcon, CloudArrowUpIcon, DocumentTextIcon, InformationCircleIcon } from '@heroicons/react/24/outline';
import type { ImportDataType } from '@/app/api/data/import/configs';

interface ImportConfig {
  dataType: ImportDataType;
  displayName: string;
  sampleHeaders: string[];
  description: string;
}

interface ImportConfigs {
  carriers: ImportConfig[];
  products: ImportConfig[];
  mappings: ImportConfig[];
}

interface ImportValidationError {
  row: number;
  field: string;
  value: any;
  message: string;
}

interface ImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
  initialDataType?: ImportDataType;
}

export const ImportDialog: React.FC<ImportDialogProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  initialDataType
}) => {
  const [selectedDataType, setSelectedDataType] = useState<ImportDataType | null>(initialDataType || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [importConfigs, setImportConfigs] = useState<ImportConfigs | null>(null);
  const [activeTab, setActiveTab] = useState<'carriers' | 'products' | 'mappings'>('carriers');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load import configurations
  useEffect(() => {
    const loadConfigs = async () => {
      try {
        const response = await fetch('/api/data/import');
        if (response.ok) {
          const data = await response.json();
          setImportConfigs(data.configs);
        }
      } catch (error) {
        console.error('Failed to load import configurations:', error);
      }
    };

    if (isOpen) {
      loadConfigs();
    }
  }, [isOpen]);

  // Set initial tab based on data type
  useEffect(() => {
    if (initialDataType && importConfigs) {
      if (['sf-express', 'yun', 'dhl', 'china-post', '4px'].includes(initialDataType)) {
        setActiveTab('carriers');
      } else if (['products', 'values', 'extras'].includes(initialDataType)) {
        setActiveTab('products');
      } else if (['aliases', 'colors'].includes(initialDataType)) {
        setActiveTab('mappings');
      }
      setSelectedDataType(initialDataType);
    }
  }, [initialDataType, importConfigs]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  }, []);

  const handleFileSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a CSV file');
      return;
    }
    
    setSelectedFile(file);
    setValidationResult(null);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const validateData = async () => {
    if (!selectedFile || !selectedDataType) return;

    setIsValidating(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('dataType', selectedDataType);
      formData.append('preview', 'true');

      const response = await fetch('/api/data/import', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      setValidationResult(result);
    } catch (error) {
      console.error('Validation error:', error);
      setValidationResult({
        success: false,
        message: 'Failed to validate data'
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleImport = async () => {
    if (!selectedFile || !selectedDataType || !validationResult?.success) return;

    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('dataType', selectedDataType);

      const response = await fetch('/api/data/import', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();
      
      if (result.success) {
        onImportSuccess();
        onClose();
      } else {
        setValidationResult(result);
      }
    } catch (error) {
      console.error('Import error:', error);
      setValidationResult({
        success: false,
        message: 'Failed to import data'
      });
    } finally {
      setIsImporting(false);
    }
  };

  const reset = () => {
    setSelectedFile(null);
    setValidationResult(null);
    setSelectedDataType(initialDataType || null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getSelectedConfig = () => {
    if (!selectedDataType || !importConfigs) return null;
    const allConfigs = [...importConfigs.carriers, ...importConfigs.products, ...importConfigs.mappings];
    return allConfigs.find(config => config.dataType === selectedDataType);
  };

  if (!isOpen || !importConfigs) return null;

  const selectedConfig = getSelectedConfig();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-6xl max-h-[90vh] mx-4 bg-gray-900 rounded-lg border border-cyan-500/30 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-cyan-500/30">
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-400">
            Import Data
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/20 rounded-lg transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex">
          {/* Sidebar */}
          <div className="w-80 border-r border-cyan-500/30 p-6 space-y-6">
            {/* Data Type Selection */}
            <div>
              <h3 className="text-cyan-100 font-semibold mb-4">Select Data Type</h3>
              
              {/* Category Tabs */}
              <div className="flex space-x-1 mb-4">
                {(['carriers', 'products', 'mappings'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1 text-sm rounded transition-colors ${
                      activeTab === tab
                        ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-500/50'
                        : 'text-cyan-300 hover:bg-cyan-500/10'
                    }`}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
              
              {/* Data Type Options */}
              <div className="space-y-2">
                {importConfigs[activeTab].map((config) => (
                  <button
                    key={config.dataType}
                    onClick={() => setSelectedDataType(config.dataType)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedDataType === config.dataType
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-100'
                        : 'border-gray-600 text-cyan-300 hover:bg-gray-800/50 hover:border-cyan-500/30'
                    }`}
                  >
                    <div className="font-medium">{config.displayName}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Type Info */}
            {selectedConfig && (
              <CyberCard className="p-4">
                <div className="flex items-start space-x-2 mb-3">
                  <InformationCircleIcon className="w-5 h-5 text-cyan-400 mt-0.5" />
                  <div>
                    <h4 className="text-cyan-100 font-medium">{selectedConfig.displayName}</h4>
                    <p className="text-sm text-cyan-300 mt-1">{selectedConfig.description}</p>
                  </div>
                </div>
                
                <div className="mt-3">
                  <div className="text-sm text-cyan-300 mb-2">Expected Headers:</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedConfig.sampleHeaders.map((header) => (
                      <span
                        key={header}
                        className="px-2 py-1 text-xs bg-gray-700 text-cyan-200 rounded border border-gray-600"
                      >
                        {header}
                      </span>
                    ))}
                  </div>
                </div>
              </CyberCard>
            )}
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              {/* File Upload */}
              <CyberCard className="p-6">
                <h3 className="text-cyan-100 font-semibold mb-4">Upload CSV File</h3>
                
                <div
                  className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                    dragActive 
                      ? 'border-cyan-400 bg-cyan-400/5' 
                      : 'border-cyan-500/30 hover:border-cyan-400/50'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleFileInputChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={!selectedDataType}
                  />
                  
                  <CloudArrowUpIcon className="w-12 h-12 text-cyan-400 mx-auto mb-4" />
                  
                  {selectedFile ? (
                    <div>
                      <div className="text-cyan-100 font-medium flex items-center justify-center">
                        <DocumentTextIcon className="w-5 h-5 mr-2" />
                        {selectedFile.name}
                      </div>
                      <div className="text-sm text-cyan-300 mt-1">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-cyan-100 font-medium mb-2">
                        {selectedDataType ? 'Drop your CSV file here or click to browse' : 'Select a data type first'}
                      </div>
                      <div className="text-sm text-cyan-300">
                        Maximum file size: 10 MB
                      </div>
                    </div>
                  )}
                </div>

                {selectedFile && selectedDataType && (
                  <div className="flex justify-between mt-4">
                    <CyberButton
                      variant="outline"
                      onClick={reset}
                      className="text-gray-300 hover:text-white"
                    >
                      Reset
                    </CyberButton>
                    <CyberButton
                      onClick={validateData}
                      disabled={isValidating}
                      className="bg-cyan-500/20 hover:bg-cyan-500/30"
                    >
                      {isValidating ? 'Validating...' : 'Validate Data'}
                    </CyberButton>
                  </div>
                )}
              </CyberCard>

              {/* Import Preview */}
              {validationResult && (
                <ImportPreview
                  data={validationResult.previewData || []}
                  errors={validationResult.errors || []}
                  warnings={validationResult.warnings || []}
                  totalRows={validationResult.totalRows || 0}
                  validRows={validationResult.validRows || 0}
                  invalidRows={validationResult.invalidRows || 0}
                  isLoading={isValidating}
                />
              )}

              {/* Import Button */}
              {validationResult?.success && (
                <div className="flex justify-end">
                  <CyberButton
                    onClick={handleImport}
                    disabled={isImporting}
                    className="bg-green-500/20 hover:bg-green-500/30 border-green-500/50"
                  >
                    {isImporting ? 'Importing...' : `Import ${validationResult.validRows} Records`}
                  </CyberButton>
                </div>
              )}

              {/* Error Message */}
              {validationResult && !validationResult.success && (
                <CyberCard className="p-4 bg-red-500/10 border-red-500/30">
                  <div className="text-red-400 font-medium">Import Failed</div>
                  <div className="text-red-200 text-sm mt-1">{validationResult.message}</div>
                </CyberCard>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};