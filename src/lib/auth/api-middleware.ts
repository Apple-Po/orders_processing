import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible'

// Enhanced rate limiter with Redis support and fallback
class EnhancedRateLimiter {
  private generalLimiter!: RateLimiterMemory | RateLimiterRedis
  private authLimiter!: RateLimiterMemory | RateLimiterRedis
  private uploadLimiter!: RateLimiterMemory | RateLimiterRedis
  private redisClient: any = null

  constructor() {
    // Initialize with default memory limiters first
    this.initializeMemoryLimiters()
    // Then try to upgrade to Redis if available
    this.initializeLimiters()
  }

  private async initializeLimiters() {
    const useRedis = process.env.REDIS_URL && process.env.NODE_ENV === 'production'
    
    if (useRedis) {
      try {
        // Try to initialize Redis (would need redis client package)
        console.log('Redis URL detected, but redis package not installed. Using memory fallback.')
        this.initializeMemoryLimiters()
      } catch (error) {
        console.warn('Failed to initialize Redis rate limiter, falling back to memory:', error)
        this.initializeMemoryLimiters()
      }
    } else {
      this.initializeMemoryLimiters()
    }
  }

  private initializeMemoryLimiters() {
    // General API rate limiter
    this.generalLimiter = new RateLimiterMemory({
      keyPrefix: 'general',
      points: parseInt(process.env.RATE_LIMIT_GENERAL_REQUESTS || '100'), // requests
      duration: 60, // per 60 seconds
      blockDuration: 60, // block for 60 seconds if exceeded
    })

    // Authentication rate limiter (stricter)
    this.authLimiter = new RateLimiterMemory({
      keyPrefix: 'auth',
      points: parseInt(process.env.RATE_LIMIT_AUTH_ATTEMPTS || '5'), // attempts
      duration: 300, // per 5 minutes
      blockDuration: 900, // block for 15 minutes if exceeded
    })

    // File upload rate limiter (very strict)
    this.uploadLimiter = new RateLimiterMemory({
      keyPrefix: 'upload',
      points: parseInt(process.env.RATE_LIMIT_UPLOAD_ATTEMPTS || '10'), // uploads
      duration: 3600, // per hour
      blockDuration: 1800, // block for 30 minutes if exceeded
    })
  }

  async consumeGeneral(key: string): Promise<void> {
    try {
      await this.generalLimiter.consume(key)
    } catch (rejRes: any) {
      const retryAfter = Math.round(rejRes.msBeforeNext / 1000) || 60
      throw { 
        msBeforeNext: rejRes.msBeforeNext,
        retryAfter,
        type: 'general'
      }
    }
  }

  async consumeAuth(key: string): Promise<void> {
    try {
      await this.authLimiter.consume(key)
    } catch (rejRes: any) {
      const retryAfter = Math.round(rejRes.msBeforeNext / 1000) || 900
      throw { 
        msBeforeNext: rejRes.msBeforeNext,
        retryAfter,
        type: 'auth'
      }
    }
  }

  async consumeUpload(key: string): Promise<void> {
    try {
      await this.uploadLimiter.consume(key)
    } catch (rejRes: any) {
      const retryAfter = Math.round(rejRes.msBeforeNext / 1000) || 1800
      throw { 
        msBeforeNext: rejRes.msBeforeNext,
        retryAfter,
        type: 'upload'
      }
    }
  }

  // Get rate limit status without consuming points
  async getStatus(key: string, type: 'general' | 'auth' | 'upload' = 'general') {
    const limiter = type === 'auth' ? this.authLimiter : 
                   type === 'upload' ? this.uploadLimiter : 
                   this.generalLimiter
    
    try {
      const status = await limiter.get(key)
      // Simplified approach - just return full points if no status or calculate based on available properties
      const remaining = status && 'remainingPoints' in status 
        ? (status as any).remainingPoints 
        : limiter.points
      
      return {
        remaining: Math.max(0, remaining),
        resetTime: status?.msBeforeNext ? Date.now() + status.msBeforeNext : null
      }
    } catch (error) {
      return { remaining: limiter.points, resetTime: null }
    }
  }
}

// Global rate limiter instance
const rateLimiter = new EnhancedRateLimiter()

export interface AuthenticatedRequest extends NextRequest {
  user?: {
    id: string
    email: string
    name: string
    role: string
  }
}

// Enhanced IP extraction with proxy support
function extractClientIP(req: NextRequest): string {
  // Check various headers for the real client IP
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    // X-Forwarded-For can contain multiple IPs, get the first one
    const forwardedIPs = forwarded.split(',').map(ip => ip.trim())
    const clientIP = forwardedIPs[0]
    
    // Validate IP format (basic IPv4/IPv6 check)
    if (isValidIP(clientIP)) {
      return clientIP
    }
  }
  
  // Try other common headers
  const realIP = req.headers.get('x-real-ip')
  if (realIP && isValidIP(realIP)) {
    return realIP
  }
  
  const cfConnectingIP = req.headers.get('cf-connecting-ip')
  if (cfConnectingIP && isValidIP(cfConnectingIP)) {
    return cfConnectingIP
  }
  
  // Fallback to connection IP or unknown
  return req.ip || 'unknown'
}

// Basic IP validation
function isValidIP(ip: string): boolean {
  // Basic IPv4 regex
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/
  // Basic IPv6 regex (simplified)
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/
  
  return ipv4Regex.test(ip) || ipv6Regex.test(ip) || ip === '::1' || ip === 'localhost'
}

export async function withAuth(
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>,
  options: {
    requireAdmin?: boolean
    skipRateLimit?: boolean
    rateLimitType?: 'general' | 'auth' | 'upload'
  } = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      const clientIP = extractClientIP(req)
      const rateLimitType = options.rateLimitType || 'general'
      
      // Rate limiting (unless skipped)
      if (!options.skipRateLimit) {
        try {
          switch (rateLimitType) {
            case 'auth':
              await rateLimiter.consumeAuth(clientIP)
              break
            case 'upload':
              await rateLimiter.consumeUpload(clientIP)
              break
            default:
              await rateLimiter.consumeGeneral(clientIP)
          }
        } catch (rateLimiterRes: any) {
          logSecurityEvent('RATE_LIMIT_EXCEEDED', {
            ip: clientIP,
            type: rateLimiterRes.type,
            retryAfter: rateLimiterRes.retryAfter
          }, req)
          
          return NextResponse.json(
            { 
              success: false, 
              error: `Too many ${rateLimiterRes.type} requests. Please try again later.`,
              retryAfter: rateLimiterRes.retryAfter 
            },
            { 
              status: 429,
              headers: {
                'Retry-After': rateLimiterRes.retryAfter.toString(),
                'X-RateLimit-Type': rateLimiterRes.type
              }
            }
          )
        }
      }

      // Get the token from the request
      const token = await getToken({ 
        req, 
        secret: process.env.NEXTAUTH_SECRET 
      })

      if (!token) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized - Authentication required' },
          { status: 401 }
        )
      }

      // Check admin requirement
      if (options.requireAdmin && token.role !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Forbidden - Admin access required' },
          { status: 403 }
        )
      }

      // Add user info to request
      const authenticatedReq = req as AuthenticatedRequest
      authenticatedReq.user = {
        id: token.sub || '',
        email: token.email || '',
        name: token.name || '',
        role: (token.role as string) || 'user'
      }

      return await handler(authenticatedReq)

    } catch (error) {
      console.error('API middleware error:', error)
      return NextResponse.json(
        { success: false, error: 'Internal server error' },
        { status: 500 }
      )
    }
  }
}

export async function validateFileUpload(file: File): Promise<{ valid: boolean; error?: string }> {
  const maxSizeBytes = parseInt(process.env.MAX_FILE_SIZE_MB || '50') * 1024 * 1024
  const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'text/csv,application/vnd.ms-excel').split(',')

  if (file.size > maxSizeBytes) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed size of ${maxSizeBytes / (1024 * 1024)}MB`
    }
  }

  // MIME type validation (client-provided, less trusted)
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed. Allowed types: ${allowedTypes.join(', ')}`
    }
  }

  // Magic number validation for CSV files
  try {
    const magicValidation = await validateFileMagicNumber(file);
    if (!magicValidation.valid) {
      return magicValidation;
    }
  } catch (error) {
    return {
      valid: false,
      error: 'Failed to validate file contents'
    }
  }

  return { valid: true }
}

// Validate file contents by checking the first few bytes and structure
async function validateFileMagicNumber(file: File): Promise<{ valid: boolean; error?: string }> {
  const buffer = await file.slice(0, 1024).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  
  // Check for common malicious file signatures
  const maliciousSignatures = [
    [0x4D, 0x5A], // PE executable (MZ)
    [0x50, 0x4B], // ZIP/Office docs starting with PK
    [0xFF, 0xD8], // JPEG
    [0x89, 0x50, 0x4E, 0x47], // PNG
    [0x47, 0x49, 0x46], // GIF
    [0x00, 0x00, 0x01, 0x00], // ICO
  ];

  for (const signature of maliciousSignatures) {
    if (bytes.length >= signature.length) {
      let matches = true;
      for (let i = 0; i < signature.length; i++) {
        if (bytes[i] !== signature[i]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return {
          valid: false,
          error: 'File contains binary content that is not allowed'
        };
      }
    }
  }

  // For CSV files, check that the content is actually text-based
  const text = new TextDecoder('utf-8', { fatal: true });
  try {
    const textContent = text.decode(bytes);
    
    // Check for null bytes (common in binary files)
    if (textContent.includes('\0')) {
      return {
        valid: false,
        error: 'File contains null bytes, indicating binary content'
      };
    }

    // Basic CSV structure validation - should have printable ASCII or common UTF-8 chars
    const nonPrintablePattern = /[\x00-\x08\x0E-\x1F\x7F]/g;
    if (nonPrintablePattern.test(textContent)) {
      return {
        valid: false,
        error: 'File contains non-printable characters'
      };
    }

  } catch (error) {
    return {
      valid: false,
      error: 'File does not contain valid UTF-8 text'
    };
  }

  return { valid: true };
}

export function sanitizeFilePath(filePath: string): string {
  // Remove any path traversal attempts - more comprehensive approach
  let sanitized = filePath
    .replace(/\.\./g, '') // Remove parent directory references
    .replace(/[<>:"|?*\x00-\x1f]/g, '') // Remove invalid path characters including control chars
    .replace(/^\/+/, '') // Remove leading slashes
    .replace(/\/+/g, '/') // Collapse multiple slashes
    .replace(/\/$/, ''); // Remove trailing slash

  // Additional security checks
  const dangerousPatterns = [
    /\\{2,}/g, // UNC paths (\\server\share)
    /^[a-zA-Z]:\\/g, // Windows absolute paths (C:\)
    /^~\//g, // Home directory shortcuts
    /\/dev\//gi, // Unix device files
    /\/proc\//gi, // Unix process files
    /\/sys\//gi, // Unix system files
    /\.\.[\\/]/g, // Any remaining traversal patterns
  ];

  for (const pattern of dangerousPatterns) {
    sanitized = sanitized.replace(pattern, '');
  }

  // Ensure the path only contains safe characters for file names
  const safePathRegex = /^[a-zA-Z0-9\/_.-]+$/;
  if (!safePathRegex.test(sanitized)) {
    throw new Error('Path contains unsafe characters');
  }

  // Prevent empty paths or paths with only dots/slashes
  if (!sanitized || /^[.\/]+$/.test(sanitized)) {
    throw new Error('Invalid or empty file path');
  }

  return sanitized;
}

export function logSecurityEvent(event: string, details: any, req: NextRequest) {
  const clientIP = extractClientIP(req)
  const userAgent = req.headers.get('user-agent') || 'unknown'
  
  // Sanitize URL to remove sensitive query parameters
  const url = new URL(req.url)
  const sanitizedUrl = `${url.pathname}${url.search ? '?[REDACTED]' : ''}`
  
  const securityLog = {
    timestamp: new Date().toISOString(),
    event,
    ip: clientIP,
    userAgent: userAgent.substring(0, 200), // Limit user agent length
    url: sanitizedUrl,
    method: req.method,
    origin: req.headers.get('origin') || 'unknown',
    referer: req.headers.get('referer') || 'unknown',
    ...details
  }
  
  // Log to console (in production, this should go to a proper logging system)
  console.warn(`SECURITY EVENT: ${event}`, securityLog)
  
  // In production, also send to monitoring service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Send to monitoring service (e.g., Sentry, DataDog, CloudWatch)
    // sendToMonitoringService(securityLog)
  }
}

// Export the enhanced rate limiter for external use
export { rateLimiter }