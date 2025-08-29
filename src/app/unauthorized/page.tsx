'use client'

import { useRouter } from 'next/navigation'
import { CyberCard, CyberButton } from '@/components/ui'
import { Shield, ArrowLeft } from 'lucide-react'

export default function Unauthorized() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-cyber-dark flex items-center justify-center">
      <div className="fixed inset-0 bg-cyber-grid-animated opacity-30" />
      
      <div className="relative z-10 w-full max-w-md">
        <CyberCard title="Access Denied" glow>
          <div className="text-center space-y-6">
            <div className="w-16 h-16 bg-red-500/20 rounded-cyber-lg mx-auto flex items-center justify-center">
              <Shield className="w-8 h-8 text-red-400" />
            </div>
            
            <div>
              <h1 className="text-cyber-xl font-bold text-text-primary mb-2">
                Insufficient Permissions
              </h1>
              <p className="text-text-secondary">
                You don&apos;t have permission to access this resource. Contact your administrator if you believe this is an error.
              </p>
            </div>

            <CyberButton
              onClick={() => router.push('/')}
              variant="primary"
              className="w-full"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </CyberButton>
          </div>
        </CyberCard>
      </div>
    </div>
  )
}