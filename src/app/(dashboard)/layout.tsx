import React from 'react';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-900">
      {/* Simplified layout for debugging */}
      <div className="p-4">
        {children}
      </div>
    </div>
  );
} 