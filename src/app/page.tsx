'use client';

import React from 'react';
import { 
  CyberCard, 
  CyberButton, 
  CyberUploadZone, 
  CyberDateSelector,
  CyberProgress,
  CyberActivity,
  CyberNavbar,
  CyberNavbarSpacer
} from '@/components/ui';
import { Upload, Zap, Database, FileText, Settings, Activity } from 'lucide-react';

export default function Home() {
  const handleFileUpload = (_files: File[]) => {
    // Handle file upload - files parameter unused in demo
  };

  const handleDateSelect = (_date: Date, _option: string) => {
    // Handle date selection - parameters unused in demo
  };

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
          <div className="cyber-section space-y-8">
            {/* Header */}
            <div className="text-center space-y-4">
              <h1 className="text-cyber-3xl font-bold text-gradient-cyber">
                Yes We Fulfill Dashboard
              </h1>
              <p className="text-cyber-lg text-text-secondary">
                Transform OrderDesk exports into optimized Dianxiaomi imports
              </p>
            </div>

            {/* Date Selection - Prominent Step */}
            <CyberCard title="Step 1: Select Processing Date" glow>
                              <CyberDateSelector
                  onDateSelected={handleDateSelect}
                />
            </CyberCard>

            {/* Upload Section */}
            <CyberCard title="Step 2: Upload Order Data" animate>
              <CyberUploadZone
                onDrop={handleFileUpload}
                title="Drop OrderDesk CSV Files Here"
                description="Or click to browse and select files"
              />
            </CyberCard>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <CyberCard variant="glass" animate>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-cyber-blue/20 rounded-cyber-lg flex items-center justify-center">
                    <Upload className="w-6 h-6 text-cyber-blue animate-float" />
                  </div>
                  <div>
                    <p className="text-cyber-sm text-text-secondary">Files Processed</p>
                    <p className="text-cyber-xl font-bold text-text-primary">156</p>
                  </div>
                </div>
              </CyberCard>

              <CyberCard variant="glass" animate>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-cyber-magenta/20 rounded-cyber-lg flex items-center justify-center">
                    <Zap className="w-6 h-6 text-cyber-magenta animate-float" />
                  </div>
                  <div>
                    <p className="text-cyber-sm text-text-secondary">Orders Today</p>
                    <p className="text-cyber-xl font-bold text-text-primary">2,847</p>
                  </div>
                </div>
              </CyberCard>

              <CyberCard variant="glass" animate>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-green-500/20 rounded-cyber-lg flex items-center justify-center">
                    <Database className="w-6 h-6 text-green-400 animate-float" />
                  </div>
                  <div>
                    <p className="text-cyber-sm text-text-secondary">Success Rate</p>
                    <p className="text-cyber-xl font-bold text-text-primary">98.5%</p>
                  </div>
                </div>
              </CyberCard>

              <CyberCard variant="glass" animate>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-yellow-500/20 rounded-cyber-lg flex items-center justify-center">
                    <Activity className="w-6 h-6 text-yellow-400 animate-float" />
                  </div>
                  <div>
                    <p className="text-cyber-sm text-text-secondary">Active Jobs</p>
                    <p className="text-cyber-xl font-bold text-text-primary">3</p>
                  </div>
                </div>
              </CyberCard>
            </div>

            {/* Progress Example */}
            <CyberCard title="Processing Status" animate>
              <div className="space-y-4">
                <CyberProgress value={75} showPercentage animated />
                <div className="flex items-center justify-between">
                  <span className="text-text-secondary">Current batch: 847/1,125 orders</span>
                  <CyberActivity active type="pulse" />
                </div>
              </div>
            </CyberCard>

            {/* Action Buttons */}
            <CyberCard title="Quick Actions" animate>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <CyberButton variant="primary" className="w-full">
                  <Upload className="w-4 h-4 mr-2" />
                  Process Orders
                </CyberButton>
                
                <CyberButton variant="secondary" className="w-full">
                  <Database className="w-4 h-4 mr-2" />
                  Manage Data
                </CyberButton>
                
                <CyberButton variant="outline" className="w-full">
                  <FileText className="w-4 h-4 mr-2" />
                  View Reports
                </CyberButton>
                
                <CyberButton variant="ghost" className="w-full">
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </CyberButton>
              </div>
            </CyberCard>

            {/* Feature Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CyberCard title="Recent Activity" animate>
                <div className="space-y-3">
                  {[
                    { action: 'Processed batch #1247', time: '2 minutes ago', status: 'success' },
                    { action: 'Updated carrier prices', time: '15 minutes ago', status: 'info' },
                    { action: 'Generated 156 P.Orders', time: '1 hour ago', status: 'success' },
                    { action: 'Data sync completed', time: '3 hours ago', status: 'info' },
                  ].map((item, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-cyber-surface/20 rounded-cyber-md">
                      <div className={`w-2 h-2 rounded-full ${
                        item.status === 'success' ? 'bg-green-400' : 'bg-cyber-blue'
                      } animate-pulse`} />
                      <div className="flex-1">
                        <p className="text-cyber-sm text-text-primary">{item.action}</p>
                        <p className="text-cyber-xs text-text-muted">{item.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CyberCard>

              <CyberCard title="System Health" animate>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Database</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="text-cyber-sm text-green-400">Online</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Processing Engine</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="text-cyber-sm text-green-400">Running</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Data Sync</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                      <span className="text-cyber-sm text-yellow-400">Syncing</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">Export Service</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="text-cyber-sm text-green-400">Ready</span>
                    </div>
                  </div>
                </div>
              </CyberCard>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
} 