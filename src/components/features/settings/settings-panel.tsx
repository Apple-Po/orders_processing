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
    package_split_threshold, 
    dhl_surcharge_percentage, 
    default_contact_number, 
    processing_date_preference, 
    export_preferences,
    updateSetting, 
    exportSettings, 
    importSettings 
  } = store;
  
  const currentSettings = {
    package_split_threshold,
    dhl_surcharge_percentage,
    default_contact_number,
    processing_date_preference,
    export_preferences,
    // Additional UI settings (not in schema but used in UI)
    itemsPerPage: 20,
    enableAnimations: true,
    enableInlineEdit: true,
    autoBackup: true,
    backupFrequency: 'daily',
    preferredCarrierOrder: 'dhl,sf,china_post,yun',
    defaultPackageValueLimit: 100,
  };
  
  const [tempSettings, setTempSettings] = useState(currentSettings);

  const handleSave = async () => {
    // Update core settings
    await updateSetting('package_split_threshold', tempSettings.package_split_threshold);
    await updateSetting('dhl_surcharge_percentage', tempSettings.dhl_surcharge_percentage);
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
      preferredCarrierOrder: tempSettings.preferredCarrierOrder,
      defaultPackageValueLimit: tempSettings.defaultPackageValueLimit,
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
            {/* Package Processing */}
            <div>
              <h3 className="text-lg font-semibold text-cyan-100 mb-4">Package Processing</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Package Split Threshold (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={tempSettings.package_split_threshold || 20}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      package_split_threshold: Number(e.target.value)
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                  <p className="text-xs text-cyan-400/70 mt-1">
                    Threshold for splitting packages when value exceeds limit
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Default Package Value Limit ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tempSettings.defaultPackageValueLimit || 100}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      defaultPackageValueLimit: Number(e.target.value)
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                  <p className="text-xs text-cyan-400/70 mt-1">
                    Default value limit for package declarations
                  </p>
                </div>
              </div>
            </div>

            {/* Carrier Settings */}
            <div>
              <h3 className="text-lg font-semibold text-cyan-100 mb-4">Carrier Settings</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    DHL Surcharge Percentage (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={tempSettings.dhl_surcharge_percentage || 5}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      dhl_surcharge_percentage: Number(e.target.value)
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                  <p className="text-xs text-cyan-400/70 mt-1">
                    Additional surcharge percentage for DHL shipments
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Preferred Carrier Order
                  </label>
                  <select
                    value={tempSettings.preferredCarrierOrder || 'dhl,sf,china_post,yun'}
                    onChange={(e) => setTempSettings({
                      ...tempSettings,
                      preferredCarrierOrder: e.target.value
                    })}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  >
                    <option value="dhl,sf,china_post,yun">DHL → SF → China Post → YUN</option>
                    <option value="sf,dhl,china_post,yun">SF → DHL → China Post → YUN</option>
                    <option value="china_post,sf,dhl,yun">China Post → SF → DHL → YUN</option>
                    <option value="yun,sf,dhl,china_post">YUN → SF → DHL → China Post</option>
                  </select>
                  <p className="text-xs text-cyan-400/70 mt-1">
                    Preferred order for carrier selection
                  </p>
                </div>
              </div>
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