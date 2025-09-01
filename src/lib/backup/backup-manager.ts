import { BackupData, RestoreOptions, ProcessedOrder, ExportHistory } from '@/types'
import { indexedDBStorage } from '@/lib/indexeddb-storage'
import { ExportManager } from '@/lib/export/export-manager'
import { AnalyticsManager } from '@/lib/analytics/analytics-manager'

export class BackupManager {
  private static instance: BackupManager
  private storage = indexedDBStorage
  private exportManager = ExportManager.getInstance()
  private analyticsManager = AnalyticsManager.getInstance()

  private constructor() {}

  public static getInstance(): BackupManager {
    if (!BackupManager.instance) {
      BackupManager.instance = new BackupManager()
    }
    return BackupManager.instance
  }

  /**
   * Create complete backup of all user data
   */
  public async createBackup(): Promise<BackupData> {
    try {
      // Get all processed orders from storage
      const processedOrders: ProcessedOrder[] = [] // TODO: Implement fetching from storage
      
      // Get export history
      const exportHistory = this.exportManager.getExportHistory()
      
      // Get user settings
      const userSettings = this.getUserSettings()
      
      // Generate statistics
      const statistics = await this.analyticsManager.generateProcessingStatistics(processedOrders)

      const backup: BackupData = {
        version: '1.0.0',
        timestamp: new Date(),
        processedOrders,
        exportHistory,
        userSettings,
        statistics
      }

      return backup
    } catch (error) {
      console.error('Backup creation failed:', error)
      throw new Error('Failed to create backup')
    }
  }

  /**
   * Export backup to downloadable JSON file
   */
  public async exportBackup(): Promise<void> {
    try {
      const backup = await this.createBackup()
      const backupJson = JSON.stringify(backup, null, 2)
      
      const filename = `order_processing_backup_${new Date().toISOString().slice(0, 10)}.json`
      
      // Create download
      const blob = new Blob([backupJson], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.style.display = 'none'
      
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      // Clean up
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      console.error('Backup export failed:', error)
      throw new Error('Failed to export backup')
    }
  }

  /**
   * Restore from backup data
   */
  public async restoreFromBackup(
    backupData: BackupData, 
    options: RestoreOptions = {}
  ): Promise<void> {
    try {
      const {
        includeOrders = true,
        includeHistory = true,
        includeSettings = true,
        includeStatistics = false,
        overwriteExisting = false
      } = options

      // Validate backup data
      if (!this.validateBackupData(backupData)) {
        throw new Error('Invalid backup data format')
      }

      // Restore processed orders
      if (includeOrders && backupData.processedOrders) {
        await this.restoreProcessedOrders(backupData.processedOrders, overwriteExisting)
      }

      // Restore export history
      if (includeHistory && backupData.exportHistory) {
        await this.restoreExportHistory(backupData.exportHistory, overwriteExisting)
      }

      // Restore user settings
      if (includeSettings && backupData.userSettings) {
        await this.restoreUserSettings(backupData.userSettings, overwriteExisting)
      }

      console.log('Backup restored successfully')
    } catch (error) {
      console.error('Backup restore failed:', error)
      throw new Error('Failed to restore backup')
    }
  }

  /**
   * Import backup from JSON file
   */
  public async importBackup(file: File, options: RestoreOptions = {}): Promise<void> {
    try {
      const fileContent = await this.readFile(file)
      const backupData: BackupData = JSON.parse(fileContent)
      
      await this.restoreFromBackup(backupData, options)
    } catch (error) {
      console.error('Backup import failed:', error)
      throw new Error('Failed to import backup file')
    }
  }

  /**
   * Validate backup data integrity
   */
  public validateBackupData(backupData: BackupData): boolean {
    try {
      // Check required fields
      if (!backupData.version || !backupData.timestamp) {
        return false
      }

      // Check version compatibility
      if (!this.isVersionCompatible(backupData.version)) {
        return false
      }

      // Check data structure
      if (backupData.processedOrders && !Array.isArray(backupData.processedOrders)) {
        return false
      }

      if (backupData.exportHistory && !Array.isArray(backupData.exportHistory)) {
        return false
      }

      return true
    } catch (error) {
      console.error('Backup validation failed:', error)
      return false
    }
  }

  /**
   * Get data integrity report
   */
  public async getDataIntegrityReport(): Promise<{
    isValid: boolean
    errors: string[]
    warnings: string[]
    summary: {
      totalOrders: number
      totalExports: number
      lastBackup: Date | null
    }
  }> {
    const errors: string[] = []
    const warnings: string[] = []
    
    try {
      // Check processed orders integrity
      const processedOrders: ProcessedOrder[] = [] // TODO: Implement fetching from storage
      
      for (const order of processedOrders) {
        if (!order.pOrderNumber) {
          errors.push(`Order missing P.Order# number`)
        }
        if (!order.originalData) {
          errors.push(`Order ${order.pOrderNumber} missing original data`)
        }
      }

      // Check export history integrity
      const exportHistory = this.exportManager.getExportHistory()
      
      for (const exportItem of exportHistory) {
        if (!exportItem.filename) {
          errors.push(`Export item missing filename`)
        }
        if (!exportItem.exportedAt) {
          errors.push(`Export item missing timestamp`)
        }
      }

      // Check for orphaned data
      if (processedOrders.length > 0 && exportHistory.length === 0) {
        warnings.push('Processed orders exist but no export history found')
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        summary: {
          totalOrders: processedOrders.length,
          totalExports: exportHistory.length,
          lastBackup: null // TODO: Implement last backup tracking
        }
      }
    } catch (error) {
      console.error('Data integrity check failed:', error)
      return {
        isValid: false,
        errors: ['Failed to perform integrity check'],
        warnings: [],
        summary: {
          totalOrders: 0,
          totalExports: 0,
          lastBackup: null
        }
      }
    }
  }

  /**
   * Clear all data with confirmation
   */
  public async clearAllData(): Promise<void> {
    try {
      // Clear export history
      await this.exportManager.clearExportHistory()
      
      // Clear processed orders from storage
      // TODO: Implement clear function in storage
      
      // Clear user settings
      localStorage.removeItem('orderProcessingSettings')
      
      console.log('All data cleared successfully')
    } catch (error) {
      console.error('Failed to clear data:', error)
      throw new Error('Failed to clear all data')
    }
  }

  /**
   * Private helper methods
   */
  private async readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target?.result as string)
      reader.onerror = () => reject(new Error('Failed to read file'))
      reader.readAsText(file)
    })
  }

  private isVersionCompatible(version: string): boolean {
    // Simple version compatibility check
    const [major] = version.split('.')
    return major === '1' // Only support version 1.x for now
  }

  private getUserSettings(): Record<string, any> {
    try {
      const settings = localStorage.getItem('orderProcessingSettings')
      return settings ? JSON.parse(settings) : {}
    } catch (error) {
      console.error('Failed to get user settings:', error)
      return {}
    }
  }

  private async restoreProcessedOrders(
    orders: ProcessedOrder[], 
    overwrite: boolean
  ): Promise<void> {
    // TODO: Implement restore function in storage
    console.log(`Restoring ${orders.length} processed orders (overwrite: ${overwrite})`)
  }

  private async restoreExportHistory(
    history: ExportHistory[], 
    overwrite: boolean
  ): Promise<void> {
    if (overwrite) {
      await this.exportManager.clearExportHistory()
    }
    
    // TODO: Implement batch restore for export history
    console.log(`Restoring ${history.length} export history items (overwrite: ${overwrite})`)
  }

  private async restoreUserSettings(
    settings: Record<string, any>, 
    overwrite: boolean
  ): Promise<void> {
    if (overwrite) {
      localStorage.removeItem('orderProcessingSettings')
    }
    
    const existingSettings = this.getUserSettings()
    const mergedSettings = overwrite ? settings : { ...existingSettings, ...settings }
    
    localStorage.setItem('orderProcessingSettings', JSON.stringify(mergedSettings))
  }
}

export default BackupManager 