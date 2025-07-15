'use client';

import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { cn } from '@/lib/utils';
import { Upload, File, X, AlertCircle, CheckCircle } from 'lucide-react';

interface CyberUploadZoneProps {
  onDrop: (files: File[]) => void;
  accept?: Record<string, string[]>;
  maxFiles?: number;
  maxSize?: number;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  title?: string;
  description?: string;
  multiple?: boolean;
}

export const CyberUploadZone = React.forwardRef<HTMLDivElement, CyberUploadZoneProps>(
  ({ 
    onDrop, 
    accept = {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/tab-separated-values': ['.tsv'],
    },
    maxFiles = 5,
    maxSize = 10 * 1024 * 1024, // 10MB
    disabled = false,
    loading = false,
    className,
    title = 'Drop CSV Files Here',
    description = 'Or click to browse',
    multiple = true,
    ...props 
  }, ref) => {
    const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
    const [errors, setErrors] = useState<string[]>([]);

    const handleDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
      setErrors([]);
      
      if (rejectedFiles.length > 0) {
        const errorMessages = rejectedFiles.map(({ file, errors }) => {
          const errorTypes = errors.map((e: any) => e.code).join(', ');
          return `${file.name}: ${errorTypes}`;
        });
        setErrors(errorMessages);
      }

      if (acceptedFiles.length > 0) {
        setUploadedFiles(acceptedFiles);
        onDrop(acceptedFiles);
      }
    }, [onDrop]);

    const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
      onDrop: handleDrop,
      accept,
      maxFiles,
      maxSize,
      disabled: disabled || loading,
      multiple,
    });

    const removeFile = (fileToRemove: File) => {
      const newFiles = uploadedFiles.filter(file => file !== fileToRemove);
      setUploadedFiles(newFiles);
      onDrop(newFiles);
    };

    const clearAll = () => {
      setUploadedFiles([]);
      setErrors([]);
      onDrop([]);
    };

    const getZoneStyles = () => {
      if (disabled || loading) return 'border-gray-600 bg-gray-900/20 cursor-not-allowed';
      if (isDragReject) return 'border-red-500 bg-red-500/10 shadow-[0_0_30px_rgba(239,68,68,0.3)]';
      if (isDragActive) return 'border-cyber-magenta bg-cyber-magenta/5 shadow-cyber-glow-magenta -translate-y-2';
      return 'border-cyber-blue bg-cyber-blue/5 hover:border-cyber-magenta hover:bg-cyber-magenta/5 hover:shadow-cyber-glow-sm';
    };

    return (
      <div ref={ref} className={cn('space-y-4', className)} {...props}>
        {/* Upload Zone */}
        <div
          {...getRootProps()}
          className={cn(
            'relative border-3 border-dashed rounded-cyber-lg p-cyber-xl transition-all duration-300 cursor-pointer',
            getZoneStyles()
          )}
        >
          <input {...getInputProps()} />
          
          {/* Animated background effect */}
          <div className="absolute inset-0 rounded-cyber-lg overflow-hidden">
            <div className="absolute inset-0 bg-gradient-radial from-cyber-blue/5 to-transparent animate-pulse-glow" />
          </div>
          
          {/* Content */}
          <div className="relative z-10 text-center">
            {loading ? (
              <div className="space-y-4">
                <div className="mx-auto w-16 h-16 border-4 border-cyber-blue border-t-transparent rounded-full animate-spin" />
                <p className="text-cyber-lg text-cyber-blue">Processing files...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="mx-auto w-16 h-16 flex items-center justify-center">
                  <Upload 
                    className={cn(
                      'w-16 h-16 animate-float',
                      isDragActive ? 'text-cyber-magenta' : 'text-cyber-blue'
                    )} 
                  />
                </div>
                
                <div className="space-y-2">
                  <h3 className={cn(
                    'text-cyber-xl font-bold text-gradient-cyber',
                    isDragActive && 'text-glow-magenta'
                  )}>
                    {isDragActive ? 'Drop files now!' : title}
                  </h3>
                  
                  <p className="text-text-secondary text-cyber-base">
                    {description}
                  </p>
                  
                  <div className="text-cyber-sm text-text-muted">
                    <p>Supported formats: CSV, TSV, Excel</p>
                    <p>Max size: {Math.round(maxSize / 1024 / 1024)}MB per file</p>
                    {multiple && <p>Max files: {maxFiles}</p>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Error Messages */}
        {errors.length > 0 && (
          <div className="space-y-2">
            {errors.map((error, index) => (
              <div key={index} className="flex items-center space-x-2 text-red-400 text-cyber-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </div>
            ))}
          </div>
        )}

        {/* Uploaded Files */}
        {uploadedFiles.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-cyber-lg font-semibold text-cyber-blue">
                Uploaded Files ({uploadedFiles.length})
              </h4>
              <button
                onClick={clearAll}
                className="text-cyber-sm text-text-muted hover:text-red-400 transition-colors"
              >
                Clear All
              </button>
            </div>
            
            <div className="space-y-2">
              {uploadedFiles.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-cyber-surface/50 rounded-cyber-md border border-gray-700"
                >
                  <div className="flex items-center space-x-3">
                    <File className="w-5 h-5 text-cyber-blue" />
                    <div>
                      <p className="text-cyber-sm font-medium text-text-primary">
                        {file.name}
                      </p>
                      <p className="text-cyber-xs text-text-muted">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <button
                      onClick={() => removeFile(file)}
                      className="text-text-muted hover:text-red-400 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
);

CyberUploadZone.displayName = 'CyberUploadZone'; 