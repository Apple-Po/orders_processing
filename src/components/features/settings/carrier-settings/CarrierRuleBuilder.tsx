'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { CyberCard } from '@/components/ui/cyber-card'
import { CyberButton } from '@/components/ui/cyber-button'
import { CarrierRule, useCarrierSettingsStore } from '@/stores/carrier-settings-store'
import { 
  XMarkIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  PlusIcon
} from '@heroicons/react/24/outline'

interface CarrierRuleBuilderProps {
  isOpen: boolean
  onClose: () => void
  onSave: (rule: Omit<CarrierRule, 'id' | 'createdAt' | 'updatedAt'>) => void
  editingRule?: CarrierRule | null
}

interface StepInfo {
  number: number
  title: string
  description: string
}

type BuilderStep = 1 | 2 | 3 | 4

interface CarrierInfo {
  name: string
  shippingMethods: string[]
  countries: string[]
  hasStateSpecific: boolean
}
const US_STATES = [
  'AA', 'AE', 'AK', 'AL', 'AP', 'AR', 'AZ', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'IA', 'ID', 'IL', 'IN', 'KS', 
  'KY', 'LA', 'MA', 'MD', 'ME', 'MI', 'MN', 'MO', 'MS', 'MT', 'NC', 'ND', 'NE', 'NH', 'NJ', 'NM', 
  'NV', 'NY', 'OH', 'OK', 'OR', 'PA', 'PR', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VA', 'VI', 'VT', 
  'WA', 'WI', 'WV', 'WY'
]

export const CarrierRuleBuilder: React.FC<CarrierRuleBuilderProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRule
}) => {
  const [currentStep, setCurrentStep] = useState<BuilderStep>(1)
  const [ruleData, setRuleData] = useState<Partial<CarrierRule>>({
    name: '',
    description: '',
    type: 'state_restriction',
    active: true,
    priority: 100,
    conditions: {},
    action: { type: 'block' }
  })
  const [errors, setErrors] = useState<string[]>([])
  const [carriersData, setCarriersData] = useState<CarrierInfo[]>([])
  const [loadingCarriers, setLoadingCarriers] = useState(true)
  const [productTypes, setProductTypes] = useState<string[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)

  // Step information
  const steps: StepInfo[] = [
    { number: 1, title: 'Basic Info', description: 'Rule name and type' },
    { number: 2, title: 'Conditions', description: 'Carriers, methods, states & products' },
    { number: 3, title: 'Action', description: 'What happens when matched' },
    { number: 4, title: 'Review', description: 'Confirm and save' }
  ]

  // Get store methods
  const { addRule, updateRule } = useCarrierSettingsStore()

  // Load carriers data from API
  useEffect(() => {
    const loadCarriers = async () => {
      try {
        setLoadingCarriers(true)
        const response = await fetch('/api/data/carriers')
        const data = await response.json()
        
        if (data.success) {
          setCarriersData(data.carriers)
        } else {
          console.error('Failed to load carriers:', data.error)
          setCarriersData([])
        }
      } catch (error) {
        console.error('Error loading carriers:', error)
        setCarriersData([])
      } finally {
        setLoadingCarriers(false)
      }
    }

    const loadProducts = async () => {
      try {
        setLoadingProducts(true)
        const response = await fetch('/api/data/products')
        const data = await response.json()
        
        if (data.productDatabase) {
          // Extract unique product types
          const types = Array.from(new Set(
            data.productDatabase.map((product: any) => product.product_type)
          )).sort() as string[]
          setProductTypes(types)
        } else {
          console.error('Failed to load products')
          setProductTypes([])
        }
      } catch (error) {
        console.error('Error loading products:', error)
        setProductTypes([])
      } finally {
        setLoadingProducts(false)
      }
    }
    
    if (isOpen) {
      loadCarriers()
      loadProducts()
    }
  }, [isOpen])

  // Load editing rule data
  useEffect(() => {
    if (editingRule) {
      setRuleData(editingRule)
      setCurrentStep(1)
    } else {
      setRuleData({
        name: '',
        description: '',
        type: 'state_restriction',
        active: true,
        priority: 100,
        conditions: {},
        action: { type: 'block' }
      })
      setCurrentStep(1)
    }
  }, [editingRule])

  // Validate current step
  const validateStep = (step: BuilderStep): string[] => {
    const stepErrors: string[] = []
    
    switch (step) {
      case 1:
        if (!ruleData.name?.trim()) stepErrors.push('Rule name is required')
        if (!ruleData.type) stepErrors.push('Rule type is required')
        break
        
      case 2:
        if (!ruleData.conditions || Object.keys(ruleData.conditions).length === 0) {
          stepErrors.push('At least one condition must be specified')
        }
        break
        
      case 3:
        if (!ruleData.action?.type) {
          stepErrors.push('Action type is required')
        }
        if (ruleData.action?.type === 'surcharge' && (!ruleData.action?.value || ruleData.action.value <= 0)) {
          stepErrors.push('Surcharge value must be greater than 0')
        }
        if (ruleData.action?.type === 'redirect' && !ruleData.action?.alternativeCarrier) {
          stepErrors.push('Alternative carrier is required for redirect actions')
        }
        break
    }
    
    return stepErrors
  }

  // Navigation handlers
  const nextStep = () => {
    const stepErrors = validateStep(currentStep)
    setErrors(stepErrors)
    
    if (stepErrors.length === 0 && currentStep < 4) {
      setCurrentStep((prev) => (prev + 1) as BuilderStep)
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as BuilderStep)
      setErrors([])
    }
  }

  // Handle save (can be called from any step)
  const handleSave = async () => {
    const allErrors = [1, 2, 3].flatMap(step => validateStep(step as BuilderStep))
    setErrors(allErrors)
    
    if (allErrors.length === 0) {
      try {
        if (editingRule) {
          // Update existing rule
          await updateRule(editingRule.id, ruleData as Partial<CarrierRule>)
        } else {
          // Create new rule
          await addRule(ruleData as Omit<CarrierRule, 'id' | 'createdAt' | 'updatedAt'>)
        }
        onClose()
      } catch (error) {
        console.error('Error saving rule:', error)
        setErrors(['Failed to save rule. Please try again.'])
      }
    }
  }

  // Handle step navigation
  const goToStep = (step: BuilderStep) => {
    setCurrentStep(step)
    setErrors([]) // Clear errors when navigating
  }

  // Multi-select handlers
  const toggleArrayValue = <T,>(array: T[] = [], value: T): T[] => {
    return array.includes(value) 
      ? array.filter(item => item !== value)
      : [...array, value]
  }

  const updateConditions = (key: keyof CarrierRule['conditions'], value: any) => {
    setRuleData(prev => ({
      ...prev,
      conditions: {
        ...prev.conditions,
        [key]: value
      }
    }))
  }

  const updateAction = (key: keyof CarrierRule['action'], value: any) => {
    setRuleData(prev => ({
      ...prev,
      action: {
        type: 'block', // Ensure we always have a valid action type
        ...prev.action,
        [key]: value
      }
    }))
  }

  // Generate rule preview
  // Get available shipping methods based on selected carriers
  const availableShippingMethods = useMemo(() => {
    const selectedCarriers = ruleData.conditions?.carriers || []
    if (selectedCarriers.length === 0) return []
    
    const methodsSet = new Set<string>()
    selectedCarriers.forEach(carrierName => {
      const carrier = carriersData.find(c => c.name === carrierName)
      if (carrier) {
        carrier.shippingMethods.forEach(method => methodsSet.add(method))
      }
    })
    
    return Array.from(methodsSet).sort()
  }, [carriersData, ruleData.conditions?.carriers])

  const generatePreview = () => {
    const conditions = []
    const { conditions: cond, action } = ruleData
    
    if (cond?.carriers?.length) {
      conditions.push(`When shipping with ${cond.carriers.join(' or ')}`)
    }
    
    if (cond?.shippingMethods?.length) {
      conditions.push(`Using ${cond.shippingMethods.join(' or ')} method`)
    }
    
    if (cond?.states?.length) {
      conditions.push(`To ${cond.states.join(', ')}`)
    }
    
    if (cond?.countries?.length) {
      conditions.push(`In ${cond.countries.join(', ')}`)
    }
    
    if (cond?.productTypes?.length) {
      conditions.push(`For ${cond.productTypes.join(', ')} products`)
    }
    
    let actionText = ''
    switch (action?.type) {
      case 'block':
        actionText = `Block shipping${action.reason ? `: ${action.reason}` : ''}`
        break
      case 'surcharge':
        actionText = `Add ${action.value}% surcharge`
        break
      case 'redirect':
        actionText = `Redirect to ${action.alternativeCarrier}`
        break
      case 'prioritize':
        actionText = 'Prioritize this carrier option'
        break
    }
    
    return {
      conditions: conditions.join(' '),
      action: actionText
    }
  }

  const preview = generatePreview()

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <CyberCard className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-400">
                {editingRule ? `Edit Rule: ${editingRule.name}` : 'Create New Carrier Rule'}
              </h2>
              <p className="text-gray-400 mt-1">
                Step {currentStep} of 4: {steps[currentStep - 1]?.description}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-cyan-500/10 rounded-lg transition-colors"
            >
              <XMarkIcon className="h-5 w-5 text-cyan-300" />
            </button>
          </div>

          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              {steps.map((step, index) => (
                <div key={step.number} className="flex items-center">
                  <button
                    onClick={() => goToStep(step.number as BuilderStep)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200 hover:scale-105 ${
                      step.number < currentStep ? 'bg-green-500 text-white hover:bg-green-600' :
                      step.number === currentStep ? 'bg-cyber-blue text-white hover:bg-cyan-600' :
                      'bg-gray-600 text-gray-300 hover:bg-gray-500'
                    }`}
                    title={`Go to ${step.title}`}
                  >
                    {step.number < currentStep ? <CheckIcon className="w-4 h-4" /> : step.number}
                  </button>
                  {index < steps.length - 1 && (
                    <div className={`w-16 h-1 mx-2 transition-colors ${
                      step.number < currentStep ? 'bg-green-500' : 'bg-gray-600'
                    }`} />
                  )}
                </div>
              ))}
            </div>
            
            {/* Step titles */}
            <div className="flex justify-between text-sm">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className={`text-center flex-1 ${
                    step.number === currentStep ? 'text-cyber-blue font-semibold' : 'text-gray-400'
                  }`}
                >
                  <div className="font-medium">{step.title}</div>
                  <div className="text-xs text-gray-500">{step.description}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Error Display */}
          {errors.length > 0 && (
            <div className="mb-6 p-4 bg-red-900/20 border border-red-500/50 rounded-lg">
              <div className="flex items-start space-x-2">
                <ExclamationTriangleIcon className="w-5 h-5 text-red-400 mt-0.5" />
                <div>
                  <h4 className="text-red-400 font-medium">Please fix these errors:</h4>
                  <ul className="text-red-300 text-sm mt-1 list-disc list-inside">
                    {errors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Step Content */}
          <div className="mb-8">
            {/* Step 1: Basic Info */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold text-cyber-blue">Basic Information</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-2">
                      Rule Name *
                    </label>
                    <input
                      type="text"
                      value={ruleData.name || ''}
                      onChange={(e) => setRuleData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., Block AK/HI for YUN Express"
                      className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-2">
                      Rule Type *
                    </label>
                    <select
                      value={ruleData.type || 'state_restriction'}
                      onChange={(e) => setRuleData(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    >
                      <option value="state_restriction">State Restriction</option>
                      <option value="country_exception">Country Exception</option>
                      <option value="surcharge_modifier">Surcharge Modifier</option>
                      <option value="carrier_priority">Carrier Priority</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Description
                  </label>
                  <textarea
                    value={ruleData.description || ''}
                    onChange={(e) => setRuleData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe what this rule does and why it's needed"
                    rows={3}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-2">
                      Priority (1-1000)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={ruleData.priority || 100}
                      onChange={(e) => setRuleData(prev => ({ ...prev, priority: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    />
                    <p className="text-xs text-gray-400 mt-1">Lower numbers = higher priority</p>
                  </div>
                  
                  <div>
                    <label className="flex items-center space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleData.active}
                        onChange={(e) => setRuleData(prev => ({ ...prev, active: e.target.checked }))}
                        className="h-4 w-4 text-cyan-500 focus:ring-cyan-500 border-cyan-500/30 rounded"
                      />
                      <span className="text-sm text-cyan-300">Rule is active</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Conditions */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold text-cyber-blue">Conditions</h3>
                <p className="text-gray-400">Select when this rule should apply. At least one condition is required.</p>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Carriers */}
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-3">
                      Carriers
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {loadingCarriers ? (
                        <div className="col-span-2 text-center py-4 text-gray-400">
                          Loading carriers...
                        </div>
                      ) : carriersData.length === 0 ? (
                        <div className="col-span-2 text-center py-4 text-red-400">
                          No carriers found
                        </div>
                      ) : (
                        carriersData.map((carrier) => (
                          <label key={carrier.name} className="flex items-center space-x-2 cursor-pointer p-2 rounded border border-gray-600 hover:border-cyan-500/50 transition-colors">
                            <input
                              type="checkbox"
                              checked={ruleData.conditions?.carriers?.includes(carrier.name) || false}
                              onChange={() => updateConditions('carriers', toggleArrayValue(ruleData.conditions?.carriers, carrier.name))}
                              className="h-4 w-4 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                            />
                            <span className="text-sm text-white">{carrier.name}</span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Shipping Methods */}
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-3">
                      Shipping Methods
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {availableShippingMethods.length === 0 ? (
                        <div className="col-span-2 text-center py-4 text-gray-400">
                          {ruleData.conditions?.carriers?.length ? 'No shipping methods found' : 'Select carriers first'}
                        </div>
                      ) : (
                        availableShippingMethods.map((method) => (
                          <label key={method} className="flex items-center space-x-2 cursor-pointer p-2 rounded border border-gray-600 hover:border-cyan-500/50 transition-colors">
                            <input
                              type="checkbox"
                              checked={ruleData.conditions?.shippingMethods?.includes(method) || false}
                              onChange={() => updateConditions('shippingMethods', toggleArrayValue(ruleData.conditions?.shippingMethods, method))}
                              className="h-4 w-4 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                            />
                            <span className="text-sm text-white">{method}</span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* States */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    States/Territories
                  </label>
                  <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2 max-h-40 overflow-y-auto">
                    {US_STATES.map((state) => (
                      <label key={state} className="flex items-center space-x-1 cursor-pointer p-1 rounded border border-gray-600 hover:border-cyan-500/50 transition-colors">
                        <input
                          type="checkbox"
                          checked={ruleData.conditions?.states?.includes(state) || false}
                          onChange={() => updateConditions('states', toggleArrayValue(ruleData.conditions?.states, state))}
                          className="h-3 w-3 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                        />
                        <span className="text-xs text-white">{state}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Product Types */}
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    Product Types
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                    {loadingProducts ? (
                      <div className="col-span-full text-center py-4 text-gray-400">
                        Loading product types...
                      </div>
                    ) : productTypes.length === 0 ? (
                      <div className="col-span-full text-center py-4 text-red-400">
                        No product types found
                      </div>
                    ) : (
                      productTypes.map((productType) => (
                        <label key={productType} className="flex items-center space-x-2 cursor-pointer p-2 rounded border border-gray-600 hover:border-cyan-500/50 transition-colors">
                          <input
                            type="checkbox"
                            checked={ruleData.conditions?.productTypes?.includes(productType) || false}
                            onChange={() => updateConditions('productTypes', toggleArrayValue(ruleData.conditions?.productTypes, productType))}
                            className="h-3 w-3 text-magenta-500 focus:ring-magenta-500 border-magenta-500/30 rounded"
                          />
                          <span className="text-xs text-white">{productType}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* Step 3: Action */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold text-cyber-blue">Action</h3>
                <p className="text-gray-400">Define what happens when the conditions are met.</p>
                
                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-3">
                    Action Type *
                  </label>
                  <select
                    value={ruleData.action?.type || 'block'}
                    onChange={(e) => updateAction('type', e.target.value)}
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  >
                    <option value="block">Block - Prevent shipping with this carrier/method</option>
                    <option value="surcharge">Surcharge - Add extra fee</option>
                    <option value="redirect">Redirect - Use different carrier</option>
                    <option value="prioritize">Prioritize - Prefer this option</option>
                  </select>
                </div>

                {/* Conditional fields based on action type */}
                {ruleData.action?.type === 'surcharge' && (
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-2">
                      Surcharge Percentage *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={ruleData.action?.value || ''}
                      onChange={(e) => updateAction('value', Number(e.target.value))}
                      placeholder="e.g., 15 for 15% surcharge"
                      className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    />
                    <p className="text-xs text-gray-400 mt-1">Enter percentage value (e.g., 15 for 15%)</p>
                  </div>
                )}

                {ruleData.action?.type === 'redirect' && (
                  <div>
                    <label className="block text-sm font-medium text-cyan-300 mb-2">
                      Alternative Carrier *
                    </label>
                    <select
                      value={ruleData.action?.alternativeCarrier || ''}
                      onChange={(e) => updateAction('alternativeCarrier', e.target.value)}
                      className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    >
                      <option value="">Select alternative carrier</option>
                      {carriersData.map((carrier) => (
                        <option key={carrier.name} value={carrier.name}>{carrier.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-cyan-300 mb-2">
                    Reason/Message
                  </label>
                  <input
                    type="text"
                    value={ruleData.action?.reason || ''}
                    onChange={(e) => updateAction('reason', e.target.value)}
                    placeholder="e.g., AK/HI not supported, Remote area surcharge"
                    className="w-full px-3 py-2 bg-gray-900/50 border border-cyan-500/30 rounded-md text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                  <p className="text-xs text-gray-400 mt-1">Optional message shown to user</p>
                </div>
              </div>
            )}

            {/* Step 4: Review */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <h3 className="text-xl font-semibold text-cyber-blue">Review & Save</h3>
                <p className="text-gray-400">Review your rule configuration before saving.</p>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="text-lg font-semibold text-white">Rule Details</h4>
                    <div className="p-4 bg-gray-800/50 rounded-lg space-y-2">
                      <div><strong>Name:</strong> {ruleData.name}</div>
                      <div><strong>Type:</strong> {ruleData.type}</div>
                      <div><strong>Priority:</strong> {ruleData.priority}</div>
                      <div><strong>Status:</strong> {ruleData.active ? 'Active' : 'Inactive'}</div>
                      {ruleData.description && <div><strong>Description:</strong> {ruleData.description}</div>}
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h4 className="text-lg font-semibold text-white">Rule Logic</h4>
                    <div className="p-4 bg-gray-800/50 rounded-lg space-y-2">
                      <div><strong>When:</strong> {preview.conditions || 'Any shipment'}</div>
                      <div><strong>Then:</strong> {preview.action || 'No action defined'}</div>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-blue-900/20 border border-blue-500/50 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <InformationCircleIcon className="w-5 h-5 text-blue-400 mt-0.5" />
                    <div>
                      <h4 className="text-blue-400 font-medium">Rule Preview</h4>
                      <p className="text-blue-300 text-sm mt-1">
                        {preview.conditions ? `${preview.conditions}, then ${preview.action.toLowerCase()}` : 'Configure conditions and action to see preview'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-6 border-t border-gray-700">
            <CyberButton 
              variant="outline" 
              onClick={currentStep === 1 ? onClose : prevStep}
              className="flex items-center space-x-2"
            >
              {currentStep === 1 ? (
                <>
                  <XMarkIcon className="w-4 h-4" />
                  <span>Cancel</span>
                </>
              ) : (
                <>
                  <ArrowLeftIcon className="w-4 h-4" />
                  <span>Back</span>
                </>
              )}
            </CyberButton>
            
            <div className="flex items-center space-x-3">
              {/* Save button - only show when editing existing rules */}
              {editingRule && (
                <CyberButton 
                  onClick={handleSave}
                  variant="outline"
                  className="flex items-center space-x-2 text-green-400 border-green-500/30 hover:border-green-500/50"
                >
                  <CheckIcon className="w-4 h-4" />
                  <span>Save Changes</span>
                </CyberButton>
              )}
              
              {/* Next/Finish button */}
              {currentStep < 4 ? (
                <CyberButton 
                  onClick={nextStep}
                  className="flex items-center space-x-2"
                >
                  <span>Next</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </CyberButton>
              ) : (
                <CyberButton 
                  onClick={() => {
                    handleSave()
                    // Could add additional finish logic here if needed
                  }}
                  glow
                  className="flex items-center space-x-2"
                >
                  <CheckIcon className="w-4 h-4" />
                  <span>Finish & Save</span>
                </CyberButton>
              )}
            </div>
          </div>
        </CyberCard>
      </div>
    </div>
  )
} 