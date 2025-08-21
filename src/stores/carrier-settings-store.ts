import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

export interface CarrierRule {
  id: string
  name: string
  description?: string
  type: 'state_restriction' | 'country_exception' | 'surcharge_modifier' | 'carrier_priority'
  active: boolean
  priority: number
  conditions: {
    carriers?: string[]          // ['YUN', 'DHL', 'SF', 'China Post']
    shippingMethods?: string[]   // ['Yun', 'Yun Island', 'EXDCD', etc.]
    states?: string[]            // ['AK', 'HI', 'PR', etc.]
    countries?: string[]         // ['US', 'CA', etc.]
    productTypes?: string[]      // ['5panelhats', 'Activesneakers', etc.]
  }
  action: {
    type: 'block' | 'surcharge' | 'redirect' | 'prioritize'
    value?: number               // For surcharge percentage
    alternativeCarrier?: string  // For redirect
    reason?: string             // User-friendly message
  }
  createdAt: Date
  updatedAt: Date
}

export interface RuleStats {
  stateRestrictions: number
  surchargeRules: number
  priorityRules: number
  totalActive: number
  totalInactive: number
}

interface CarrierSettingsState {
  // Data
  rules: CarrierRule[]
  editingRule: CarrierRule | null
  
  // Loading states
  isLoading: boolean
  error: string | null
  lastSaved: Date | null
  
  // Computed values
  activeRulesCount: number
  
  // Actions
  loadRules: () => Promise<void>
  addRule: (rule: Omit<CarrierRule, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  updateRule: (id: string, updates: Partial<CarrierRule>) => Promise<void>
  deleteRule: (id: string) => Promise<void>
  toggleRule: (id: string) => Promise<void>
  
  // Rule management
  selectRuleForEdit: (id: string) => void
  clearEditingRule: () => void
  duplicateRule: (id: string) => Promise<void>
  
  // Batch operations
  deleteAllRules: () => Promise<void>
  activateAllRules: () => Promise<void>
  deactivateAllRules: () => Promise<void>
  
  // Import/Export
  exportRules: () => Promise<string>
  importRules: (jsonString: string) => Promise<boolean>
  
  // Server persistence
  saveRulesToServer: (rules: CarrierRule[]) => Promise<boolean>
  
  // Validation
  validateRule: (rule: CarrierRule) => string[]
  findConflictingRules: (rule: CarrierRule) => CarrierRule[]
  
  // Stats
  getRuleStats: () => RuleStats
  
  // Error handling
  setError: (error: string | null) => void
  clearError: () => void
}

const generateId = () => `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

export const useCarrierSettingsStore = create<CarrierSettingsState>()(
  devtools(
    (set, get) => ({
        // Initial state
        rules: [],
        editingRule: null,
        isLoading: false,
        error: null,
        lastSaved: null,
        activeRulesCount: 0,

        // Load rules from storage
        loadRules: async () => {
          set({ isLoading: true, error: null })
          
          try {
            const response = await fetch('/api/carrier-rules')
            
            if (response.ok) {
              const rules: CarrierRule[] = await response.json()
              
              // Validate and set rules
              const validRules = rules.filter(rule => 
                rule.id && rule.name && rule.type && typeof rule.active === 'boolean'
              )
              
              set({ 
                rules: validRules,
                activeRulesCount: validRules.filter(rule => rule.active).length,
                lastSaved: new Date()
              })
            } else {
              console.log('Carrier rules API response not ok, starting with empty rules')
              set({ rules: [], activeRulesCount: 0 })
            }
          } catch (error) {
            console.error('Error loading carrier rules:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error loading rules' })
          } finally {
            set({ isLoading: false })
          }
        },

        // Helper function to save rules to server
        saveRulesToServer: async (rules: CarrierRule[]) => {
          try {
            const response = await fetch('/api/carrier-rules', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(rules),
            })
            
            if (!response.ok) {
              const errorData = await response.json()
              throw new Error(errorData.error || 'Failed to save rules to server')
            }
            
            const result = await response.json()
            console.log('Rules saved to server:', result.message)
            return true
          } catch (error) {
            console.error('Error saving rules to server:', error)
            throw error
          }
        },

        // Add new rule
        addRule: async (ruleData) => {
          set({ isLoading: true, error: null })
          
          try {
            const newRule: CarrierRule = {
              ...ruleData,
              id: generateId(),
              createdAt: new Date(),
              updatedAt: new Date()
            }
            
            // Validate rule
            const validationErrors = get().validateRule(newRule)
            if (validationErrors.length > 0) {
              set({ error: `Validation failed: ${validationErrors.join(', ')}` })
              return
            }
            
            const currentRules = get().rules
            const updatedRules = [...currentRules, newRule]
            
            // Save to server first
            await get().saveRulesToServer(updatedRules)
            
            // Update local state only after successful server save
            set({ 
              rules: updatedRules,
              activeRulesCount: updatedRules.filter(rule => rule.active).length,
              lastSaved: new Date()
            })
            
            console.log('Rule added successfully:', newRule.name)
            
          } catch (error) {
            console.error('Error adding rule:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error adding rule' })
          } finally {
            set({ isLoading: false })
          }
        },

        // Update existing rule
        updateRule: async (id, updates) => {
          set({ isLoading: true, error: null })
          
          try {
            const currentRules = get().rules
            const ruleIndex = currentRules.findIndex(rule => rule.id === id)
            
            if (ruleIndex === -1) {
              set({ error: 'Rule not found' })
              return
            }
            
            const updatedRule: CarrierRule = {
              ...currentRules[ruleIndex],
              ...updates,
              updatedAt: new Date()
            }
            
            // Validate updated rule
            const validationErrors = get().validateRule(updatedRule)
            if (validationErrors.length > 0) {
              set({ error: `Validation failed: ${validationErrors.join(', ')}` })
              return
            }
            
            const updatedRules = [...currentRules]
            updatedRules[ruleIndex] = updatedRule
            
            // Save to server first
            await get().saveRulesToServer(updatedRules)
            
            // Update local state only after successful server save
            set({ 
              rules: updatedRules,
              activeRulesCount: updatedRules.filter(rule => rule.active).length,
              lastSaved: new Date()
            })
            
            console.log('Rule updated successfully:', updatedRule.name)
            
          } catch (error) {
            console.error('Error updating rule:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error updating rule' })
          } finally {
            set({ isLoading: false })
          }
        },

        // Delete rule
        deleteRule: async (id) => {
          set({ isLoading: true, error: null })
          
          try {
            const currentRules = get().rules
            const updatedRules = currentRules.filter(rule => rule.id !== id)
            
            // Save to server first
            await get().saveRulesToServer(updatedRules)
            
            // Update local state only after successful server save
            set({ 
              rules: updatedRules,
              activeRulesCount: updatedRules.filter(rule => rule.active).length,
              lastSaved: new Date()
            })
            
            console.log('Rule deleted successfully')
            
          } catch (error) {
            console.error('Error deleting rule:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error deleting rule' })
          } finally {
            set({ isLoading: false })
          }
        },

        // Toggle rule active status
        toggleRule: async (id) => {
          const currentRules = get().rules
          const rule = currentRules.find(rule => rule.id === id)
          
          if (rule) {
            await get().updateRule(id, { active: !rule.active })
          }
        },

        // Rule management
        selectRuleForEdit: (id) => {
          const rule = get().rules.find(rule => rule.id === id)
          set({ editingRule: rule || null })
        },

        clearEditingRule: () => {
          set({ editingRule: null })
        },

        duplicateRule: async (id) => {
          const rule = get().rules.find(rule => rule.id === id)
          if (rule) {
            const duplicatedRule = {
              ...rule,
              name: `${rule.name} (Copy)`,
              active: false
            }
            delete (duplicatedRule as any).id
            delete (duplicatedRule as any).createdAt
            delete (duplicatedRule as any).updatedAt
            
            // Use addRule which already handles server persistence
            await get().addRule(duplicatedRule)
          }
        },

        // Batch operations
        deleteAllRules: async () => {
          set({ isLoading: true, error: null })
          
          try {
            await get().saveRulesToServer([])
            set({ rules: [], activeRulesCount: 0, lastSaved: new Date() })
          } catch (error) {
            console.error('Error deleting all rules:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error deleting all rules' })
          } finally {
            set({ isLoading: false })
          }
        },

        activateAllRules: async () => {
          set({ isLoading: true, error: null })
          
          try {
            const updatedRules = get().rules.map(rule => ({
              ...rule,
              active: true,
              updatedAt: new Date()
            }))
            
            await get().saveRulesToServer(updatedRules)
            
            set({ 
              rules: updatedRules,
              activeRulesCount: updatedRules.length,
              lastSaved: new Date()
            })
          } catch (error) {
            console.error('Error activating all rules:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error activating all rules' })
          } finally {
            set({ isLoading: false })
          }
        },

        deactivateAllRules: async () => {
          set({ isLoading: true, error: null })
          
          try {
            const updatedRules = get().rules.map(rule => ({
              ...rule,
              active: false,
              updatedAt: new Date()
            }))
            
            await get().saveRulesToServer(updatedRules)
            
            set({ 
              rules: updatedRules,
              activeRulesCount: 0,
              lastSaved: new Date()
            })
          } catch (error) {
            console.error('Error deactivating all rules:', error)
            set({ error: error instanceof Error ? error.message : 'Unknown error deactivating all rules' })
          } finally {
            set({ isLoading: false })
          }
        },

        // Import/Export
        exportRules: async () => {
          const rules = get().rules
          return JSON.stringify(rules, null, 2)
        },

        importRules: async (jsonString) => {
          set({ isLoading: true, error: null })
          
          try {
            const importedRules: CarrierRule[] = JSON.parse(jsonString)
            
            // Validate imported rules
            const validRules = importedRules.filter(rule => {
              const errors = get().validateRule(rule)
              return errors.length === 0
            })
            
            if (validRules.length === 0) {
              set({ error: 'No valid rules found in import data' })
              return false
            }
            
            // Regenerate IDs to avoid conflicts
            const rulesWithNewIds = validRules.map(rule => ({
              ...rule,
              id: generateId(),
              createdAt: new Date(),
              updatedAt: new Date()
            }))
            
            // Save to server first
            await get().saveRulesToServer(rulesWithNewIds)
            
            // Update local state only after successful server save
            set({ 
              rules: rulesWithNewIds,
              activeRulesCount: rulesWithNewIds.filter(rule => rule.active).length,
              lastSaved: new Date()
            })
            
            return true
            
          } catch (error) {
            console.error('Error importing rules:', error)
            set({ error: error instanceof Error ? error.message : 'Invalid JSON format or save error' })
            return false
          } finally {
            set({ isLoading: false })
          }
        },

        // Validation
        validateRule: (rule) => {
          const errors: string[] = []
          
          if (!rule.name || rule.name.trim().length === 0) {
            errors.push('Rule name is required')
          }
          
          if (!rule.type) {
            errors.push('Rule type is required')
          }
          
          if (!rule.conditions || Object.keys(rule.conditions).length === 0) {
            errors.push('At least one condition must be specified')
          }
          
          if (!rule.action || !rule.action.type) {
            errors.push('Action type is required')
          }
          
          if (rule.action.type === 'surcharge' && (!rule.action.value || rule.action.value <= 0)) {
            errors.push('Surcharge value must be greater than 0')
          }
          
          if (rule.action.type === 'redirect' && !rule.action.alternativeCarrier) {
            errors.push('Alternative carrier is required for redirect actions')
          }
          
          return errors
        },

        findConflictingRules: (rule) => {
          const allRules = get().rules
          const conflicts: CarrierRule[] = []
          
          allRules.forEach(existingRule => {
            if (existingRule.id === rule.id || !existingRule.active) return
            
            // Check for overlapping conditions
            const hasOverlappingCarriers = rule.conditions.carriers?.some(carrier =>
              existingRule.conditions.carriers?.includes(carrier)
            )
            
            const hasOverlappingStates = rule.conditions.states?.some(state =>
              existingRule.conditions.states?.includes(state)
            )
            
            if (hasOverlappingCarriers && hasOverlappingStates) {
              conflicts.push(existingRule)
            }
          })
          
          return conflicts
        },

        // Stats
        getRuleStats: () => {
          const rules = get().rules
          
          return {
            stateRestrictions: rules.filter(rule => rule.type === 'state_restriction').length,
            surchargeRules: rules.filter(rule => rule.type === 'surcharge_modifier').length,
            priorityRules: rules.filter(rule => rule.type === 'carrier_priority').length,
            totalActive: rules.filter(rule => rule.active).length,
            totalInactive: rules.filter(rule => !rule.active).length
          }
        },

        // Error handling
        setError: (error) => {
          set({ error })
        },

        clearError: () => {
          set({ error: null })
        }

      }),
      { name: 'carrier-settings-store' }
    )
  ) 