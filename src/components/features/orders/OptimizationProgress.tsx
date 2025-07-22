'use client'

import { useMemo } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'

export interface OptimizationStep {
  id: string
  title: string
  description: string
  details?: string
  status: 'pending' | 'in_progress' | 'completed' | 'error'
  progress: number
}

interface OptimizationProgressProps {
  steps: OptimizationStep[]
  isActive?: boolean
}

export default function OptimizationProgress({ steps, isActive = false }: OptimizationProgressProps) {
  const getStepIcon = (status: OptimizationStep['status']) => {
    switch (status) {
      case 'completed': return '✅'
      case 'in_progress': return '⏳'
      case 'error': return '❌'
      default: return '⏸️'
    }
  }

  const getStepStatusColor = (status: OptimizationStep['status']) => {
    switch (status) {
      case 'completed': return 'text-green-400'
      case 'in_progress': return 'text-cyan-400'
      case 'error': return 'text-red-400'
      default: return 'text-gray-400'
    }
  }

  const activeSteps = useMemo(() => {
    return steps.filter(step => step.status !== 'pending' || isActive)
  }, [steps, isActive])

  if (activeSteps.length === 0) {
    return null
  }

  return (
    <CyberCard title="Packages & Shipping Progress">
      <div className="space-y-10">
        {activeSteps.map((step, index) => (
          <div key={step.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">{getStepIcon(step.status)}</div>
                <div>
                  <h4 className={`font-medium ${getStepStatusColor(step.status)}`}>
                    {step.title}
                  </h4>
                  <p className="text-sm text-gray-400">{step.description}</p>
                  {step.details && (
                    <p className="text-xs text-gray-500 mt-1">{step.details}</p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-mono text-cyber-blue">
                  {step.progress}%
                </div>
              </div>
            </div>
            
            {step.status === 'in_progress' && (
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-cyan-400 via-blue-500 via-purple-500 to-green-400 h-2 rounded-full transition-all duration-500 animate-pulse"
                  style={{ width: `${step.progress}%` }}
                />
              </div>
            )}
            
            {step.status === 'completed' && (
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-emerald-400 via-cyan-500 via-blue-500 to-purple-500 h-2 rounded-full"
                  style={{ width: '100%' }}
                />
              </div>
            )}

            {step.status === 'error' && (
              <div className="w-full bg-gray-800 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-red-500 via-red-400 to-orange-400 h-2 rounded-full"
                  style={{ width: '100%' }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </CyberCard>
  )
}