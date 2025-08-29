import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { RateLimiterMemory } from 'rate-limiter-flexible'

// Rate limiter configuration
const rateLimiter = new RateLimiterMemory({
  keyGenerator: (req: NextRequest) => {
    return req.ip || req.headers.get('x-forwarded-for') || 'unknown'
  },
  points: parseInt(process.env.RATE_LIMIT_REQUESTS_PER_MINUTE || '100'),
  duration: 60, // 1 minute
})

export interface AuthenticatedRequest extends NextRequest {
  user?: {
    id: string
    email: string
    name: string
    role: string
  }
}

export async function withAuth(
  handler: (req: AuthenticatedRequest) => Promise<NextResponse>,
  options: {
    requireAdmin?: boolean
    skipRateLimit?: boolean
  } = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      // Rate limiting (unless skipped)
      if (!options.skipRateLimit) {
        try {
          await rateLimiter.consume(req.ip || 'unknown')
        } catch (rateLimiterRes) {
          return NextResponse.json(
            { 
              success: false, 
              error: 'Too many requests',
              retryAfter: rateLimiterRes.msBeforeNext 
            },
            { status: 429 }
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

export function validateFileUpload(file: File): { valid: boolean; error?: string } {
  const maxSizeBytes = parseInt(process.env.MAX_FILE_SIZE_MB || '50') * 1024 * 1024
  const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'text/csv,application/vnd.ms-excel').split(',')

  if (file.size > maxSizeBytes) {
    return {
      valid: false,
      error: `File size exceeds maximum allowed size of ${maxSizeBytes / (1024 * 1024)}MB`
    }
  }

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed. Allowed types: ${allowedTypes.join(', ')}`
    }
  }

  return { valid: true }
}

export function sanitizeFilePath(filePath: string): string {
  // Remove any path traversal attempts
  return filePath.replace(/\.\./g, '').replace(/[<>:"|?*]/g, '')
}

export function logSecurityEvent(event: string, details: any, req: NextRequest) {
  console.warn(`SECURITY EVENT: ${event}`, {
    timestamp: new Date().toISOString(),
    ip: req.ip || req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
    url: req.url,
    ...details
  })
}