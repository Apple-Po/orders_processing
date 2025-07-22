'use client'

import { useEffect, useState } from 'react'

interface CyberLoaderProps {
  title?: string
  subtitle?: string
}

export default function CyberLoader({ 
  title = "Processing P.Order#", 
  subtitle = "Generating order numbers..." 
}: CyberLoaderProps) {
  const [dots, setDots] = useState('')
  const [scanLine, setScanLine] = useState(0)
  const [glitchText, setGlitchText] = useState(title)

  useEffect(() => {
    // Animated dots
    const dotsInterval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.')
    }, 500)

    // Scanning line animation
    const scanInterval = setInterval(() => {
      setScanLine(prev => prev >= 100 ? 0 : prev + 2)
    }, 50)

    // Glitch effect on title
    const glitchInterval = setInterval(() => {
      if (Math.random() > 0.85) {
        const chars = '!@#$%^&*()_+-=[]{}|;:,.<>?'
        const glitched = title.split('').map(char => 
          Math.random() > 0.8 ? chars[Math.floor(Math.random() * chars.length)] : char
        ).join('')
        setGlitchText(glitched)
        setTimeout(() => setGlitchText(title), 100)
      }
    }, 200)

    return () => {
      clearInterval(dotsInterval)
      clearInterval(scanInterval)
      clearInterval(glitchInterval)
    }
  }, [title])

  return (
    <div className="relative bg-gradient-to-br from-gray-900 via-blue-900/20 to-cyan-900/20 rounded-[12px] border border-cyan-500/30 p-8 overflow-hidden">
      {/* Background Grid */}
      <div className="absolute inset-0 opacity-10">
        <div className="grid grid-cols-12 gap-1 h-full">
          {Array.from({ length: 144 }).map((_, i) => (
            <div key={i} className="border border-cyan-400/20"></div>
          ))}
        </div>
      </div>

      {/* Scanning Line */}
      <div 
        className="absolute left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent transition-all duration-75 ease-linear"
        style={{ top: `${scanLine}%` }}
      ></div>

      {/* Main Content */}
      <div className="relative z-10 text-center space-y-6">
        {/* Title with Glitch Effect */}
        <div className="space-y-2">
          <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 font-mono">
            {glitchText}{dots}
          </h2>
          <p className="text-gray-400 text-lg">{subtitle}</p>
        </div>

        {/* Central Loader */}
        <div className="flex justify-center">
          <div className="relative">
            {/* Outer Ring */}
            <div className="w-32 h-32 border-4 border-cyan-500/20 rounded-full animate-spin">
              <div className="absolute top-0 left-1/2 w-2 h-2 bg-cyan-400 rounded-full transform -translate-x-1/2 -translate-y-1"></div>
            </div>
            
            {/* Middle Ring */}
            <div className="absolute inset-2 w-28 h-28 border-4 border-blue-500/30 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '2s' }}>
              <div className="absolute top-0 left-1/2 w-1.5 h-1.5 bg-blue-400 rounded-full transform -translate-x-1/2 -translate-y-1"></div>
            </div>
            
            {/* Inner Ring */}
            <div className="absolute inset-4 w-24 h-24 border-4 border-purple-500/40 rounded-full animate-spin" style={{ animationDuration: '3s' }}>
              <div className="absolute top-0 left-1/2 w-1 h-1 bg-purple-400 rounded-full transform -translate-x-1/2 -translate-y-1"></div>
            </div>

            {/* Center Core */}
            <div className="absolute inset-8 w-16 h-16 bg-gradient-to-br from-cyan-400/20 to-purple-400/20 rounded-full flex items-center justify-center">
              <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-purple-400 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Status Indicators */}
        <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
          {['INITIALIZING', 'PROCESSING', 'GENERATING'].map((status, index) => (
            <div key={status} className="text-center">
              <div className={`w-2 h-2 mx-auto mb-2 rounded-full ${
                index === 0 ? 'bg-green-400 animate-pulse' :
                index === 1 ? 'bg-yellow-400 animate-pulse' :
                'bg-gray-600'
              }`}></div>
              <div className={`text-xs font-mono ${
                index <= 1 ? 'text-cyan-400' : 'text-gray-600'
              }`}>
                {status}
              </div>
            </div>
          ))}
        </div>

        {/* Binary Rain Effect */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-20">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className="absolute text-green-400 text-xs font-mono animate-pulse"
              style={{
                left: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 2}s`,
                animationDuration: `${2 + Math.random() * 3}s`
              }}
            >
              {Math.random() > 0.5 ? '1' : '0'}
            </div>
          ))}
        </div>

        {/* Bottom Status */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-900/20 border border-cyan-500/30 rounded-full">
            <div className="w-2 h-2 bg-cyan-400 rounded-full animate-ping"></div>
            <span className="text-cyan-400 text-sm font-mono">SYSTEM ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Corner Decorations */}
      <div className="absolute top-2 left-2 w-4 h-4 border-l-2 border-t-2 border-cyan-400/50"></div>
      <div className="absolute top-2 right-2 w-4 h-4 border-r-2 border-t-2 border-cyan-400/50"></div>
      <div className="absolute bottom-2 left-2 w-4 h-4 border-l-2 border-b-2 border-cyan-400/50"></div>
      <div className="absolute bottom-2 right-2 w-4 h-4 border-r-2 border-b-2 border-cyan-400/50"></div>
    </div>
  )
} 