'use client'

import { useState } from 'react'
import { signIn, getSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { CyberCard, CyberButton } from '@/components/ui'
import { Eye, EyeOff, Lock, User } from 'lucide-react'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      })

      if (result?.error) {
        setError('Invalid email or password')
      } else {
        // Refresh session and redirect
        const session = await getSession()
        if (session) {
          router.push('/')
        }
      }
    } catch (error) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-cyber-dark flex items-center justify-center">
      <div className="fixed inset-0 bg-cyber-grid-animated opacity-30" />
      
      <div className="relative z-10 w-full max-w-md">
        <CyberCard title="Yes We Fulfill - Login" glow>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-cyber-blue/20 rounded-cyber-lg mx-auto flex items-center justify-center mb-4">
                <Lock className="w-8 h-8 text-cyber-blue" />
              </div>
              <h1 className="text-cyber-xl font-bold text-text-primary">
                Secure Access Required
              </h1>
              <p className="text-text-secondary mt-2">
                Enter your credentials to access the order processing system
              </p>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500 rounded-cyber-md p-3">
                <p className="text-red-300 text-cyber-sm">{error}</p>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-cyber-sm font-medium text-text-secondary mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-text-muted" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border border-cyber-surface bg-cyber-surface/20 rounded-cyber-md 
                             text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-cyber-blue 
                             focus:border-transparent"
                    placeholder="admin@yeswefulfill.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-cyber-sm font-medium text-text-secondary mb-2">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-text-muted" />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-12 py-3 border border-cyber-surface bg-cyber-surface/20 rounded-cyber-md 
                             text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-cyber-blue 
                             focus:border-transparent"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-text-muted hover:text-text-secondary" />
                    ) : (
                      <Eye className="h-5 w-5 text-text-muted hover:text-text-secondary" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <CyberButton
              type="submit"
              variant="primary"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? 'Authenticating...' : 'Sign In'}
            </CyberButton>

            <div className="text-center">
              <p className="text-cyber-xs text-text-muted">
                Default credentials: admin@yeswefulfill.com / SecurePassword123!
              </p>
            </div>
          </form>
        </CyberCard>
      </div>
    </div>
  )
}