'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';

export type DateOption = 'yesterday' | 'today' | 'tomorrow';

interface CyberDateSelectorProps {
  selectedDate?: Date;
  onDateSelect: (date: Date, option: DateOption) => void;
  className?: string;
  disabled?: boolean;
  showCustomDate?: boolean;
}

export const CyberDateSelector = React.forwardRef<HTMLDivElement, CyberDateSelectorProps>(
  ({ 
    selectedDate = new Date(), 
    onDateSelect, 
    className, 
    disabled = false,
    showCustomDate = false,
    ...props 
  }, ref) => {
    const [customDate, setCustomDate] = useState<string>(format(selectedDate, 'yyyy-MM-dd'));
    
    const today = new Date();
    const yesterday = subDays(today, 1);
    const tomorrow = addDays(today, 1);
    
    const dateOptions = [
      {
        key: 'yesterday' as DateOption,
        label: 'Yesterday',
        date: yesterday,
        description: format(yesterday, 'MMM dd, yyyy'),
        icon: <ChevronLeft className="w-5 h-5" />,
      },
      {
        key: 'today' as DateOption,
        label: 'Today',
        date: today,
        description: format(today, 'MMM dd, yyyy'),
        icon: <Clock className="w-5 h-5" />,
      },
      {
        key: 'tomorrow' as DateOption,
        label: 'Tomorrow',
        date: tomorrow,
        description: format(tomorrow, 'MMM dd, yyyy'),
        icon: <ChevronRight className="w-5 h-5" />,
      },
    ];

    const handleDateOptionClick = (option: DateOption, date: Date) => {
      if (disabled) return;
      onDateSelect(date, option);
    };

    const handleCustomDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newDate = e.target.value;
      setCustomDate(newDate);
      if (newDate) {
        onDateSelect(new Date(newDate), 'today');
      }
    };

    const getSelectedOption = (): DateOption | null => {
      const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
      const todayStr = format(today, 'yyyy-MM-dd');
      const yesterdayStr = format(yesterday, 'yyyy-MM-dd');
      const tomorrowStr = format(tomorrow, 'yyyy-MM-dd');
      
      if (selectedDateStr === yesterdayStr) return 'yesterday';
      if (selectedDateStr === todayStr) return 'today';
      if (selectedDateStr === tomorrowStr) return 'tomorrow';
      return null;
    };

    const selectedOption = getSelectedOption();

    return (
      <div ref={ref} className={cn('space-y-6', className)} {...props}>
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="text-cyber-2xl font-bold text-gradient-cyber">
            Select Processing Date
          </h2>
          <p className="text-text-secondary text-cyber-base">
            Choose the date for P.Order# generation (PHT timezone)
          </p>
        </div>

        {/* Date Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {dateOptions.map((option) => {
            const isSelected = selectedOption === option.key;
            
            return (
              <button
                key={option.key}
                onClick={() => handleDateOptionClick(option.key, option.date)}
                disabled={disabled}
                className={cn(
                  'relative p-6 rounded-cyber-lg border-2 transition-all duration-300 group',
                  'focus:outline-none focus:ring-2 focus:ring-cyber-blue focus:ring-opacity-50',
                  isSelected
                    ? 'border-cyber-blue bg-cyber-blue/10 shadow-cyber-glow-sm scale-105'
                    : 'border-gray-600 bg-cyber-surface/50 hover:border-cyber-magenta hover:bg-cyber-magenta/5 hover:shadow-cyber-glow-sm',
                  disabled && 'opacity-50 cursor-not-allowed hover:transform-none hover:shadow-none',
                  'backdrop-blur-sm'
                )}
              >
                {/* Animated background pulse for selected */}
                {isSelected && (
                  <div className="absolute inset-0 rounded-cyber-lg overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-radial from-cyber-blue/20 to-transparent animate-pulse-glow" />
                  </div>
                )}
                
                {/* Content */}
                <div className="relative z-10 space-y-3">
                  <div className={cn(
                    'flex items-center justify-center w-12 h-12 rounded-full mx-auto transition-colors',
                    isSelected 
                      ? 'bg-cyber-blue/20 text-cyber-blue' 
                      : 'bg-gray-700 text-gray-400 group-hover:bg-cyber-magenta/20 group-hover:text-cyber-magenta'
                  )}>
                    {option.icon}
                  </div>
                  
                  <div className="text-center space-y-1">
                    <h3 className={cn(
                      'text-cyber-lg font-bold transition-colors',
                      isSelected 
                        ? 'text-cyber-blue text-glow' 
                        : 'text-text-primary group-hover:text-cyber-magenta'
                    )}>
                      {option.label}
                    </h3>
                    
                    <p className={cn(
                      'text-cyber-sm transition-colors',
                      isSelected 
                        ? 'text-cyber-blue/80' 
                        : 'text-text-secondary group-hover:text-cyber-magenta/80'
                    )}>
                      {option.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Date Input */}
        {showCustomDate && (
          <div className="space-y-3">
            <div className="flex items-center justify-center">
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent flex-1" />
              <span className="px-4 text-text-muted text-cyber-sm">OR</span>
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent flex-1" />
            </div>
            
            <div className="max-w-sm mx-auto">
              <label className="block text-cyber-sm text-text-secondary mb-2">
                Custom Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={customDate}
                  onChange={handleCustomDateChange}
                  disabled={disabled}
                  className={cn(
                    'w-full px-4 py-3 rounded-cyber-md border-2 transition-all duration-300',
                    'bg-cyber-surface/50 text-text-primary backdrop-blur-sm',
                    'border-gray-600 focus:border-cyber-blue focus:shadow-cyber-glow-sm focus:outline-none',
                    'disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                />
                <Calendar className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-text-muted pointer-events-none" />
              </div>
            </div>
          </div>
        )}

        {/* Selected Date Display */}
        <div className="text-center p-4 bg-cyber-surface/30 rounded-cyber-md border border-gray-700">
          <p className="text-cyber-sm text-text-secondary mb-1">
            Selected Date for P.Order# Generation
          </p>
          <p className="text-cyber-lg font-bold text-cyber-blue">
            {format(selectedDate, 'EEEE, MMMM dd, yyyy')}
          </p>
          <p className="text-cyber-sm text-text-muted">
            P.Order# Format: [SELLER]-{format(selectedDate, 'MMdd')}-[ORDER]-[ITEM]-[SIZE][COLOR]
          </p>
        </div>
      </div>
    );
  }
);

CyberDateSelector.displayName = 'CyberDateSelector';

// Quick date selector for compact spaces
interface CyberQuickDateSelectorProps {
  selectedDate?: Date;
  onDateSelect: (date: Date, option: DateOption) => void;
  className?: string;
  disabled?: boolean;
}

export const CyberQuickDateSelector = React.forwardRef<HTMLDivElement, CyberQuickDateSelectorProps>(
  ({ selectedDate = new Date(), onDateSelect, className, disabled = false, ...props }, ref) => {
    const today = new Date();
    const yesterday = subDays(today, 1);
    const tomorrow = addDays(today, 1);
    
    const options = [
      { key: 'yesterday' as DateOption, label: 'Yesterday', date: yesterday },
      { key: 'today' as DateOption, label: 'Today', date: today },
      { key: 'tomorrow' as DateOption, label: 'Tomorrow', date: tomorrow },
    ];

    const getSelectedOption = (): DateOption | null => {
      const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
      const todayStr = format(today, 'yyyy-MM-dd');
      const yesterdayStr = format(yesterday, 'yyyy-MM-dd');
      const tomorrowStr = format(tomorrow, 'yyyy-MM-dd');
      
      if (selectedDateStr === yesterdayStr) return 'yesterday';
      if (selectedDateStr === todayStr) return 'today';
      if (selectedDateStr === tomorrowStr) return 'tomorrow';
      return null;
    };

    const selectedOption = getSelectedOption();

    return (
      <div ref={ref} className={cn('flex space-x-2', className)} {...props}>
        {options.map((option) => {
          const isSelected = selectedOption === option.key;
          
          return (
            <button
              key={option.key}
              onClick={() => onDateSelect(option.date, option.key)}
              disabled={disabled}
              className={cn(
                'px-4 py-2 rounded-cyber-pill text-cyber-sm font-medium transition-all duration-300',
                'focus:outline-none focus:ring-2 focus:ring-cyber-blue focus:ring-opacity-50',
                isSelected
                  ? 'bg-cyber-blue text-white shadow-cyber-glow-sm'
                  : 'bg-cyber-surface/50 text-text-secondary border border-gray-600 hover:border-cyber-blue hover:text-cyber-blue',
                disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }
);

CyberQuickDateSelector.displayName = 'CyberQuickDateSelector'; 