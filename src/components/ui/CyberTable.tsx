'use client'

import { useState, ReactNode } from 'react'

interface CyberTableProps {
  title: string
  children: ReactNode
  expandable?: boolean
  defaultHeight?: string
  expandedHeight?: string
  className?: string
}

export default function CyberTable({
  title,
  children,
  expandable = true,
  defaultHeight = 'max-h-96',
  expandedHeight = 'max-h-screen',
  className = ''
}: CyberTableProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className={`cyber-card bg-cyber-dark border border-gray-600 rounded-[16px] p-6 ${className}`}>
      {/* Custom Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-semibold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent">
          {title}
        </h3>
        {expandable && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2 px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            title={isExpanded ? 'Collapse table' : 'Expand table'}
          >
            <span className="text-gray-300">
              {isExpanded ? 'Collapse' : 'Expand'}
            </span>
            <span className="text-cyan-400">
              {isExpanded ? '⬇️' : '⬆️'}
            </span>
          </button>
        )}
      </div>
      <div className="space-y-4">
        <div className={`overflow-x-auto transition-all duration-300 ${
          isExpanded ? expandedHeight : defaultHeight
        }`}>
          {children}
        </div>
      </div>
    </div>
  )
}