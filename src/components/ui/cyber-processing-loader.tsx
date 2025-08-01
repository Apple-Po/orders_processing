'use client'

import { useEffect, useState } from 'react'

interface CyberProcessingLoaderProps {
  title?: string
  subtitle?: string
  className?: string
}

export function CyberProcessingLoader({ 
  title = "Processing P.Order#", 
  subtitle = "Generating order numbers and validating data...",
  className = ""
}: CyberProcessingLoaderProps) {
  const [currentStep, setCurrentStep] = useState(0)
  
  const steps = [
    { id: 'initializing', label: 'INITIALIZING', color: 'text-green-400' },
    { id: 'processing', label: 'PROCESSING', color: 'text-yellow-400' },
    { id: 'generating', label: 'GENERATING', color: 'text-gray-400' }
  ]

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length)
    }, 1500)

    return () => clearInterval(interval)
  }, [steps.length])

  return (
    <div className={`min-h-screen bg-gradient-to-b from-gray-900 via-blue-900/20 to-gray-900 flex items-center justify-center p-8 ${className}`}>
      {/* Corner Brackets */}
      <div className="absolute top-8 left-8 w-12 h-12 border-l-2 border-t-2 border-cyan-400/60"></div>
      <div className="absolute top-8 right-8 w-12 h-12 border-r-2 border-t-2 border-cyan-400/60"></div>
      <div className="absolute bottom-8 left-8 w-12 h-12 border-l-2 border-b-2 border-cyan-400/60"></div>
      <div className="absolute bottom-8 right-8 w-12 h-12 border-r-2 border-b-2 border-cyan-400/60"></div>

      <div className="text-center space-y-12">
        {/* Title */}
        <div className="space-y-4">
          <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 tracking-wider">
            {title}
          </h1>
          <p className="text-gray-400 text-lg max-w-md mx-auto">
            {subtitle}
          </p>
        </div>

        {/* Central Loading Animation */}
        <div className="relative">
          {/* Outer rotating ring */}
          <div className="w-48 h-48 rounded-full border-2 border-transparent bg-gradient-to-r from-cyan-500/30 via-blue-500/30 to-purple-500/30 animate-spin [animation-duration:3s]">
            <div className="w-full h-full rounded-full bg-gray-900 m-1"></div>
          </div>
          
          {/* Middle ring */}
          <div className="absolute inset-4 w-40 h-40 rounded-full border-2 border-transparent bg-gradient-to-r from-purple-500/40 via-cyan-500/40 to-blue-500/40 animate-spin [animation-duration:2s] [animation-direction:reverse]">
            <div className="w-full h-full rounded-full bg-gray-900 m-1"></div>
          </div>
          
          {/* Inner circle with pulsing dot */}
          <div className="absolute inset-16 w-16 h-16 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full bg-white animate-pulse"></div>
          </div>

          {/* Animated dots around the circle */}
          <div className="absolute inset-0 w-48 h-48">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className={`absolute w-2 h-2 rounded-full transition-all duration-500 ${
                  currentStep === index ? 'bg-cyan-400 scale-125' : 'bg-gray-600'
                }`}
                style={{
                  top: '50%',
                  left: '50%',
                  transform: `translate(-50%, -50%) rotate(${120 * index}deg) translateY(-96px)`
                }}
              />
            ))}
          </div>
        </div>

        {/* Status Steps */}
        <div className="flex justify-center items-center space-x-12">
          {steps.map((step, index) => (
            <div key={step.id} className="text-center">
              <div className={`text-sm font-mono tracking-wider transition-all duration-500 ${
                currentStep === index ? step.color : 'text-gray-600'
              }`}>
                {step.label}
              </div>
            </div>
          ))}
        </div>

        {/* System Active Badge */}
        <div className="inline-flex items-center px-6 py-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
          <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse mr-3"></div>
          <span className="text-cyan-400 font-mono text-sm tracking-wider">SYSTEM ACTIVE</span>
        </div>
      </div>
    </div>
  )
}