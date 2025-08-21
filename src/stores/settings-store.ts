import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { type UserSettings, validateUserSettings } from '../lib/validations/schemas';

interface SettingsState extends UserSettings {
  // Loading state
  isLoading: boolean;
  error: string | null;
  lastSaved: Date | null;
  
  // Actions
  loadSettings: () => Promise<void>;
  saveSettings: (settings: Partial<UserSettings>) => Promise<void>;
  updateSetting: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => Promise<void>;
  resetSettings: () => Promise<void>;
  exportSettings: () => Promise<string>;
  importSettings: (jsonString: string) => Promise<boolean>;
  
  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;
}

const defaultSettings: UserSettings = {
  package_split_threshold: 20,
  dhl_surcharge_percentage: 0,
  default_contact_number: '18305944019',
  processing_date_preference: 'today',
  export_preferences: {
    include_failed_orders: true,
    auto_download_reports: false
  },
  hs_code_formats: {
    DHL: {
      format_pattern: 'XXXX.XX.XX',
      separator: '.',
      total_digits: 8
    },
    YUN: {
      format_pattern: 'XXXXXXXX',
      separator: '',
      total_digits: 8
    },
    'SF Express': {
      format_pattern: 'XXXX-XX-XX',
      separator: '-',
      total_digits: 8
    },
    'China Post': {
      format_pattern: 'XXXXXXXX',
      separator: '',
      total_digits: 8
    },
    default: {
      format_pattern: 'XXXX.XX.XX',
      separator: '.',
      total_digits: 8
    }
  },
  carrier_preferences: {
    enabled_carriers: {
      'china-post': true,
      'dhl': true,
      'sf-express': true,
      'yun': true,
      '4px': true
    }
  }
};

export const useSettingsStore = create<SettingsState>()(
  devtools(
    persist(
      (set, get) => ({
        ...defaultSettings,
        isLoading: false,
        error: null,
        lastSaved: null,

        // Load settings from JSON file
        loadSettings: async () => {
          console.log('Settings Store - Loading settings, current hs_code_formats:', get().hs_code_formats);
          set({ isLoading: true, error: null });
          
          try {
            // Try to load from JSON file in storage/user-data/
            const response = await fetch('/storage/user-data/settings.json');
            
            if (response.ok) {
              const jsonData = await response.json();
              const validation = validateUserSettings(jsonData);
              
              if (validation.success) {
                set({ 
                  ...validation.data,
                  lastSaved: new Date()
                });
              } else {
                set({ error: `Invalid settings format: ${validation.error.message}` });
              }
            } else {
              // File doesn't exist, use default settings
              console.log('Settings file not found, using defaults');
              set({ ...defaultSettings });
            }
          } catch (error) {
            console.error('Error loading settings:', error);
            set({ error: error instanceof Error ? error.message : 'Unknown error' });
          } finally {
            set({ isLoading: false });
          }
        },

        // Save settings to JSON file
        saveSettings: async (newSettings: Partial<UserSettings>) => {
          set({ isLoading: true, error: null });
          
          try {
            const currentSettings = get();
            const updatedSettings: UserSettings = {
              package_split_threshold: newSettings.package_split_threshold ?? currentSettings.package_split_threshold,
              dhl_surcharge_percentage: newSettings.dhl_surcharge_percentage ?? currentSettings.dhl_surcharge_percentage,
              default_contact_number: newSettings.default_contact_number ?? currentSettings.default_contact_number,
              processing_date_preference: newSettings.processing_date_preference ?? currentSettings.processing_date_preference,
              export_preferences: {
                ...currentSettings.export_preferences,
                ...newSettings.export_preferences
              },
              hs_code_formats: {
                ...currentSettings.hs_code_formats,
                ...newSettings.hs_code_formats
              },
              carrier_preferences: {
                ...currentSettings.carrier_preferences,
                ...newSettings.carrier_preferences,
                enabled_carriers: {
                  ...currentSettings.carrier_preferences.enabled_carriers,
                  ...newSettings.carrier_preferences?.enabled_carriers
                }
              }
            };
            
            // Validate the updated settings
            const validation = validateUserSettings(updatedSettings);
            if (!validation.success) {
              set({ error: `Invalid settings: ${validation.error.message}` });
              return;
            }
            
            // Save to JSON file (simulated - in real app would use Node.js API)
            const jsonString = JSON.stringify(updatedSettings, null, 2);
            
            // For demo purposes, we'll store in localStorage as well
            localStorage.setItem('user-settings', jsonString);
            
            set({ 
              ...updatedSettings,
              lastSaved: new Date()
            });
            
            console.log('Settings saved successfully');
            
          } catch (error) {
            console.error('Error saving settings:', error);
            set({ error: error instanceof Error ? error.message : 'Unknown error' });
          } finally {
            set({ isLoading: false });
          }
        },

        // Update a single setting
        updateSetting: async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
          await get().saveSettings({ [key]: value } as Partial<UserSettings>);
        },

        // Reset to default settings
        resetSettings: async () => {
          await get().saveSettings(defaultSettings);
        },

        // Export settings as JSON string
        exportSettings: async () => {
          const currentSettings = get();
          const settingsToExport: UserSettings = {
            package_split_threshold: currentSettings.package_split_threshold,
            dhl_surcharge_percentage: currentSettings.dhl_surcharge_percentage,
            default_contact_number: currentSettings.default_contact_number,
            processing_date_preference: currentSettings.processing_date_preference,
            export_preferences: currentSettings.export_preferences,
            hs_code_formats: currentSettings.hs_code_formats,
            carrier_preferences: currentSettings.carrier_preferences
          };
          
          return JSON.stringify(settingsToExport, null, 2);
        },

        // Import settings from JSON string
        importSettings: async (jsonString: string) => {
          try {
            const parsedSettings = JSON.parse(jsonString);
            const validation = validateUserSettings(parsedSettings);
            
            if (!validation.success) {
              set({ error: `Invalid settings format: ${validation.error.message}` });
              return false;
            }
            
            await get().saveSettings(validation.data);
            return true;
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Invalid JSON format' });
            return false;
          }
        },

        // Set error
        setError: (error: string | null) => {
          set({ error });
        },

        // Clear error
        clearError: () => {
          set({ error: null });
        }
      }),
      {
        name: 'settings-store',
        partialize: (state: SettingsState) => ({
          package_split_threshold: state.package_split_threshold,
          dhl_surcharge_percentage: state.dhl_surcharge_percentage,
          default_contact_number: state.default_contact_number,
          processing_date_preference: state.processing_date_preference,
          export_preferences: state.export_preferences,
          hs_code_formats: state.hs_code_formats,
          carrier_preferences: state.carrier_preferences,
          lastSaved: state.lastSaved
        })
      }
    ),
    {
      name: 'settings-store'
    }
  )
); 