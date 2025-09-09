/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [],
  },
  async rewrites() {
    // In production, use environment variable for backend URL
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
    
    return [
      {
        source: '/api/backend/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ]
  },
  // Enable standalone output for better Railway deployment
  output: process.env.NODE_ENV === 'production' ? 'standalone' : undefined,
  
  // Fix standalone build issues
  experimental: {
    outputFileTracingRoot: undefined,
  },
}

export default nextConfig 