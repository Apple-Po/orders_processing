import { OrderRow } from '@/components/features/orders/CsvUploader'
import { POrderGenerationResult } from './porder-generator'
import { SecureStorage, DataSanitizer } from './security/client-encryption'

interface StoredProcessingSession {
  id: string
  timestamp: Date
  processingDate: Date
  processingDateLabel: string
  originalOrders: OrderRow[]
  processingResult: POrderGenerationResult
  uploadFileName?: string
  notes?: string
}

interface ProcessingSessionSummary {
  id: string
  timestamp: Date
  processingDate: Date
  processingDateLabel: string
  totalOrders: number
  generatedPOrders: number
  skippedOrders: number
  successRate: number
  uploadFileName?: string
  notes?: string
}

class IndexedDBStorage {
  private dbName = 'OrderProcessingDB'
  private version = 1
  private db: IDBDatabase | null = null
  private isInitialized = false

  // Check if we're in browser environment
  private get isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined'
  }

  async init(): Promise<void> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available in this environment')
      return
    }

    if (this.isInitialized && this.db) {
      return
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version)

      request.onerror = () => {
        reject(new Error('Failed to open IndexedDB'))
      }

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result
        this.isInitialized = true
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // Create object stores
        if (!db.objectStoreNames.contains('processingSessions')) {
          const sessionStore = db.createObjectStore('processingSessions', { keyPath: 'id' })
          sessionStore.createIndex('timestamp', 'timestamp', { unique: false })
          sessionStore.createIndex('processingDate', 'processingDate', { unique: false })
        }

        if (!db.objectStoreNames.contains('orderData')) {
          const orderStore = db.createObjectStore('orderData', { keyPath: 'sessionId' })
          orderStore.createIndex('sessionId', 'sessionId', { unique: false })
        }

        if (!db.objectStoreNames.contains('exportHistory')) {
          const exportStore = db.createObjectStore('exportHistory', { keyPath: 'id' })
          exportStore.createIndex('exportedAt', 'exportedAt', { unique: false })
          exportStore.createIndex('format', 'format', { unique: false })
        }
      }
    })
  }

  async storeProcessingSession(
    processingDate: Date,
    processingDateLabel: string,
    originalOrders: OrderRow[],
    processingResult: POrderGenerationResult,
    uploadFileName?: string,
    notes?: string
  ): Promise<string> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - session not stored')
      return `session_${Date.now()}`
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    const timestamp = new Date()

    // Sanitize sensitive data before storage
    const sanitizedOrders = DataSanitizer.removeSensitiveFields(originalOrders, ['email', 'phone'])
    const sanitizedResult = DataSanitizer.removeSensitiveFields(processingResult, ['email', 'phone'])

    const session: StoredProcessingSession = {
      id: sessionId,
      timestamp,
      processingDate,
      processingDateLabel,
      originalOrders: sanitizedOrders,
      processingResult: sanitizedResult,
      uploadFileName,
      notes
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readwrite')
      const store = transaction.objectStore('processingSessions')
      const request = store.add(session)

      request.onerror = () => {
        reject(new Error('Failed to store processing session'))
      }

      request.onsuccess = () => {
        resolve(sessionId)
      }
    })
  }

  async getProcessingSession(sessionId: string): Promise<StoredProcessingSession | null> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - returning null')
      return null
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readonly')
      const store = transaction.objectStore('processingSessions')
      const request = store.get(sessionId)

      request.onerror = () => {
        reject(new Error('Failed to retrieve processing session'))
      }

      request.onsuccess = () => {
        resolve(request.result || null)
      }
    })
  }

  async getAllProcessingSessions(): Promise<ProcessingSessionSummary[]> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - returning empty array')
      return []
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readonly')
      const store = transaction.objectStore('processingSessions')
      const index = store.index('timestamp')
      const request = index.openCursor(null, 'prev') // Most recent first

      const sessions: ProcessingSessionSummary[] = []

      request.onerror = () => {
        reject(new Error('Failed to retrieve processing sessions'))
      }

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result
        if (cursor) {
          const session: StoredProcessingSession = cursor.value
          sessions.push({
            id: session.id,
            timestamp: session.timestamp,
            processingDate: session.processingDate,
            processingDateLabel: session.processingDateLabel,
            totalOrders: session.processingResult.stats.totalOrders,
            generatedPOrders: session.processingResult.stats.generatedPOrders,
            skippedOrders: session.processingResult.stats.skippedOrders,
            successRate: (session.processingResult.stats.generatedPOrders / session.processingResult.stats.totalOrders) * 100,
            uploadFileName: session.uploadFileName,
            notes: session.notes
          })
          cursor.continue()
        } else {
          resolve(sessions)
        }
      }
    })
  }

  async deleteProcessingSession(sessionId: string): Promise<void> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - delete operation skipped')
      return
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readwrite')
      const store = transaction.objectStore('processingSessions')
      const request = store.delete(sessionId)

      request.onerror = () => {
        reject(new Error('Failed to delete processing session'))
      }

      request.onsuccess = () => {
        resolve()
      }
    })
  }

  async getSessionsByDateRange(startDate: Date, endDate: Date): Promise<ProcessingSessionSummary[]> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - returning empty array')
      return []
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readonly')
      const store = transaction.objectStore('processingSessions')
      const index = store.index('processingDate')
      const range = IDBKeyRange.bound(startDate, endDate)
      const request = index.openCursor(range)

      const sessions: ProcessingSessionSummary[] = []

      request.onerror = () => {
        reject(new Error('Failed to retrieve sessions by date range'))
      }

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result
        if (cursor) {
          const session: StoredProcessingSession = cursor.value
          sessions.push({
            id: session.id,
            timestamp: session.timestamp,
            processingDate: session.processingDate,
            processingDateLabel: session.processingDateLabel,
            totalOrders: session.processingResult.stats.totalOrders,
            generatedPOrders: session.processingResult.stats.generatedPOrders,
            skippedOrders: session.processingResult.stats.skippedOrders,
            successRate: (session.processingResult.stats.generatedPOrders / session.processingResult.stats.totalOrders) * 100,
            uploadFileName: session.uploadFileName,
            notes: session.notes
          })
          cursor.continue()
        } else {
          resolve(sessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()))
        }
      }
    })
  }

  async updateSessionNotes(sessionId: string, notes: string): Promise<void> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - update operation skipped')
      return
    }

    if (!this.db) {
      await this.init()
    }

    const session = await this.getProcessingSession(sessionId)
    if (!session) {
      throw new Error('Session not found')
    }

    session.notes = notes

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions'], 'readwrite')
      const store = transaction.objectStore('processingSessions')
      const request = store.put(session)

      request.onerror = () => {
        reject(new Error('Failed to update session notes'))
      }

      request.onsuccess = () => {
        resolve()
      }
    })
  }

  async exportSessionToCSV(sessionId: string): Promise<string> {
    const session = await this.getProcessingSession(sessionId)
    if (!session) {
      throw new Error('Session not found')
    }

    const headers = [
      'Session ID',
      'Processing Date',
      'Original Order #',
      'Supplier',
      'Seller',
      'Product Type',
      'Eu SIZE',
      'Color',
      'Quantity',
      'P.Order#',
      'Order Count',
      'Item Count',
      'Total Items',
      'Eligible',
      'Skip Reason',
      'Shipping Method',
      'Shipping Full Name',
      'Shipping Address 1',
      'Shipping City',
      'Shipping Country'
    ]

    const rows = session.processingResult.processedOrders.map(order => [
      sessionId,
      session.processingDate.toISOString().split('T')[0],
      order.originalOrder['Order #'],
      order.originalOrder.Supplier,
      order.originalOrder.Seller,
      order.originalOrder['Product Type'],
      order.originalOrder['Eu SIZE'],
      order.originalOrder.Color,
      order.originalOrder.Quantity,
      order.pOrderNumber || '',
      order.orderCount?.toString() || '',
      order.itemCount?.toString() || '',
      order.totalItems?.toString() || '',
      order.eligibleForPOrder ? 'Yes' : 'No',
      order.skipReason || '',
      order.originalOrder['shipping method'],
      order.originalOrder['Shipping Full Name'],
      order.originalOrder['Shipping Address 1'],
      order.originalOrder['Shipping City'],
      order.originalOrder['Shipping Country']
    ])

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
  }

  async getStorageStats(): Promise<{
    totalSessions: number
    totalOrders: number
    totalGeneratedPOrders: number
    oldestSession: Date | null
    newestSession: Date | null
    storageSize: number
  }> {
    if (!this.isBrowser) {
      return {
        totalSessions: 0,
        totalOrders: 0,
        totalGeneratedPOrders: 0,
        oldestSession: null,
        newestSession: null,
        storageSize: 0
      }
    }

    const sessions = await this.getAllProcessingSessions()
    
    let totalOrders = 0
    let totalGeneratedPOrders = 0
    let oldestSession: Date | null = null
    let newestSession: Date | null = null

    sessions.forEach(session => {
      totalOrders += session.totalOrders
      totalGeneratedPOrders += session.generatedPOrders
      
      if (!oldestSession || session.timestamp < oldestSession) {
        oldestSession = session.timestamp
      }
      
      if (!newestSession || session.timestamp > newestSession) {
        newestSession = session.timestamp
      }
    })

    // Estimate storage size (rough calculation)
    const storageSize = sessions.length * 1024 * 10 // ~10KB per session estimate

    return {
      totalSessions: sessions.length,
      totalOrders,
      totalGeneratedPOrders,
      oldestSession,
      newestSession,
      storageSize
    }
  }

  async clearAllData(): Promise<void> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - clear operation skipped')
      return
    }

    if (!this.db) {
      await this.init()
    }

    if (!this.db) {
      throw new Error('Database not initialized')
    }

    // Also clear encrypted localStorage data
    await SecureStorage.clear()

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['processingSessions', 'exportHistory'], 'readwrite')
      
      // Clear all object stores
      transaction.objectStore('processingSessions').clear()
      transaction.objectStore('exportHistory').clear()

      transaction.onerror = () => {
        reject(new Error('Failed to clear all data'))
      }

      transaction.oncomplete = () => {
        resolve()
      }
    })
  }

  /**
   * Save export history
   */
  async saveExportHistory(history: any[]): Promise<void> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - export history not saved')
      return
    }

    if (!this.db) await this.init()
    
    if (!this.db) {
      throw new Error('Database not initialized')
    }

    const transaction = this.db!.transaction(['exportHistory'], 'readwrite')
    const store = transaction.objectStore('exportHistory')
    
    // Clear existing history first
    await store.clear()
    
    // Sanitize export history before storage
    const sanitizedHistory = DataSanitizer.removeSensitiveFields(history, ['email', 'phone', 'address'])
    
    // Add all history items
    for (const item of sanitizedHistory) {
      await store.add(item)
    }
  }

  /**
   * Get export history
   */
  async getExportHistory(): Promise<any[]> {
    if (!this.isBrowser) {
      console.warn('IndexedDB not available - returning empty export history')
      return []
    }

    if (!this.db) await this.init()
    
    if (!this.db) {
      throw new Error('Database not initialized')
    }

    const transaction = this.db!.transaction(['exportHistory'], 'readonly')
    const store = transaction.objectStore('exportHistory')
    
    return new Promise((resolve, reject) => {
      const request = store.getAll()
      
      request.onsuccess = () => {
        resolve(request.result || [])
      }
      
      request.onerror = () => {
        reject(new Error('Failed to retrieve export history'))
      }
    })
  }
}

// Singleton instance
export const indexedDBStorage = new IndexedDBStorage()

// Initialize only in browser environment
if (typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined') {
  // Initialize when actually needed, not immediately
  indexedDBStorage.init().catch(console.error)
}

export type { StoredProcessingSession, ProcessingSessionSummary } 