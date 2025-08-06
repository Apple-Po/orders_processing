'use client';

import React, { useState } from 'react';
import { CyberCard } from '@/components/ui/cyber-card';
import { CyberButton } from '@/components/ui/cyber-button';
import { useSettingsStore } from '@/stores/settings-store';
import { Cog6ToothIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose }) => {
  const store = useSettingsStore();
  const { 
    default_contact_number, 
    processing_date_preference, 
    export_preferences,
    updateSetting, 
    exportSettings, 
    importSettings 
  } = store;
  
  const currentSettings = {
    default_contact_number,
    processing_date_preference,
    export_preferences,
    // Additional UI settings (not in schema but used in UI)
    itemsPerPage: 20,
    enableAnimations: true,
    enableInlineEdit: true,
    autoBackup: true,
    backupFrequency: 'daily',
  };
  
  const [tempSettings, setTempSettings] = useState(currentSettings);
  
  // Update tempSettings when store data changes
  React.useEffect(() => {
    setTempSettings(currentSettings);
  }, [JSON.stringify(currentSettings)]);

  const handleSave = async () => {
    // Update core settings
    await updateSetting('default_contact_number', tempSettings.default_contact_number);
    await updateSetting('processing_date_preference', tempSettings.processing_date_preference);
    await updateSetting('export_preferences', tempSettings.export_preferences);
    
    // Store UI preferences in localStorage for now
    localStorage.setItem('ui_preferences', JSON.stringify({
      itemsPerPage: tempSettings.itemsPerPage,
      enableAnimations: tempSettings.enableAnimations,
      enableInlineEdit: tempSettings.enableInlineEdit,
      autoBackup: tempSettings.autoBackup,
      backupFrequency: tempSettings.backupFrequency,
    }));
    
    onClose();
  };

  const handleReset = () => {
    setTempSettings(currentSettings);
  };

  const handleExport = () => {
    exportSettings();
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const importedSettings = JSON.parse(e.target?.result as string);
          importSettings(importedSettings);
          setTempSettings(importedSettings);
        } catch (error) {
          // Handle error silently for now
          // TODO: Add proper error handling
        }
      };
      reader.readAsText(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <CyberCard className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <Cog6ToothIcon className="h-6 w-6 text-cyan-400" />
              <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-400">
                Settings
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-cyan-500/10 rounded-lg transition-colors"
            >
              <XMarkIcon className="h-5 w-5 text-cyan-300" />
            </button>
          </div>

          {/* Settings Sections */}
          <div className="space-y-8">
            {/* Carrier & Package Settings */}
            <div className="p-4 bg-blue-900/20 border border-blue-500/50 rounded-lg">
              <h4 className="text-blue-400 font-medium mb-2">Package & Carrier Settings</h4>
              <p className="text-blue-300 text-sm mb-3">
                Configure DHL surcharge, package split threshold, state restrictions, and carrier rules.
              </p>
              <a 
                href="/settings/carriers" 
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded transition-colors"
              >
                Manage Carrier Settings →
              </a>
            </div>

            {/* UI Preferences */}
            <div>
              <h3 className="text-lg font-semibold text-cyan-100 mb-4">UI Preferences</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Items Per Page
                  </label>
                  <select
                    value={tempSettings.itemsPerPage || 20}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      itemsPerPage: Number(e.target.value)
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="enableAnimations"
                    checked={tempSettings.enableAnimations !== false}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      enableAnimations: e.target.checked
                    })}
                    className="h-4 w-4 text-cyan-500 focus:ring-cyan-500 border-cyan-500/30 rounded"
                  />
                  <label htmlFor="enableAnimations" className="text-sm text-cyan-300">
                    Enable UI Animations
                  </label>
                </div>

                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="enableInlineEdit"
                    checked={tempSettings.enableInlineEdit !== false}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      enableInlineEdit: e.target.checked
                    })}
                    className="h-4 w-4 text-cyan-500 focus:ring-cyan-500 border-cyan-500/30 rounded"
                  />
                  <label htmlFor="enableInlineEdit" className="text-sm text-cyan-300">
                    Enable Inline Editing
                  </label>
                </div>
              </div>
            </div>

            {/* Data Management */}
            <div>
              <h3 className="text-lg font-semibold text-cyan-100 mb-4">Data Management</h3>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="autoBackup"
                    checked={tempSettings.autoBackup !== false}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      autoBackup: e.target.checked
                    })}
                    className="h-4 w-4 text-cyan-500 focus:ring-cyan-500 border-cyan-500/30 rounded"
                  />
                  <label htmlFor="autoBackup" className="text-sm text-cyan-300">
                    Auto-backup data changes
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Backup Frequency
                  </label>
                  <select
                    value={tempSettings.backupFrequency || 'daily'}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      backupFrequency: e.target.value
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  >
                    <option value="hourly">Every Hour</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="manual">Manual Only</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-8 border-t border-cyan-500/30">
            <div className="flex space-x-2">
              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImport}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <CyberButton variant="outline" size="sm">
                  Import Settings
                </CyberButton>
              </div>
              <CyberButton variant="outline" size="sm" onClick={handleExport}>
                Export Settings
              </CyberButton>
            </div>
            
            <div className="flex space-x-3">
              <CyberButton variant="outline" onClick={handleReset}>
                Reset
              </CyberButton>
              <CyberButton variant="secondary" onClick={onClose}>
                Cancel
              </CyberButton>
              <CyberButton variant="primary" onClick={handleSave}>
                Save Settings
              </CyberButton>
            </div>
          </div>
        </CyberCard>
      </div>
    </div>
  );
}; 