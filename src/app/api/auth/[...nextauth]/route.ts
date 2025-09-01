import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'

// Simple user store (in production, use a database)
const users = [
  {
    id: '1',
    email: process.env.ADMIN_EMAIL || 'admin@yeswefulfill.com',
    password: process.env.ADMIN_PASSWORD || 'SecurePassword123!',
    name: 'Admin',
    role: 'admin'
  }
]

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        console.log('Authorize called with:', credentials?.email)
        
        if (!credentials?.email || !credentials?.password) {
          console.log('Missing credentials')
          throw new Error('Please enter email and password')
        }

        const user = users.find(u => u.email === credentials.email)
        if (!user) {
          console.log('User not found:', credentials.email)
          throw new Error('Invalid email or password')
        }

        // For initial setup, compare plain text (in production, hash admin password)
        const isValid = credentials.password === user.password
        
        if (!isValid) {
          console.log('Invalid password for user:', credentials.email)
          throw new Error('Invalid email or password')
        }

        console.log('Authentication successful for:', user.email)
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
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === 'development', // Enable debug logs
})

export { handler as GET, handler as POST }
