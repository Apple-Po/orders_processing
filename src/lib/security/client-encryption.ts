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
    return btoa(String.fromCharCode(...Array.from(new Uint8Array(exported))))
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
      encrypted: btoa(String.fromCharCode(...Array.from(new Uint8Array(encrypted)))),
      iv: btoa(String.fromCharCode(...Array.from(iv)))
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

// Key derivation utilities
export class KeyDerivation {
  private static encoder = new TextEncoder()

  // Derive key from user credentials using PBKDF2
  static async deriveKeyFromCredentials(email: string, password: string, salt?: Uint8Array): Promise<{ key: CryptoKey; salt: Uint8Array }> {
    // Generate or use provided salt
    const keySalt = salt || crypto.getRandomValues(new Uint8Array(16))
    
    // Create base key from password
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      this.encoder.encode(password + email), // Include email for uniqueness
      'PBKDF2',
      false,
      ['deriveKey']
    )

    // Derive actual encryption key
    const derivedKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: keySalt,
        iterations: 100000, // Strong iteration count
        hash: 'SHA-256'
      },
      keyMaterial,
      {
        name: 'AES-GCM',
        length: 256
      },
      false, // Not extractable for security
      ['encrypt', 'decrypt']
    )

    return { key: derivedKey, salt: keySalt }
  }

  // Generate a secure random key (fallback when user credentials not available)
  static async generateSecureKey(): Promise<{ key: CryptoKey; keyData: Uint8Array }> {
    const keyData = crypto.getRandomValues(new Uint8Array(32)) // 256-bit key
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      'AES-GCM',
      false, // Not extractable
      ['encrypt', 'decrypt']
    )
    return { key, keyData }
  }
}

// Secure session storage wrapper
export class SecureStorage {
  private static encryptionKey: CryptoKey | null = null
  private static keyDerivationSalt: Uint8Array | null = null
  private static isAuthenticated = false

  // Initialize with user credentials for key derivation
  static async initializeWithCredentials(email: string, password: string): Promise<void> {
    try {
      // Try to load existing salt
      const storedSalt = localStorage.getItem('__key_salt')
      let salt: Uint8Array | undefined

      if (storedSalt) {
        try {
          salt = Uint8Array.from(atob(storedSalt), c => c.charCodeAt(0))
        } catch (error) {
          console.warn('Failed to parse stored salt, generating new one')
        }
      }

      const { key, salt: derivationSalt } = await KeyDerivation.deriveKeyFromCredentials(email, password, salt)
      this.encryptionKey = key
      this.keyDerivationSalt = derivationSalt
      this.isAuthenticated = true

      // Store salt for future use (not sensitive)
      if (!storedSalt) {
        const saltBase64 = btoa(String.fromCharCode(...Array.from(derivationSalt)))
        localStorage.setItem('__key_salt', saltBase64)
      }
    } catch (error) {
      console.error('Failed to initialize encryption with credentials:', error)
      throw new Error('Encryption initialization failed')
    }
  }

  // Fallback initialization without credentials (less secure)
  static async initializeFallback(): Promise<void> {
    console.warn('Initializing encryption without user credentials - using fallback method')
    
    try {
      // Check for existing key in secure storage
      const storedKeyData = localStorage.getItem('__app_key_secure')
      if (storedKeyData) {
        try {
          const keyBytes = Uint8Array.from(atob(storedKeyData), c => c.charCodeAt(0))
          this.encryptionKey = await crypto.subtle.importKey(
            'raw',
            keyBytes,
            'AES-GCM',
            false,
            ['encrypt', 'decrypt']
          )
          this.isAuthenticated = true
          return
        } catch (error) {
          console.warn('Failed to import stored fallback key, generating new one')
        }
      }

      // Generate new secure key
      const { key, keyData } = await KeyDerivation.generateSecureKey()
      this.encryptionKey = key
      this.isAuthenticated = true

      // Store key securely (still vulnerable to XSS but better than session storage)
      const keyBase64 = btoa(String.fromCharCode(...Array.from(keyData)))
      localStorage.setItem('__app_key_secure', keyBase64)
    } catch (error) {
      console.error('Failed to initialize fallback encryption:', error)
      throw new Error('Encryption initialization failed')
    }
  }

  private static async ensureInitialized(): Promise<void> {
    if (!this.encryptionKey || !this.isAuthenticated) {
      throw new Error('SecureStorage not initialized. Call initializeWithCredentials() or initializeFallback() first.')
    }
  }

  static async setItem(key: string, value: any): Promise<void> {
    await this.ensureInitialized()
    
    try {
      if (!this.encryptionKey) {
        throw new Error('Encryption key not available')
      }

      const serialized = JSON.stringify(value)
      const { encrypted, iv } = await ClientEncryption.encrypt(serialized, this.encryptionKey)
      
      localStorage.setItem(`__enc_${key}`, JSON.stringify({ encrypted, iv }))
    } catch (error) {
      console.error('Failed to encrypt and store data:', error)
      throw new Error(`Failed to securely store data for key: ${key}`)
    }
  }

  static async getItem<T>(key: string): Promise<T | null> {
    await this.ensureInitialized()

    try {
      if (!this.encryptionKey) {
        throw new Error('Encryption key not available')
      }

      const storedData = localStorage.getItem(`__enc_${key}`)
      
      if (!storedData) {
        return null
      }

      const { encrypted, iv } = JSON.parse(storedData)
      const decrypted = await ClientEncryption.decrypt(encrypted, iv, this.encryptionKey)
      return JSON.parse(decrypted)
    } catch (error) {
      console.error('Failed to decrypt stored data for key:', key, error)
      throw new Error(`Failed to retrieve encrypted data for key: ${key}`)
    }
  }

  static async removeItem(key: string): Promise<void> {
    localStorage.removeItem(`__enc_${key}`)
    // Also remove any legacy unencrypted version
    localStorage.removeItem(key)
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
    
    // Clear encryption artifacts but preserve salt for re-initialization
    localStorage.removeItem('__app_key_secure')
    this.encryptionKey = null
    this.keyDerivationSalt = null
    this.isAuthenticated = false
  }

  // Check if storage is properly initialized
  static isInitialized(): boolean {
    return this.encryptionKey !== null && this.isAuthenticated
  }

  // Get encryption status
  static getEncryptionStatus(): { 
    initialized: boolean; 
    credentialBased: boolean; 
    keyDerivationUsed: boolean 
  } {
    return {
      initialized: this.isInitialized(),
      credentialBased: this.keyDerivationSalt !== null,
      keyDerivationUsed: this.keyDerivationSalt !== null
    }
  }

  // Migrate legacy unencrypted data to encrypted storage
  static async migrateLegacyData(legacyKeys: string[]): Promise<void> {
    await this.ensureInitialized()
    
    const migrationResults = []
    for (const key of legacyKeys) {
      try {
        const legacyData = localStorage.getItem(key)
        if (legacyData) {
          const parsedData = JSON.parse(legacyData)
          await this.setItem(key, parsedData)
          localStorage.removeItem(key) // Remove unencrypted version
          migrationResults.push({ key, status: 'migrated' })
        } else {
          migrationResults.push({ key, status: 'not_found' })
        }
      } catch (error) {
        console.error(`Failed to migrate legacy data for key: ${key}`, error)
        migrationResults.push({ 
          key, 
          status: 'failed', 
          error: error instanceof Error ? error.message : 'Unknown error' 
        })
      }
    }
    
    console.log('Legacy data migration results:', migrationResults)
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