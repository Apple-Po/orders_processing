'use client'

import { useState, useEffect } from 'react'
import { CyberButton } from './cyber-button'

interface CyberDateSelectorProps {
  onDateSelected: (date: Date, label: string) => void
  selectedDate?: Date
  className?: string
}

export function CyberDateSelector({ onDateSelected, selectedDate, className = '' }: CyberDateSelectorProps) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedLabel, setSelectedLabel] = useState<string>('')

  useEffect(() => {
    // Update current date every minute to keep it fresh
    const interval = setInterval(() => {
      setCurrentDate(new Date())
    }, 60000)

    return () => clearInterval(interval)
  }, [])

  const getDateOptions = () => {
    // Get current date in Philippine timezone
    const nowInPHT = new Date()
    
    // Create a proper PHT date by getting the current PHT time components
    const phtTime = new Date().toLocaleString("en-CA", {timeZone: "Asia/Manila"}) // en-CA gives YYYY-MM-DD format
    const [datePart] = phtTime.split(', ')
    const [year, month, day] = datePart.split('-').map(Number)
    
    // Create dates based on PHT
    const today = new Date(year, month - 1, day) // month is 0-indexed in Date constructor
    const yesterday = new Date(year, month - 1, day - 1)
    const tomorrow = new Date(year, month - 1, day + 1)

    // Helper function to format dates consistently
    const formatToPHT = (date: Date) => {
      return date
    }

    return [
      {
        label: 'Yesterday',
        date: formatToPHT(yesterday),
        displayDate: formatToPHT(yesterday).toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric',
          timeZone: 'Asia/Manila'
        }),
        mmdd: formatToPHT(yesterday).toLocaleDateString('en-US', { 
          month: '2-digit', 
          day: '2-digit',
          timeZone: 'Asia/Manila'
        }).replace('/', ''),
        isPast: true
      },
      {
        label: 'Today',
        date: formatToPHT(today),
        displayDate: formatToPHT(today).toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric',
          timeZone: 'Asia/Manila'
        }),
        mmdd: formatToPHT(today).toLocaleDateString('en-US', { 
          month: '2-digit', 
          day: '2-digit',
          timeZone: 'Asia/Manila'
        }).replace('/', ''),
        isToday: true
      },
      {
        label: 'Tomorrow',
        date: formatToPHT(tomorrow),
        displayDate: formatToPHT(tomorrow).toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric',
          timeZone: 'Asia/Manila'
        }),
        mmdd: formatToPHT(tomorrow).toLocaleDateString('en-US', { 
          month: '2-digit', 
          day: '2-digit',
          timeZone: 'Asia/Manila'
        }).replace('/', ''),
        isFuture: true
      }
    ]
  }

  const dateOptions = getDateOptions()

  const handleDateSelect = (option: typeof dateOptions[0]) => {
    setSelectedLabel(option.label)
    onDateSelected(option.date, option.label)
  }

  const isSelected = (option: typeof dateOptions[0]) => {
    return selectedDate && 
           selectedDate.toDateString() === option.date.toDateString() &&
           selectedLabel === option.label
  }

  return (
    <div className={`space-y-6 ${className}`}>
      <div className="text-center">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-cyber-blue to-cyber-magenta bg-clip-text text-transparent mb-2">
          Select Processing Date
        </h2>
        <p className="text-gray-400 text-lg">
          Choose the date for P.Order# generation (Philippine Time)
        </p>
        <div className="mt-4 text-sm text-gray-500">
          Current PHT: {new Date().toLocaleString('en-US', { 
            timeZone: 'Asia/Manila',
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {dateOptions.map((option) => (
          <div
            key={option.label}
            className={`
              relative overflow-hidden rounded-[20px] border transition-all duration-300 cursor-pointer
              ${isSelected(option)
                ? 'border-cyber-magenta bg-cyber-magenta/10 shadow-[0_0_50px_rgba(255,0,255,0.3)] scale-105'
                : 'border-cyber-blue/50 bg-cyber-dark/30 hover:border-cyber-blue hover:bg-cyber-blue/5 hover:shadow-[0_0_30px_rgba(0,217,255,0.3)]'
              }
            `}
            onClick={() => handleDateSelect(option)}
          >
            {/* Animated background */}
            <div className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] bg-gradient-radial from-cyber-blue/5 to-transparent animate-pulse-glow" />
            
            <div className="relative z-10 p-8 text-center">
              {/* Date Icon */}
              <div className={`text-6xl mb-4 animate-float ${
                option.isPast ? '⏮️' : option.isToday ? '📅' : '⏭️'
              }`}>
                {option.isPast ? '⏮️' : option.isToday ? '📅' : '⏭️'}
              </div>

              {/* Date Label */}
              <h3 className={`text-2xl font-bold mb-2 ${
                isSelected(option) 
                  ? 'text-cyber-magenta text-glow-magenta' 
                  : option.isToday 
                    ? 'text-cyber-blue text-glow' 
                    : 'text-white'
              }`}>
                {option.label}
              </h3>

              {/* Full Date Display */}
              <p className="text-gray-300 text-lg mb-3">
                {option.displayDate}
              </p>

              {/* MMDD Format */}
              <div className="bg-cyber-dark/50 rounded-[12px] p-3 mb-4">
                <div className="text-xs text-gray-400 mb-1">P.Order# Date Code</div>
                <div className="text-xl font-mono text-cyber-blue">
                  {option.mmdd}
                </div>
              </div>

              {/* Status Badge */}
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                option.isPast 
                  ? 'bg-orange-900/30 text-orange-400 border border-orange-500/30'
                  : option.isToday 
                    ? 'bg-green-900/30 text-green-400 border border-green-500/30'
                    : 'bg-blue-900/30 text-blue-400 border border-blue-500/30'
              }`}>
                {option.isPast ? 'Past Date' : option.isToday ? 'Today' : 'Future Date'}
              </div>

              {/* Selection Indicator */}
              {isSelected(option) && (
                <div className="absolute top-4 right-4">
                  <div className="w-6 h-6 bg-cyber-magenta rounded-full flex items-center justify-center">
                    <div className="w-3 h-3 bg-white rounded-full" />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {selectedDate && (
        <div className="bg-cyber-dark/50 rounded-[20px] p-6 text-center">
          <div className="text-cyber-blue text-glow text-xl font-bold mb-2">
            Selected Processing Date
          </div>
          <div className="text-gray-300 text-lg mb-3">
            {selectedLabel}: {selectedDate.toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric',
              timeZone: 'Asia/Manila'
            })}
          </div>
          <div className="text-sm text-gray-400">
            All P.Order# numbers will use this date for generation
          </div>
        </div>
      )}

      <div className="text-center text-sm text-gray-500">
        <p>💡 Tip: Orders will be numbered sequentially starting from 1 for the selected date</p>
      </div>
    </div>
  )
} 