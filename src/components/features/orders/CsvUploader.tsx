'use client'

import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import Papa from 'papaparse'
import { z } from 'zod'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberSpinner } from '@/components/ui/cyber-loading'
// Removed shipping method + country validation - this is now handled during optimization stage

// Zod schema for OD export validation
const OrderRowSchema = z.object({
  'Supplier': z.string().min(1, 'Supplier is required'),
  'Seller': z.string().min(1, 'Seller is required'),
  'Order #': z.string().min(1, 'Order # is required'),
  'Product Type': z.string().min(1, 'Product Type is required'),
  'Variant Name': z.string().optional(),
  'Color': z.string().min(1, 'Color is required'),
  'Quantity': z.string().regex(/^\d+$/, 'Quantity must be a number'),
  'P. Order #': z.string().optional(),
  'Eu SIZE': z.string().min(1, 'EU SIZE is required'),
  'Weight Kg': z.string().default(''),
  'cmb': z.string().optional(),
  'shipping method': z.enum(['Standard', 'Express'], { 
    errorMap: () => ({ message: 'Shipping method must be Standard or Express' })
  }),
  'Shipping Full Name': z.string().min(1, 'Shipping name is required'),
  'Shipping Address 1': z.string().min(1, 'Shipping address is required'),
  'Shipping Address 2': z.string().optional(),
  'Shipping City': z.string().min(1, 'Shipping city is required'),
  'Shipping State/Province': z.string().optional(),
  'Shipping Postal Code': z.string().min(1, 'Postal code is required'),
  'Shipping Country': z.string().length(2, 'Country must be 2-letter code'),
  'Shipping Phone': z.string().optional(),
  'Email Address': z.string().optional(),
  'EU Country': z.string().optional(),
  'Old Tracking Numbers': z.string().optional()
})
// Note: Shipping method + country compatibility validation moved to optimization stage

export type OrderRow = z.infer<typeof OrderRowSchema>

interface ValidationError {
  row: number
  field: string
  message: string
  value: string
}

interface CsvUploaderProps {
  onDataParsed: (data: OrderRow[], errors: ValidationError[]) => void
  onUploadStart?: () => void
  onUploadComplete?: () => void
}

export default function CsvUploader({ onDataParsed, onUploadStart, onUploadComplete }: CsvUploaderProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [fileName, setFileName] = useState<string | null>(null)
  const [parseErrors, setParseErrors] = useState<ValidationError[]>([])
  const [fileInfo, setFileInfo] = useState<{ size: number; rows: number } | null>(null)

  // Reset function to clear all states
  const resetUploader = useCallback(() => {
    setIsProcessing(false)
    setUploadProgress(0)
    setFileName(null)
    setParseErrors([])
    setFileInfo(null)
  }, [])

  const validateData = useCallback((data: unknown[]): { validRows: OrderRow[], errors: ValidationError[] } => {
    const validRows: OrderRow[] = []
    const errors: ValidationError[] = []

    data.forEach((row, index) => {
      // Skip completely empty rows
      if (!row || (typeof row === 'object' && Object.values(row).every(val => !val || String(val).trim() === ''))) {
        return
      }

      try {
        const validatedRow = OrderRowSchema.parse(row)
        validRows.push(validatedRow)
      } catch (error) {
        if (error instanceof z.ZodError) {
          // Create a "best effort" order object with available data
          const rawRow = row as any
          const partialOrder: any = {
            'Supplier': rawRow['Supplier'] || '',
            'Seller': rawRow['Seller'] || '',
            'Order #': rawRow['Order #'] || `INVALID-${index + 2}`,
            'Product Type': rawRow['Product Type'] || '',
            'Variant Name': rawRow['Variant Name'] || '',
            'Color': rawRow['Color'] || '',
            'Quantity': rawRow['Quantity'] || '',
            'P. Order #': rawRow['P. Order #'] || '',
            'Eu SIZE': rawRow['Eu SIZE'] || '',
            'Weight Kg': rawRow['Weight Kg'] || '', // Allow empty weights
            'cmb': rawRow['cmb'] || '',
            'shipping method': rawRow['shipping method'] || '',
            'Shipping Full Name': rawRow['Shipping Full Name'] || '',
            'Shipping Address 1': rawRow['Shipping Address 1'] || '',
            'Shipping Address 2': rawRow['Shipping Address 2'] || '',
            'Shipping City': rawRow['Shipping City'] || '',
            'Shipping State/Province': rawRow['Shipping State/Province'] || '',
            'Shipping Postal Code': rawRow['Shipping Postal Code'] || '',
            'Shipping Country': rawRow['Shipping Country'] || '',
            'Shipping Phone': rawRow['Shipping Phone'] || '',
            'Email Address': rawRow['Email Address'] || '',
            'EU Country': rawRow['EU Country'] || '',
            'Old Tracking Numbers': rawRow['Old Tracking Numbers'] || ''
          }

          // Add the partial order so it can be validated later
          validRows.push(partialOrder as OrderRow)

          // Still track validation errors for reference
          error.errors.forEach(err => {
            errors.push({
              row: index + 2, // +2 to account for header row and 0-based index
              field: err.path.join('.'),
              message: err.message,
              value: String(rawRow[err.path[0]] || '')
            })
          })
        }
      }
    })

    return { validRows, errors }
  }, [])

  const detectDelimiter = useCallback((text: string): string => {
    const firstLine = text.split('\n')[0]
    const commaCount = (firstLine.match(/,/g) || []).length
    const tabCount = (firstLine.match(/\t/g) || []).length
    
    // If we have more tabs than commas, likely TSV
    if (tabCount > commaCount) {
      return '\t'
    }
    return ','
  }, [])

  const processFile = useCallback(async (file: File) => {
    setIsProcessing(true)
    setUploadProgress(0)
    setFileName(file.name)
    setParseErrors([])
    onUploadStart?.()

    try {
      const text = await file.text()
      const delimiter = detectDelimiter(text)
      
      setUploadProgress(25)

      Papa.parse(text, {
        header: true,
        delimiter,
        skipEmptyLines: true,
        transformHeader: (header: string) => header.trim(),
        complete: (results) => {
          setUploadProgress(50)
          
          const { validRows, errors } = validateData(results.data)
          
          setUploadProgress(75)
          
          setFileInfo({
            size: file.size,
            rows: results.data.length
          })
          
          setParseErrors(errors)
          onDataParsed(validRows, errors)
          
          setUploadProgress(100)
          
          setTimeout(() => {
            setIsProcessing(false)
            onUploadComplete?.()
          }, 500)
        },
        error: (error: any) => {
          console.error('Parse error:', error)
          setParseErrors([{
            row: 0,
            field: 'file',
            message: `Parse error: ${error.message}`,
            value: file.name
          }])
          setIsProcessing(false)
        }
      })
    } catch (error) {
      console.error('File processing error:', error)
      setParseErrors([{
        row: 0,
        field: 'file',
        message: `File processing error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        value: file.name
      }])
      setIsProcessing(false)
    }
  }, [detectDelimiter, validateData, onDataParsed, onUploadStart, onUploadComplete])

  // Manual file input handler as backup
  const handleFileInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      processFile(file)
    }
  }, [processFile])

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: (acceptedFiles, rejectedFiles) => {
      console.log('Dropzone onDrop called:', { acceptedFiles, rejectedFiles })
      if (acceptedFiles.length > 0) {
        processFile(acceptedFiles[0])
      } else if (rejectedFiles.length > 0) {
        setParseErrors([{
          row: 0,
          field: 'file',
          message: `File rejected: ${rejectedFiles[0].errors.map(e => e.message).join(', ')}`,
          value: rejectedFiles[0].file.name
        }])
      }
    },
    accept: {
      'text/csv': ['.csv'],
      'text/tab-separated-values': ['.tsv'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    maxFiles: 1,
    disabled: isProcessing,
    noClick: false,
    noKeyboard: false,
    multiple: false
  })

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="space-y-6">
      <CyberCard title="Upload Order Data">
        <div
          {...getRootProps()}
          className={`
            border-3 border-dashed rounded-[20px] p-20 transition-all duration-300 cursor-pointer relative
            ${isDragActive 
              ? 'border-cyber-magenta bg-cyber-magenta/5 shadow-[0_0_50px_rgba(255,0,255,0.3)] -translate-y-2' 
              : 'border-cyber-blue bg-cyber-blue/5 hover:border-cyber-magenta hover:bg-cyber-magenta/5'
            }
            ${isProcessing ? 'pointer-events-none opacity-50' : 'hover:scale-[1.02]'}
          `}
          onClick={!isProcessing ? open : undefined}
        >
          <input {...getInputProps()} />
          <div className="text-center pointer-events-none">
            <div className="text-6xl mb-4 animate-float">📁</div>
            <h3 className="text-2xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent mb-2">
              {isDragActive ? 'Drop CSV/TSV Files Here' : 'Upload OrderDesk Export'}
            </h3>
            <p className="text-gray-400 mb-4">
              Supports CSV, TSV, XLS, and XLSX formats
            </p>
            <p className="text-sm text-gray-500">
              Auto-detects delimiter type (comma or tab)
            </p>
            {!isProcessing && (
              <div className="mt-4 space-y-2">
                <span className="inline-block px-4 py-2 bg-cyber-blue/20 rounded-lg text-cyber-blue text-sm font-semibold">
                  Click to browse files
                </span>
                {(fileName || parseErrors.length > 0) && (
                  <div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        resetUploader()
                      }}
                      className="text-xs text-gray-400 hover:text-cyber-magenta underline"
                    >
                      Reset uploader
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Manual file input as backup */}
        {!isProcessing && (
          <div className="mt-4 text-center">
            <label className="cursor-pointer">
              <input
                type="file"
                accept=".csv,.tsv,.xls,.xlsx"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <CyberButton variant="outline" size="sm">
                Or click here to browse files
              </CyberButton>
            </label>
          </div>
        )}

        {isProcessing && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-center space-x-3">
              <CyberSpinner size="lg" />
              <span className="text-cyber-blue">Processing {fileName}...</span>
            </div>
            <div className="bg-cyber-dark/50 rounded-[12px] p-4">
              <div className="flex justify-between text-sm text-gray-400 mb-2">
                <span>Upload Progress</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-cyber-blue to-cyber-magenta h-2 rounded-full transition-all duration-500"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {fileInfo && !isProcessing && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-cyber-blue">{fileName}</div>
              <div className="text-sm text-gray-400">File Name</div>
            </div>
            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-cyber-blue">{formatFileSize(fileInfo.size)}</div>
              <div className="text-sm text-gray-400">File Size</div>
            </div>
            <div className="bg-cyber-dark/30 rounded-[12px] p-4 text-center">
              <div className="text-2xl font-bold text-cyber-blue">{fileInfo.rows.toLocaleString()}</div>
              <div className="text-sm text-gray-400">Rows Processed</div>
            </div>
          </div>
        )}
      </CyberCard>

      {parseErrors.length > 0 && (
        <CyberCard title="Data Validation Errors">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-red-400">
                Found {parseErrors.length} validation {parseErrors.length === 1 ? 'error' : 'errors'}
              </p>
              <CyberButton 
                variant="outline" 
                onClick={() => {
                  const csvContent = parseErrors.map(error => 
                    `${error.row},${error.field},${error.message},${error.value}`
                  ).join('\n')
                  const blob = new Blob([`Row,Field,Error,Value\n${csvContent}`], { type: 'text/csv' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'validation_errors.csv'
                  a.click()
                  URL.revokeObjectURL(url)
                }}
              >
                Download Errors CSV
              </CyberButton>
            </div>
            
            <div className="max-h-96 overflow-y-auto space-y-2 pr-2">
              {parseErrors.map((error, index) => (
                <div key={index} className="bg-red-900/20 border border-red-500/30 rounded-[12px] p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-red-400 font-mono text-sm">Row {error.row}</span>
                        <span className="text-gray-400">•</span>
                        <span className="text-cyan-400 font-mono text-sm">{error.field}</span>
                      </div>
                      <p className="text-red-300 text-sm">{error.message}</p>
                      {error.value && (
                        <p className="text-gray-400 text-xs mt-1 font-mono">
                          Value: &quot;{error.value}&quot;
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CyberCard>
      )}
    </div>
  )
} 