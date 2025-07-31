import React from 'react'

interface TableControlsProps {
  searchValue: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  filterValue: string
  onFilterChange: (value: string) => void
  filterOptions: Array<{ value: string; label: string }>
  resultCount: number
  totalCount: number
  className?: string
}

export default function TableControls({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  filterValue,
  onFilterChange,
  filterOptions,
  resultCount,
  totalCount,
  className = ""
}: TableControlsProps) {
  return (
    <div className={`flex flex-col sm:flex-row gap-4 mb-4 ${className}`}>
      <div className="flex-1">
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyber-blue"
        />
      </div>
      <div className="flex gap-2">
        <select
          value={filterValue}
          onChange={(e) => onFilterChange(e.target.value)}
          className="px-4 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-white focus:outline-none focus:ring-2 focus:ring-cyber-blue"
        >
          {filterOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="flex items-center px-3 py-2 bg-gray-800 border border-gray-600 rounded-[12px] text-sm text-gray-400">
          Showing {resultCount} of {totalCount}
        </div>
      </div>
    </div>
  )
}