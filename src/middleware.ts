import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'
import { addSecurityHeaders, addCORSHeaders } from '@/lib/security/headers'

export default withAuth(
  function middleware(req) {
    let response: NextResponse

    // Allow access to auth pages
    if (req.nextUrl.pathname.startsWith('/auth/')) {
      response = NextResponse.next()
    }
    // Require authentication for all other pages
    else if (!req.nextauth.token) {
      response = NextResponse.redirect(new URL('/auth/signin', req.url))
    }
    // Admin-only routes
    else {
      const adminRoutes = ['/admin', '/settings']
      const isAdminRoute = adminRoutes.some(route => req.nextUrl.pathname.startsWith(route))
      
      if (isAdminRoute && req.nextauth.token.role !== 'admin') {
        response = NextResponse.redirect(new URL('/unauthorized', req.url))
      } else {
        response = NextResponse.next()
      }
    }

    // Add security headers to all responses
    response = addSecurityHeaders(response)
    response = addCORSHeaders(response, req.headers.get('origin') || undefined)

    return response
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // Allow access to auth pages without token
        if (req.nextUrl.pathname.startsWith('/auth/')) {
          return true
        }
        // Require token for all other pages
        return !!token
      }
    }
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}