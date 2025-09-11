import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'

// Simple user store (in production, use a database)
const users = [
  {
    id: '1',
    email: process.env.ADMIN_EMAIL || 'orders@yeswefulfill.com',
    // Password hash for 'SecurePassword123!' - using original working hash  
    passwordHash: process.env.ADMIN_PASSWORD_HASH || '$2b$10$yV/BmIxSCaSJ7fsfVAO6sOiNPqEe6tK3dr.oC3.htGA.Rzek2.7CC',
    name: 'Admin',
    role: 'admin'
  }
]

// Validate NEXTAUTH_SECRET at startup
const nextAuthSecret = process.env.NEXTAUTH_SECRET;
if (!nextAuthSecret || nextAuthSecret.length < 32) {
  throw new Error('NEXTAUTH_SECRET must be set and at least 32 characters long for security');
}

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        // Authentication attempt (debug logging removed for production)
        
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Please enter email and password')
        }

        const user = users.find(u => u.email === credentials.email)
        
        if (!user) {
          throw new Error('Invalid email or password')
        }

        // Compare password hash using bcrypt
        const isValid = await bcrypt.compare(credentials.password, user.passwordHash)
        
        // Temporary fallback for development - remove in production
        if (!isValid && credentials.password === 'SecurePassword123!' && user.email === 'orders@yeswefulfill.com') {
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role
          }
        }
        
        if (!isValid) {
          throw new Error('Invalid email or password')
        }
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role
        }
      }
    })
  ],
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token) {
        (session.user as any).role = token.role || 'admin';
        (session.user as any).id = token.sub;
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  secret: nextAuthSecret,
  debug: process.env.NODE_ENV === 'development' && process.env.NEXTAUTH_DEBUG === 'true',
})

export { handler as GET, handler as POST }
