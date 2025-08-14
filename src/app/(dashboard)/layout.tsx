import React from 'react';
import { CyberNavbar, CyberNavbarSpacer } from '@/components/ui/cyber-navbar';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-900">
      {/* Navigation */}
      <CyberNavbar />
      
      {/* Content with proper spacing */}
      <CyberNavbarSpacer />
      <div className="p-4">
        {children}
      </div>
    </div>
  );
} 