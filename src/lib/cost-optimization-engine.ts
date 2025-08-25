import { OrderRow } from '@/components/features/orders/CsvUploader'
import { PackageWeightCalculator, createPackageWeightCalculator } from './package-weight-calculator'
import { PackageConfigurationGenerator, PackageConfiguration } from './package-configuration-generator'
import { SpecialRulesEngine, ProcessedOrderData, defaultSpecialRulesEngine } from './special-rules-engine'
import { CombinatorialPackageConfiguration } from './combinatorial-package-generator'
import { CarrierAvailabilityEngine } from './carrier-availability-engine'
import { dynamicShippingEngine, ShippingResult, PackageShippingOptions } from './dynamic-shipping-engine'
import { ShipmentNumberGenerator } from './shipment-number-generator'

export interface OptimizationProgress {
  currentStep: string
  stepIndex: number
  totalSteps: number
  progress: number
  message: string
  details?: string
}

export type OptimizationProgressCallback = (progress: OptimizationProgress) => void

interface OptimizationOptions {
  packageSplitThreshold: number  // Default 20% from documentation
  enableRulesEngine: boolean
  enableMixedProducts: boolean
  maxPackagesPerOrder: number
  dhlSurchargePercentage: number
  prioritizeExpress: boolean
}

// Enhanced package with real shipping costs
export interface OptimizedPackage {
  id: string
  items: any[]
  weight: {
    totalWeight: number
    breakdown: any
  }
  shippingOptions: ShippingResult[]
  selectedShipping: ShippingResult | null
  canShip: boolean
  errors: string[]
}

// Enhanced configuration with real costs
export interface OptimizedConfiguration {
  id: string
  description: string
  packages: OptimizedPackage[]
  totalWeight: number
  totalItems: number
  isSinglePackage: boolean
  totalShippingCost: number
  individualPackageCosts: number[]
  carrierBreakdown: { carrier: string, method: string, cost: number, packageId: string }[]
}

export interface OptimizationResult {
  orderId: string
  originalOrders: OrderRow[]
  processedOrders: ProcessedOrderData[]
  configurations: OptimizedConfiguration[]
  optimalConfiguration: OptimizedConfiguration | null
  optimalShippingCost: number
  totalSavings: number
  savingsPercentage: number
  recommendedSplit: 'single' | 'multi'
  appliedRules: string[]
  warnings: string[]
  errors: string[]
  processingTime: number
}

export interface OptimizationSummary {
  totalOrders: number
  totalPackages: number
  totalShippingCost: number
  totalSavings: number
  averageSavingsPercentage: number
  optimalConfigurations: number
  failedOptimizations: number
  carrierDistribution: Record<string, number>
  processingTimeMs: number
}

export class CostOptimizationEngine {
  private weightCalculator: PackageWeightCalculator | null = null
  private configurationGenerator: PackageConfigurationGenerator | null = null
  private combinatorialGenerator: any | null = null
  private rulesEngine: SpecialRulesEngine
  private shipmentNumberGenerator: ShipmentNumberGenerator
  private options: OptimizationOptions

  constructor(options: Partial<OptimizationOptions> = {}) {
    this.options = {
      packageSplitThreshold: 0.2,
      enableRulesEngine: true,
      enableMixedProducts: true,
      maxPackagesPerOrder: 10,
      dhlSurchargePercentage: 0,
      prioritizeExpress: false,
      ...options
    }

    this.rulesEngine = defaultSpecialRulesEngine
    this.shipmentNumberGenerator = new ShipmentNumberGenerator()
  }

  /**
   * Initialize all components
   */
  async initialize(): Promise<void> {
    try {
      // Initialize weight calculator with force refresh to get latest product database
      console.log('🔄 [CostOptimizationEngine] Forcing refresh of PackageWeightCalculator...')
      this.weightCalculator = await createPackageWeightCalculator(true) // Force refresh
      
      // Initialize configuration generator (for fallback)
      this.configurationGenerator = new PackageConfigurationGenerator(this.weightCalculator, {
        maxPackages: this.options.maxPackagesPerOrder,
        allowMixedProducts: this.options.enableMixedProducts,
        generateAllCombinations: true // Enable all combinations
      })

      // Initialize combinatorial package generator for comprehensive analysis
      const { CombinatorialPackageGenerator } = await import('./combinatorial-package-generator')
      this.combinatorialGenerator = new CombinatorialPackageGenerator(this.weightCalculator)

      // Initialize dynamic shipping engine
      await dynamicShippingEngine.initialize()
      console.log('📊 Shipping engine stats:', dynamicShippingEngine.getStats())

    } catch (error) {
      throw new Error(`Failed to initialize cost optimization engine: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Optimize a single order group with state-aware shipping calculations
   */
  async optimizeOrder(
    orderId: string, 
    orders: OrderRow[], 
    shippingMethod: 'Standard' | 'Express' = 'Standard',
    progressCallback?: OptimizationProgressCallback
  ): Promise<OptimizationResult> {
    const startTime = Date.now()
    const totalSteps = 5
    
    if (!this.weightCalculator || !this.configurationGenerator) {
      throw new Error('Cost optimization engine not initialized')
    }

    // Extract state from first order (all orders in group should have same destination/state)
    const destination = orders[0]?.['Shipping Country'] || ''
    const state = orders[0]?.['Shipping State/Province'] || ''
    const shippingAddress = orders[0]?.['Shipping Address 1'] || ''

    // Step 1: Order Validation and Rules Processing
    progressCallback?.({
      currentStep: 'validation',
      stepIndex: 1,
      totalSteps,
      progress: 0,
      message: 'Validating order data and applying business rules',
      details: `Processing ${orders.length} orders`
    })

    const processedOrders: ProcessedOrderData[] = []
    const allAppliedRules: string[] = []
    const allWarnings: string[] = []
    const allErrors: string[] = []

    if (this.options.enableRulesEngine) {
      orders.forEach((order, index) => {
        const processed = this.rulesEngine.processOrder(order)
        processedOrders.push(processed)
        
        // Progress update during validation
        const progress = Math.round((index + 1) / orders.length * 100)
        progressCallback?.({
          currentStep: 'validation',
          stepIndex: 1,
          totalSteps,
          progress,
          message: 'Validating order data and applying business rules',
          details: `Processed ${index + 1} of ${orders.length} orders`
        })
        allAppliedRules.push(...processed.appliedRules)
        allWarnings.push(...processed.warnings)
        allErrors.push(...processed.errors)
      })
    } else {
      // If rules engine disabled, use original orders
      orders.forEach(order => {
        processedOrders.push({
          originalOrder: order,
          processedOrder: order,
          appliedRules: [],
          warnings: [],
          errors: [],
          transformations: {}
        })
      })
    }

    // Use processed orders for optimization
    const finalOrders = processedOrders.map(p => p.processedOrder)
    const seller = finalOrders[0]?.Seller || ''

    // Step 2: Generate package configurations using combinatorial generator
    progressCallback?.({
      currentStep: 'configs',
      stepIndex: 2,
      totalSteps,
      progress: 0,
      message: 'Generating package configurations',
      details: `Analyzing ${finalOrders.length} orders for optimal packaging`
    })
    
    // Use combinatorial generator to create ALL possible package combinations
    let configurations: CombinatorialPackageConfiguration[] = []
    console.log('🔧 [ENGINE DEBUG] Combinatorial generator available:', !!this.combinatorialGenerator)
    console.log('🔧 [ENGINE DEBUG] Processing orders for combinatorial analysis:', finalOrders.length)
    
    if (this.combinatorialGenerator) {
      console.log('🔧 [ENGINE DEBUG] ✅ Calling combinatorial generator...')
      configurations = await this.combinatorialGenerator.generateAllCombinations(finalOrders)
      console.log('🔧 [ENGINE DEBUG] Combinatorial generator returned:', configurations.length, 'configurations')
    } else {
      console.log('🔧 [ENGINE DEBUG] ❌ Combinatorial generator is null/undefined!')
    }
    
    // Fallback to basic generator if combinatorial fails
    if (configurations.length === 0 && this.configurationGenerator) {
      console.log('🔧 [ENGINE DEBUG] 🔄 Falling back to basic generator...')
      const fallbackConfigs = this.configurationGenerator.generateConfigurations(finalOrders, seller)
      // Convert to combinatorial format for consistency
      configurations = fallbackConfigs.map(config => ({
        id: config.id,
        description: config.isSinglePackage ? `All ${config.totalItems} items together` : `Split into ${config.packages.length} packages`,
        packages: config.packages,
        totalWeight: config.totalWeight,
        totalItems: config.totalItems,
        isSinglePackage: config.isSinglePackage,
        estimatedCost: config.estimatedCost
      }))
    }
    
    progressCallback?.({
      currentStep: 'configs',
      stepIndex: 2,
      totalSteps,
      progress: 100,
      message: 'Package configurations generated',
      details: `Generated ${configurations.length} possible combinations`
    })

    if (configurations.length === 0) {
      return {
        orderId,
        originalOrders: orders,
        processedOrders,
        configurations: [],
        optimalConfiguration: null,
        optimalShippingCost: 0,
        totalSavings: 0,
        savingsPercentage: 0,
        recommendedSplit: 'single',
        appliedRules: Array.from(new Set(allAppliedRules)),
        warnings: allWarnings,
        errors: [...allErrors, 'No valid package configurations found'],
        processingTime: Date.now() - startTime
      }
    }

    // Step 3: Calculate shipping costs using state-aware dynamic engine
    progressCallback?.({
      currentStep: 'shipping',
      stepIndex: 3,
      totalSteps,
      progress: 0,
      message: 'Calculating shipping costs',
      details: `Analyzing ${configurations.length} configurations for best shipping rates (${state ? `state: ${state}` : 'general pricing'})`
    })
    
    // Convert combinatorial configurations to optimized configurations with real costs
    const optimizedConfigurations = await this.calculateRealShippingCosts(
      configurations,
      destination,
      state,
      shippingMethod,
      shippingAddress,
      progressCallback
    )

    // Note: We'll collect errors from the optimal configuration later, 
    // not from all configurations to avoid false error reporting

    // Step 4: Find optimal configuration
    progressCallback?.({
      currentStep: 'selection',
      stepIndex: 4,
      totalSteps,
      progress: 50,
      message: 'Selecting optimal configuration',
      details: 'Comparing costs and applying savings threshold'
    })
    
    const optimalConfig = this.findOptimalConfiguration(optimizedConfigurations)
    
    // Collect errors only from the optimal configuration (if it exists)
    if (optimalConfig) {
      optimalConfig.packages.forEach(pkg => {
        if (pkg.errors && pkg.errors.length > 0) {
          allErrors.push(...pkg.errors)
        }
      })
    } else {
      // If no optimal configuration found, collect errors from all configurations
      optimizedConfigurations.forEach(config => {
        config.packages.forEach(pkg => {
          if (pkg.errors && pkg.errors.length > 0) {
            allErrors.push(...pkg.errors)
          }
        })
      })
    }
    
    progressCallback?.({
      currentStep: 'selection',
      stepIndex: 4,
      totalSteps,
      progress: 100,
      message: 'Optimal configuration selected',
      details: optimalConfig ? `Selected ${optimalConfig.isSinglePackage ? 'single' : 'multi'}-package configuration` : 'No valid configuration found'
    })
    
    const optimalShippingCost = optimalConfig?.totalShippingCost || 0
    const singlePackageConfig = optimizedConfigurations.find(c => c.isSinglePackage)
    const singlePackageCost = singlePackageConfig?.totalShippingCost || 0
    
    // Step 5: Calculate savings
    progressCallback?.({
      currentStep: 'finalization',
      stepIndex: 5,
      totalSteps,
      progress: 0,
      message: 'Calculating savings and finalizing results',
      details: 'Applying package split threshold and generating final recommendations'
    })
    
    let totalSavings = 0
    let savingsPercentage = 0
    let recommendedSplit: 'single' | 'multi' = 'single'
    
    if (optimalConfig && singlePackageConfig && !optimalConfig.isSinglePackage) {
      totalSavings = singlePackageCost - optimalShippingCost
      savingsPercentage = (totalSavings / singlePackageCost) * 100
      
      if (savingsPercentage >= this.options.packageSplitThreshold * 100) {
        recommendedSplit = 'multi'
      }
    }

    progressCallback?.({
      currentStep: 'finalization',
      stepIndex: 5,
      totalSteps,
      progress: 100,
      message: 'Optimization complete',
      details: `Total savings: $${totalSavings.toFixed(2)} (${savingsPercentage.toFixed(1)}%)`
    })

    // Generate shipment numbers for the optimal configuration if it has multiple packages
    if (optimalConfig && !optimalConfig.isSinglePackage && optimalConfig.packages.length > 1) {
      console.log(`🔢 Generating shipment numbers for order ${orderId} with ${optimalConfig.packages.length} packages`)
      
      // Prepare package groups using the orderId (which contains the original order number like "173-89456")
      const packageGroups = optimalConfig.packages
        .filter(pkg => pkg.selectedShipping)
        .map((pkg, index) => {
          console.log(`🔍 DEBUG Package ${index + 1} for order ${orderId}:`, {
            packageId: pkg.id,
            carrier: pkg.selectedShipping?.carrier,
            weight: pkg.weight.totalWeight
          })
          
          return {
            originalOrder: orderId, // Use the orderId directly (e.g., "173-89456")
            items: pkg.items,
            weight: pkg.weight.totalWeight,
            shippingMethod: pkg.selectedShipping!.carrier
          }
        })
      
      if (packageGroups.length > 0) {
        try {
          const shipmentResults = this.shipmentNumberGenerator.generateShipmentNumbers(packageGroups)
          console.log(`🔢 Generated ${shipmentResults.length} shipment numbers for order ${orderId}:`)
          shipmentResults.forEach(result => {
            console.log(`  ${result.shipmentNumber}`)
          })
          
          // Apply the shipment numbers to the packages
          shipmentResults.forEach((result, index) => {
            if (index < optimalConfig.packages.length && optimalConfig.packages[index].selectedShipping) {
              optimalConfig.packages[index].selectedShipping!.shipmentNumber = result.shipmentNumber
              console.log(`✅ Assigned ${result.shipmentNumber} to package ${index + 1}`)
            }
          })
          
        } catch (error) {
          console.error(`❌ Failed to generate shipment numbers for order ${orderId}:`, error)
        }
      }
    } else if (optimalConfig && optimalConfig.isSinglePackage && optimalConfig.packages.length === 1) {
      // Generate simple shipment number for single package
      const pkg = optimalConfig.packages[0]
      if (pkg.selectedShipping) {
        const processedOrderNumber = this.shipmentNumberGenerator.processOrderNumber(orderId)
        const carrierCode = this.getCarrierCodeForShipment(pkg.selectedShipping.carrier)
        const shipmentNumber = `${processedOrderNumber}-${carrierCode}1`
        pkg.selectedShipping.shipmentNumber = shipmentNumber
        console.log(`✅ Assigned single-package shipment number ${shipmentNumber} to order ${orderId}`)
      }
    }

    return {
      orderId,
      originalOrders: orders,
      processedOrders,
      configurations: optimizedConfigurations,
      optimalConfiguration: optimalConfig,
      optimalShippingCost,
      totalSavings,
      savingsPercentage,
      recommendedSplit,
      appliedRules: Array.from(new Set(allAppliedRules)),
      warnings: allWarnings,
      errors: allErrors,
      processingTime: Date.now() - startTime
    }
  }

  /**
   * Optimize multiple order groups (main method called by UI)
   */
  async optimizeOrders(
    orderGroups: Map<string, OrderRow[]>,
    shippingMethod: 'Standard' | 'Express' = 'Standard',
    progressCallback?: OptimizationProgressCallback
  ): Promise<OptimizationResult[]> {
    const results: OptimizationResult[] = []
    const groupArray = Array.from(orderGroups.entries())
    const totalGroups = groupArray.length

    // Process each order group
    for (let i = 0; i < groupArray.length; i++) {
      const [orderId, orders] = groupArray[i]
      
      // Update progress for the current group
      if (progressCallback) {
        progressCallback({
          currentStep: 'validation',
          stepIndex: i + 1,
          totalSteps: totalGroups,
          progress: Math.round((i / totalGroups) * 25), // 25% of total progress for validation
          message: `Processing order group ${i + 1} of ${totalGroups}`,
          details: `Optimizing order ${orderId} with ${orders.length} items`
        })
      }

      try {
        // Optimize this individual order group
        const result = await this.optimizeOrder(orderId, orders, shippingMethod, progressCallback)
        results.push(result)
      } catch (error) {
        // Create error result for failed optimization
        results.push({
          orderId,
          originalOrders: orders,
          processedOrders: [],
          configurations: [],
          optimalConfiguration: null,
          optimalShippingCost: 0,
          totalSavings: 0,
          savingsPercentage: 0,
          recommendedSplit: 'single',
          appliedRules: [],
          warnings: [],
          errors: [error instanceof Error ? error.message : 'Unknown optimization error'],
          processingTime: 0
        })
      }
    }

    return results
  }

  /**
   * Convert combinatorial configurations to optimized configurations with real shipping costs (state-aware)
   */
  private async calculateRealShippingCosts(
    configurations: CombinatorialPackageConfiguration[],
    destination: string,
    state: string,
    shippingMethod: 'Standard' | 'Express' = 'Standard',
    shippingAddress?: string,
    progressCallback?: OptimizationProgressCallback
  ): Promise<OptimizedConfiguration[]> {
    const optimizedConfigs: OptimizedConfiguration[] = []
    
    for (let i = 0; i < configurations.length; i++) {
      const config = configurations[i]
      
      // Prepare packages for state-aware shipping calculation
      const packagesForShipping = config.packages.map(pkg => {
        // Extract product type from the first item in the package (most packages contain items of the same type)
        const primaryProductType = pkg.items.length > 0 
          ? pkg.items[0].product?.product_type 
          : undefined
        
        console.log(`[DEBUG] Package ${pkg.id}: Found ${pkg.items.length} items, Primary product type: ${primaryProductType}`)
        
        return {
          id: pkg.id,
          weight: pkg.weight.totalWeight,
          country: destination,
          state: state || undefined, // Only pass state if it exists
          shippingMethod,
          shippingAddress: shippingAddress || undefined, // Pass shipping address for PO Box checking
          productType: primaryProductType
        }
      })
      
      try {
        // Calculate state-aware shipping options for all packages in this configuration
        const shippingResults = await dynamicShippingEngine.batchCalculateShipping(packagesForShipping)
        
        // Build optimized packages with shipping data
        const optimizedPackages: OptimizedPackage[] = config.packages.map((pkg, pkgIndex) => {
          const shippingData = shippingResults.find((r: PackageShippingOptions) => r.packageId === pkg.id)
          
          // Enhanced debugging for shipping data
          console.log(`📦 [PACKAGE DEBUG] Config ${config.id}, Package ${pkg.id}:`)
          console.log(`   Weight: ${pkg.weight.totalWeight}kg`)
          console.log(`   Shipping data found: ${!!shippingData}`)
          if (shippingData) {
            console.log(`   All options: ${shippingData.allOptions.length}`)
            console.log(`   Cheapest option: ${shippingData.cheapestOption ? `${shippingData.cheapestOption.carrier} $${shippingData.cheapestOption.totalCost}` : 'None'}`)
            if (shippingData.allOptions.length > 0) {
              console.log(`   Available carriers: ${shippingData.allOptions.map(opt => `${opt.carrier}($${opt.totalCost})`).join(', ')}`)
            }
          }
          
          // More lenient shipping option selection - use any available option if cheapest fails
          let selectedShipping = shippingData?.cheapestOption
          let canShip = !!selectedShipping
          
          // If no cheapest option but we have shipping options, use the first eligible one
          if (!selectedShipping && shippingData?.allOptions && shippingData.allOptions.length > 0) {
            const eligibleOptions = shippingData.allOptions.filter(opt => opt.isEligible)
            if (eligibleOptions.length > 0) {
              selectedShipping = eligibleOptions[0]
              canShip = true
              console.log(`🔄 [PACKAGE DEBUG] Using first eligible option: ${selectedShipping.carrier} $${selectedShipping.totalCost}`)
            } else {
              // No eligible options, but try first available option anyway
              selectedShipping = shippingData.allOptions[0]
              canShip = true
              console.log(`⚠️ [PACKAGE DEBUG] Using first available option (may not be eligible): ${selectedShipping.carrier} $${selectedShipping.totalCost}`)
            }
          }
          
          return {
            id: pkg.id,
            items: pkg.items,
            weight: pkg.weight,
            shippingOptions: shippingData?.allOptions || [],
            selectedShipping,
            canShip,
            errors: (() => {
              if (selectedShipping) return []
              
              // Check if there are any shipping options at all (even if expensive)
              const hasAnyOptions = shippingData?.allOptions && shippingData.allOptions.length > 0
              if (hasAnyOptions) {
                return [`Package has ${shippingData.allOptions.length} shipping options but none selected`]
              }
              
              // Generate specific error message based on package weight
              const packageWeight = pkg.weight.totalWeight
              if (packageWeight > 25) {
                return [`Weight ${packageWeight}kg exceeds carrier limits for ${destination}`]
              } else {
                return [`No shipping options available for ${destination}${state ? ` (${state})` : ''} - check carrier data`]
              }
            })()
          }
        })
        
        // Calculate total costs and build carrier breakdown
        let totalShippingCost = 0
        const individualPackageCosts: number[] = []
        const carrierBreakdown: { carrier: string, method: string, cost: number, packageId: string }[] = []
        
        optimizedPackages.forEach(pkg => {
          const cost = pkg.selectedShipping?.totalCost || 0
          totalShippingCost += cost
          individualPackageCosts.push(cost)
          
          if (pkg.selectedShipping) {
            carrierBreakdown.push({
              carrier: pkg.selectedShipping.carrier,
              method: pkg.selectedShipping.method,
              cost: pkg.selectedShipping.totalCost,
              packageId: pkg.id
            })
          }
        })
        
        optimizedConfigs.push({
          id: config.id,
          description: config.description,
          packages: optimizedPackages,
          totalWeight: config.totalWeight,
          totalItems: config.totalItems,
          isSinglePackage: config.isSinglePackage,
          totalShippingCost,
          individualPackageCosts,
          carrierBreakdown
        })
        
        // Progress update with state information
        if (progressCallback) {
          const progress = Math.round((i + 1) / configurations.length * 100)
          progressCallback({
            currentStep: 'shipping',
            stepIndex: 3,
            totalSteps: 7,
            progress,
            message: 'Calculating state-aware shipping costs',
            details: `Analyzed ${i + 1} of ${configurations.length} configurations${state ? ` (${state} pricing)` : ' (general pricing)'}`
          })
        }
        
      } catch (error) {
        console.error(`Failed to calculate state-aware shipping for configuration ${config.id}:`, error)
        // Add configuration with error state
        optimizedConfigs.push({
          id: config.id,
          description: config.description,
          packages: config.packages.map(pkg => ({
            id: pkg.id,
            items: pkg.items,
            weight: pkg.weight,
            shippingOptions: [],
            selectedShipping: null,
            canShip: false,
            errors: [`Shipping calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
          })),
          totalWeight: config.totalWeight,
          totalItems: config.totalItems,
          isSinglePackage: config.isSinglePackage,
          totalShippingCost: 0,
          individualPackageCosts: [],
          carrierBreakdown: []
        })
      }
    }
    
    // Note: Shipment numbers are now generated individually in optimizeOrder method
    
    return optimizedConfigs
  }

  // Note: Old generateShipmentNumbers method removed - shipment numbers now generated in optimizeOrder

  /**
   * Map carrier names to shipment codes (matches ShipmentNumberGenerator logic)
   */
  private getCarrierCodeForShipment(carrierName: string): string {
    // This must exactly match CARRIER_CODES from shipment-number-generator.ts
    const carrierMapping: {[key: string]: string} = {
      'China Post': 'e',       // Maps to 'CP e-packet' -> 'e'
      'SF Express': 'sd',      // Maps to 'SF EXDCD' -> 'sd'
      'YUN': 'y',             // Maps to 'Yun' -> 'y'
      'DHL': 'd',             // Maps to 'DHL' -> 'd'
      '4PX': 'px'             // Maps to '4PX' -> 'px'
    }
    
    // Try exact match first
    const exactCode = carrierMapping[carrierName]
    if (exactCode) {
      return exactCode
    }
    
    // Try partial match
    for (const [key, code] of Object.entries(carrierMapping)) {
      if (carrierName.includes(key) || key.includes(carrierName)) {
        return code
      }
    }
    
    // Default fallback
    return 'e'
  }

  /**
   * Find optimal configuration based on cost and threshold  
   */
  private findOptimalConfiguration(configurations: OptimizedConfiguration[]): OptimizedConfiguration | null {
    if (configurations.length === 0) {
      return null
    }

    // Filter out configurations that can't ship
    const validConfigs = configurations.filter(config => 
      config.packages.every(pkg => pkg.canShip)
    )
    
    // If no configurations can ship, log the issue and try fallback approach
    if (validConfigs.length === 0) {
      console.warn('🚨 [SHIPPING DEBUG] No configurations can ship! Checking for partial shipping options...')
      
      // Log detailed shipping failures for debugging
      configurations.forEach((config, index) => {
        console.log(`🚨 [SHIPPING DEBUG] Config ${index + 1} (${config.description}):`)
        config.packages.forEach((pkg, pkgIndex) => {
          console.log(`  📦 Package ${pkgIndex + 1}: canShip=${pkg.canShip}, errors=[${pkg.errors.join(', ')}]`)
          console.log(`    Weight: ${pkg.weight.totalWeight}kg, Shipping options: ${pkg.shippingOptions.length}`)
          if (pkg.shippingOptions.length > 0) {
            console.log(`    Available carriers: ${pkg.shippingOptions.map(opt => `${opt.carrier}($${opt.totalCost})`).join(', ')}`)
          }
        })
      })
      
      // Try fallback: find configuration with least shipping errors
      const configsWithPartialShipping = configurations.filter(config => 
        config.packages.some(pkg => pkg.shippingOptions.length > 0)
      )
      
      if (configsWithPartialShipping.length > 0) {
        console.log(`🔄 [SHIPPING DEBUG] Found ${configsWithPartialShipping.length} configs with partial shipping. Using best available.`)
        return configsWithPartialShipping.sort((a, b) => {
          // Prioritize configurations with fewer shipping errors
          const aShippablePackages = a.packages.filter(pkg => pkg.canShip).length
          const bShippablePackages = b.packages.filter(pkg => pkg.canShip).length
          return bShippablePackages - aShippablePackages
        })[0]
      }
      
      // Last resort: return first configuration with error details
      console.error('❌ [SHIPPING DEBUG] No shipping options found for any configuration!')
      return configurations.length > 0 ? configurations[0] : null
    }

    // Sort by total shipping cost (cheapest first)
    const sortedConfigs = validConfigs.sort((a, b) => a.totalShippingCost - b.totalShippingCost)

    const cheapest = sortedConfigs[0]
    const singlePackage = validConfigs.find(c => c.isSinglePackage)

    // If no single package option, return cheapest
    if (!singlePackage) {
      return cheapest
    }

    // If cheapest is single package, return it
    if (cheapest.isSinglePackage) {
      return cheapest
    }

    // Apply package split threshold logic
    // We prefer single package for simplicity, only split if significant cost savings
    const savings = singlePackage.totalShippingCost - cheapest.totalShippingCost
    const savingsPercentage = (savings / singlePackage.totalShippingCost)
    
    // Only use multi-package (cheapest) if savings percentage exceeds threshold
    // E.g., if threshold is 20%, we need >20% cost savings to justify complexity of multiple packages
    if (savingsPercentage >= this.options.packageSplitThreshold) {
      return cheapest // Multi-package configuration with significant savings
    }

    return singlePackage // Default: use single package for simplicity
  }

  /**
   * Generate optimization summary
   */
  generateSummary(results: OptimizationResult[]): OptimizationSummary {
    const summary: OptimizationSummary = {
      totalOrders: results.length,
      totalPackages: 0,
      totalShippingCost: 0,
      totalSavings: 0,
      averageSavingsPercentage: 0,
      optimalConfigurations: 0,
      failedOptimizations: 0,
      carrierDistribution: {},
      processingTimeMs: 0
    }

    results.forEach(result => {
      summary.totalPackages += result.optimalConfiguration?.packages.length || 0
      summary.totalShippingCost += result.optimalShippingCost
      summary.totalSavings += result.totalSavings
      summary.processingTimeMs += result.processingTime

      if (result.optimalConfiguration) {
        summary.optimalConfigurations++
      }

      if (result.errors.length > 0) {
        summary.failedOptimizations++
      }

      // Count carrier distribution
      result.configurations.forEach(config => {
        config.carrierBreakdown.forEach(shipping => {
          const carrier = shipping.carrier
          summary.carrierDistribution[carrier] = (summary.carrierDistribution[carrier] || 0) + 1
        })
      })
    })

    // Calculate averages
    if (results.length > 0) {
      summary.averageSavingsPercentage = results.reduce((sum, r) => sum + r.savingsPercentage, 0) / results.length
    }

    return summary
  }

  /**
   * Get optimization recommendations
   */
  getRecommendations(results: OptimizationResult[]): string[] {
    const recommendations: string[] = []
    
    const summary = this.generateSummary(results)
    
    // Analyze results and provide recommendations
    if (summary.averageSavingsPercentage > 15) {
      recommendations.push(`Great optimization! Average savings of ${summary.averageSavingsPercentage.toFixed(1)}%`)
    }
    
    if (summary.failedOptimizations > 0) {
      recommendations.push(`${summary.failedOptimizations} orders failed optimization - check errors`)
    }
    
    if (summary.totalSavings > 100) {
      recommendations.push(`Total savings: $${summary.totalSavings.toFixed(2)} - consider multi-package splitting`)
    }
    
    // Carrier recommendations
    const topCarrier = Object.entries(summary.carrierDistribution)
      .sort(([,a], [,b]) => b - a)[0]
    
    if (topCarrier) {
      recommendations.push(`${topCarrier[0]} is the most cost-effective carrier (${topCarrier[1]} packages)`)
    }
    
    return recommendations
  }

  /**
   * Update optimization options
   */
  updateOptions(newOptions: Partial<OptimizationOptions>): void {
    this.options = { ...this.options, ...newOptions }
    
    // Update DHL surcharge in shipping calculator
    // This part is no longer needed as dynamicShippingEngine handles surcharges
    // if (newOptions.dhlSurchargePercentage !== undefined && this.shippingCalculator) {
    //   this.shippingCalculator.updateDHLSurcharge(newOptions.dhlSurchargePercentage)
    // }
  }

  /**
   * Get current options
   */
  getOptions(): OptimizationOptions {
    return { ...this.options }
  }

  /**
   * Validate order for optimization
   */
  validateOrder(orders: OrderRow[]): { valid: boolean; errors: string[] } {
    const errors: string[] = []
    
    if (orders.length === 0) {
      errors.push('No orders provided')
    }
    
    // Check required fields
    orders.forEach((order, index) => {
      if (!order['Product Type']) {
        errors.push(`Order ${index + 1}: Missing Product Type`)
      }
      
      if (!order['Eu SIZE']) {
        errors.push(`Order ${index + 1}: Missing EU SIZE`)
      }
      
      if (!order.Seller) {
        errors.push(`Order ${index + 1}: Missing Seller`)
      }
      
      if (!order['Shipping Country']) {
        errors.push(`Order ${index + 1}: Missing Shipping Country`)
      }
      
      if (!order['shipping method']) {
        errors.push(`Order ${index + 1}: Missing shipping method`)
      }
    })
    
    return {
      valid: errors.length === 0,
      errors
    }
  }
}

