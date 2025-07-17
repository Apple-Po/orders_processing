'use client'

import { useState, useRef, useEffect } from 'react'

interface SmartTooltipProps {
  text: string
  maxWidth?: string
  className?: string
  children?: React.ReactNode
}

export default function SmartTooltip({ 
  text, 
  maxWidth = '200px',
  className = '',
  children 
}: SmartTooltipProps) {
  const [isOverflowing, setIsOverflowing] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)
  const textRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const checkOverflow = () => {
      if (textRef.current) {
        const element = textRef.current
        setIsOverflowing(element.scrollWidth > element.clientWidth)
      }
    }

    checkOverflow()
    window.addEventListener('resize', checkOverflow)
    return () => window.removeEventListener('resize', checkOverflow)
  }, [text])

  const handleMouseEnter = () => {
    if (isOverflowing) {
      setShowTooltip(true)
    }
  }

  const handleMouseLeave = () => {
    setShowTooltip(false)
  }

  return (
    <div className="relative">
      <div
        ref={textRef}
        className={`truncate cursor-default ${className}`}
        style={{ maxWidth }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        title="" // Remove default browser tooltip
      >
        {children || text}
      </div>
      
      {showTooltip && isOverflowing && (
        <div className="absolute z-50 px-3 py-2 text-sm text-white bg-gray-900 border border-gray-600 rounded-lg shadow-lg bottom-full left-0 mb-2 whitespace-normal break-words max-w-xs">
          <div className="relative">
            {text}
            {/* Tooltip arrow */}
            <div className="absolute top-full left-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
          </div>
        </div>
      )}
    </div>
  )
}