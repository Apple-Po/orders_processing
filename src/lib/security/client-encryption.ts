/**
 * Client-side encryption utilities for sensitive data storage
 */

// Simple encryption/decryption using Web Crypto API
export class ClientEncryption {
  private static encoder = new TextEncoder()
  private static decoder = new TextDecoder()

  static async generateKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256,
      },
      true,
      ['encrypt', 'decrypt']
    )
  }

  static async exportKey(key: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('raw', key)
    return btoa(String.fromCharCode(...new Uint8Array(exported)))
  }

  static async importKey(keyData: string): Promise<CryptoKey> {
    const keyBytes = Uint8Array.from(atob(keyData), c => c.charCodeAt(0))
    return await crypto.subtle.importKey(
      'raw',
      keyBytes,
      'AES-GCM',
      true,
      ['encrypt', 'decrypt']
    )
  }

  static async encrypt(data: string, key: CryptoKey): Promise<{ encrypted: string; iv: string }> {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encoded = this.encoder.encode(data)
    
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv,
      },
      key,
      encoded
    )

    return {
      encrypted: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
      iv: btoa(String.fromCharCode(...iv))
    }
  }

  static async decrypt(encryptedData: string, iv: string, key: CryptoKey): Promise<string> {
    const encryptedBytes = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0))
    const ivBytes = Uint8Array.from(atob(iv), c => c.charCodeAt(0))

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes,
      },
      key,
      encryptedBytes
    )

    return this.decoder.decode(decrypted)
  }
}

// Secure session storage wrapper
export class SecureStorage {
  private static encryptionKey: CryptoKey | null = null

  private static async getOrCreateKey(): Promise<CryptoKey> {
    if (this.encryptionKey) {
      return this.encryptionKey
    }

    // Try to load existing key from sessionStorage
    const storedKey = sessionStorage.getItem('__app_enc_key')
    if (storedKey) {
      try {
        this.encryptionKey = await ClientEncryption.importKey(storedKey)
        return this.encryptionKey
      } catch (error) {
        console.warn('Failed to import stored key, generating new one')
      }
    }

    // Generate new key
    this.encryptionKey = await ClientEncryption.generateKey()
    const exportedKey = await ClientEncryption.exportKey(this.encryptionKey)
    sessionStorage.setItem('__app_enc_key', exportedKey)
    
    return this.encryptionKey
  }

  static async setItem(key: string, value: any): Promise<void> {
    try {
      const encKey = await this.getOrCreateKey()
      const serialized = JSON.stringify(value)
      const { encrypted, iv } = await ClientEncryption.encrypt(serialized, encKey)
      
      localStorage.setItem(`__enc_${key}`, JSON.stringify({ encrypted, iv }))
    } catch (error) {
      console.error('Failed to encrypt and store data:', error)
      // Fallback to regular storage with warning
      console.warn('Falling back to unencrypted storage for key:', key)
      localStorage.setItem(key, JSON.stringify(value))
    }
  }

  static async getItem<T>(key: string): Promise<T | null> {
    try {
      const encKey = await this.getOrCreateKey()
      const storedData = localStorage.getItem(`__enc_${key}`)
      
      if (!storedData) {
        // Try fallback to unencrypted storage
        const fallbackData = localStorage.getItem(key)
        return fallbackData ? JSON.parse(fallbackData) : null
      }

      const { encrypted, iv } = JSON.parse(storedData)
      const decrypted = await ClientEncryption.decrypt(encrypted, iv, encKey)
      return JSON.parse(decrypted)
    } catch (error) {
      console.error('Failed to decrypt stored data:', error)
      // Try fallback to unencrypted storage
      try {
        const fallbackData = localStorage.getItem(key)
        return fallbackData ? JSON.parse(fallbackData) : null
      } catch {
        return null
      }
    }
  }

  static async removeItem(key: string): Promise<void> {
    localStorage.removeItem(`__enc_${key}`)
    localStorage.removeItem(key) // Also remove any unencrypted version
  }

  static async clear(): Promise<void> {
    // Clear all encrypted items
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith('__enc_')) {
        keysToRemove.push(key)
      }
    }
    
    keysToRemove.forEach(key => localStorage.removeItem(key))
    
    // Clear session encryption key
    sessionStorage.removeItem('__app_enc_key')
    this.encryptionKey = null
  }
}

// Data sanitization utilities
export class DataSanitizer {
  static sanitizeForDisplay(data: any): any {
    if (typeof data === 'string') {
      return data.replace(/<[^>]*>/g, '') // Remove HTML tags
    }
    
    if (Array.isArray(data)) {
      return data.map(item => this.sanitizeForDisplay(item))
    }
    
    if (data && typeof data === 'object') {
      const sanitized: any = {}
      for (const [key, value] of Object.entries(data)) {
        sanitized[key] = this.sanitizeForDisplay(value)
      }
      return sanitized
    }
    
    return data
  }

  static removeSensitiveFields(data: any, sensitiveFields: string[] = []): any {
    const defaultSensitive = ['password', 'secret', 'token', 'key', 'auth']
    const allSensitive = [...defaultSensitive, ...sensitiveFields]
    
    if (Array.isArray(data)) {
      return data.map(item => this.removeSensitiveFields(item, sensitiveFields))
    }
    
    if (data && typeof data === 'object') {
      const cleaned: any = {}
      for (const [key, value] of Object.entries(data)) {
        const keyLower = key.toLowerCase()
        const isSensitive = allSensitive.some(sensitive => keyLower.includes(sensitive))
        
        if (!isSensitive) {
          cleaned[key] = this.removeSensitiveFields(value, sensitiveFields)
        }
      }
      return cleaned
    }
    
    return data
  }
}