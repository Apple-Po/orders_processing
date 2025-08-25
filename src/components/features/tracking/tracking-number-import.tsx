'use client'

import { useState, useRef } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CyberProgress } from '@/components/ui/cyber-loading'
import { Upload, Download, FileSpreadsheet, CheckCircle, AlertCircle } from 'lucide-react'
import { TrackingNumberService, TrackingNumberData, TrackingNumberExportItem } from '@/lib/tracking/tracking-number-service'
import { ProcessedOrder } from '@/types'
import { cn } from '@/lib/utils'

interface TrackingNumberImportProps {
  processedOrders: ProcessedOrder[]
  onImportComplete?: (trackingData: TrackingNumberData[]) => void
  className?: string
}

export function TrackingNumberImport({ 
  processedOrders, 
  onImportComplete,
  className 
}: TrackingNumberImportProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [importedData, setImportedData] = useState<TrackingNumberData[]>([])
  const [exportData, setExportData] = useState<TrackingNumberExportItem[]>([])
  const [status, setStatus] = useState<{
    type: 'success' | 'error' | 'info' | null
    message: string
  }>({ type: null, message: '' })
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const trackingService = TrackingNumberService.getInstance()

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setStatus({
        type: 'error',
        message: 'Please select an Excel (.xlsx) file'
      })
      return
    }

    setIsProcessing(true)
    setProgress(0)
    setStatus({ type: 'info', message: 'Importing tracking numbers...' })

    try {
      // Parse the tracking number file
      setProgress(25)
      const trackingData = await trackingService.parseTrackingNumberFile(file)
      
      if (trackingData.length === 0) {
        setStatus({
          type: 'error',
          message: 'No tracking numbers found in the file. Please check the file format.'
        })
        return
      }

      setImportedData(trackingData)
      setProgress(50)
      setStatus({ type: 'info', message: 'Matching with orders...' })

      // Match with processed orders and generate export data
      setProgress(75)
      const exportItems = await trackingService.generateTrackingExport(
        trackingData,
        processedOrders
      )
      
      setExportData(exportItems)
      setProgress(100)
      
      setStatus({
        type: 'success',
        message: `Successfully imported ${trackingData.length} tracking numbers and matched ${exportItems.length} orders`
      })

      // Notify parent component
      onImportComplete?.(trackingData)
      
    } catch (error) {
      console.error('Error importing tracking numbers:', error)
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to import tracking numbers'
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const handleExportTracking = () => {
    if (exportData.length === 0) {
      setStatus({
        type: 'error',
        message: 'No tracking data to export. Please import tracking numbers first.'
      })
      return
    }

    try {
      // Generate Excel file
      const arrayBuffer = trackingService.exportToXLSX(exportData)
      const blob = new Blob([arrayBuffer], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      })
      
      // Download the file
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = trackingService.generateExportFilename()
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setStatus({
        type: 'success',
        message: 'Tracking numbers exported successfully'
      })
    } catch (error) {
      console.error('Error exporting tracking numbers:', error)
      setStatus({
        type: 'error',
        message: 'Failed to export tracking numbers'
      })
    }
  }

  return (
    <CyberCard title="Tracking Number Import" glow className={cn('w-full', className)}>
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-cyan-400 mb-4">
          <FileSpreadsheet className="h-5 w-5" />
          <p className="text-gray-400">
            Import tracking numbers from Dianxiaomi portal and generate tracking file
          </p>
        </div>
        {/* File Import Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <input
              type="file"
              accept=".xlsx"
              onChange={handleFileSelect}
              ref={fileInputRef}
              className="hidden"
              disabled={isProcessing}
            />
            
            <CyberButton
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
            >
              <Upload className="h-4 w-4 mr-2" />
              {isProcessing ? 'Processing...' : 'Import Tracking Numbers'}
            </CyberButton>

            {exportData.length > 0 && (
              <CyberButton
                onClick={handleExportTracking}
                variant="outline"
                className="border-cyan-500 text-cyan-400 hover:bg-cyan-500 hover:text-black"
              >
                <Download className="h-4 w-4 mr-2" />
                Export Tracking File
              </CyberButton>
            )}
          </div>

          {/* Progress Bar */}
          {isProcessing && (
            <div className="space-y-2">
              <CyberProgress value={progress} className="w-full" />
              <p className="text-sm text-gray-400">Processing... {progress}%</p>
            </div>
          )}

          {/* Status Messages */}
          {status.type && (
            <div className={cn(
              'border rounded-lg p-4 flex items-start gap-3',
              status.type === 'success' && 'border-green-500 bg-green-500/10',
              status.type === 'error' && 'border-red-500 bg-red-500/10',
              status.type === 'info' && 'border-blue-500 bg-blue-500/10'
            )}>
              {status.type === 'success' && <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />}
              {status.type === 'error' && <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />}
              {status.type === 'info' && <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />}
              <p className={cn(
                'text-sm',
                status.type === 'success' && 'text-green-400',
                status.type === 'error' && 'text-red-400',
                status.type === 'info' && 'text-blue-400'
              )}>
                {status.message}
              </p>
            </div>
          )}
        </div>

        {/* Summary Stats */}
        {(importedData.length > 0 || exportData.length > 0) && (
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-700">
            <div className="text-center space-y-2">
              <p className="text-2xl font-bold text-cyan-400">
                {importedData.length}
              </p>
              <p className="text-sm text-gray-400">
                Tracking Numbers Imported
              </p>
            </div>
            
            <div className="text-center space-y-2">
              <p className="text-2xl font-bold text-green-400">
                {exportData.length}
              </p>
              <p className="text-sm text-gray-400">
                Orders Matched
              </p>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-gray-800/50 rounded-lg p-4 space-y-2">
          <h4 className="font-semibold text-cyan-400">Instructions:</h4>
          <ul className="text-sm text-gray-300 space-y-1 list-disc list-inside">
            <li>Upload the Excel file downloaded from Dianxiaomi portal</li>
            <li>File should contain tracking numbers in column B and shipment numbers in column D</li>
            <li>The system will automatically match tracking numbers with your processed orders</li>
            <li>Export the generated tracking file with order numbers, tracking numbers, and URLs</li>
          </ul>
        </div>
      </div>
    </CyberCard>
  )
}

export default TrackingNumberImport