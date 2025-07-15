import React from 'react';
import { CyberNavbar, CyberNavbarSpacer } from '@/components/ui';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-cyber-dark">
      {/* Animated cyberpunk background */}
      <div className="fixed inset-0 bg-cyber-grid-animated opacity-30" />
      
      {/* Navigation */}
      <CyberNavbar />
      <CyberNavbarSpacer />
      
      {/* Main content */}
      <main className="relative z-10">
        <div className="cyber-container">
          {children}
        </div>
      </main>
    </div>
  );
} 