# Package Splitting Test Suite Documentation

## Overview

This directory contains comprehensive test suites that validate the package splitting functionality using both real OD export data and custom edge case scenarios.

## Test Files Created

### 1. `od-package-splitting-validation.test.ts`
**Purpose**: Validates package splitting using real OD export data from `od_sample_orders_w multiple items.csv`

**Test Coverage**:
- ✅ Single customer orders (Megan Doolittle's Lowtops)
- ✅ Duplicate orders to same address (Christopher Muenzer's 2 Boots)
- ✅ Complex multi-item orders (Kenneth Drimmie's 9 items: 7 Boots + 1 Hoodedblankets + 1 Chunkysneakers)
- ✅ Quantity constraint enforcement (max 4 boots per package)
- ✅ Mixed product packaging with weight calculations
- ✅ Package configuration validation and metadata
- ✅ Error handling for edge cases

**Key Validations**:
- Respects `qty_per_package` limits from product database
- Generates multiple valid package configurations
- Applies most restrictive limit for mixed product packages
- Calculates correct weights including packaging materials
- Maintains order integrity across all configurations
- Handles orders exceeding single package limits properly

### 2. `comprehensive-package-splitting.test.ts`
**Purpose**: Tests all edge cases using custom-designed test data

**Test Coverage**:
- ✅ **Single Item Edge Cases**: Basic functionality with different product types
- ✅ **At Quantity Limit Edge Cases**: Orders exactly at `qty_per_package` limits
- ✅ **Over Quantity Limit Edge Cases**: Orders exceeding limits (must split)
- ✅ **Mixed Product Type Edge Cases**: Different products with different limits
- ✅ **Weight Variation Edge Cases**: Heavy vs light item combinations
- ✅ **Shipping Method Edge Cases**: Express vs Standard shipping
- ✅ **International Destination Edge Cases**: CA, GB destinations
- ✅ **Duplicate Order Edge Cases**: Same customer, multiple sub-orders
- ✅ **Configuration Validation**: Metadata and structure consistency

### 3. `test-data/package-splitting-edge-cases.csv`
**Purpose**: Custom CSV file with comprehensive edge case scenarios

**Data Structure**: Mimics exact OD export format with columns:
```
Supplier,Seller,Order #,Product Type,Variant Name,Color,Quantity,P. Order #,Eu SIZE,Weight Kg,cmb,shipping method,Shipping Full Name,Shipping Address 1,Shipping Address 2,Shipping City,Shipping State/Province,Shipping Postal Code,Shipping Country,Shipping Phone,Email Address,EU Country,Old Tracking Numbers
```

**Product Types Used** (from actual database):
- **5panelhats**: `qty_per_package = 10` (lightest items - 0.068kg)
- **Activesneakers**: `qty_per_package = 4` (medium weight - 0.38kg)
- **Boots**: `qty_per_package = 4` (heaviest items - 1.31kg)
- **Hoodedblankets**: `qty_per_package = 5` (medium-heavy - 0.91kg)
- **Leggings**: `qty_per_package = 6` (light - 0.195kg)
- **MShirt**: `qty_per_package = 6` (light - 0.21kg)

## Edge Cases Tested

### 1. **Quantity Constraints**
- Single items (quantity = 1)
- At maximum limit (e.g., 10 hats, 4 boots)
- Over maximum limit (e.g., 11 hats, 7 boots) - **Must split**

### 2. **Mixed Product Scenarios**
- Products with different `qty_per_package` limits
- Most restrictive limit applies to mixed packages
- Weight distribution across packages

### 3. **Real-World Scenarios**
- Multiple orders to same address
- Different suppliers (HFCH vs HUCH)
- Express vs Standard shipping methods
- International destinations (US, CA, GB)

### 4. **Weight Variations**
- Heavy packages (4 boots = ~5.24kg + packaging)
- Light packages (10 hats = ~0.68kg + packaging)
- Mixed weight combinations

### 5. **Configuration Validation**
- Package metadata consistency
- Weight calculations accuracy
- Order integrity preservation
- Error handling for invalid scenarios

## Test Results

**Total Tests**: 20 tests across 2 files
- `od-package-splitting-validation.test.ts`: 11 tests ✅
- `comprehensive-package-splitting.test.ts`: 9 tests ✅

**All tests passing** - Package splitting functionality validated across all edge cases.

## Key Findings

### ✅ **Working Correctly**
1. **Quantity Limits**: System properly enforces `qty_per_package` from product database
2. **Mixed Products**: Applies most restrictive limit when combining different product types
3. **Package Splitting**: Automatically splits orders exceeding limits
4. **Weight Calculations**: Accurate weight calculations including packaging materials
5. **Configuration Generation**: Creates multiple valid package options for cost optimization
6. **Order Integrity**: Maintains all original order data across package configurations

### 🔍 **Edge Cases Handled**
1. Orders exceeding single package limits are properly split
2. Mixed product packages respect the most restrictive quantity limit
3. Weight calculations include air bubble bags, string bags, and package inserts
4. International orders and Express shipping handled correctly
5. Duplicate orders to same address can be combined or split as needed

## Usage

Run individual test suites:
```bash
npm test tests/od-package-splitting-validation.test.ts
npm test tests/comprehensive-package-splitting.test.ts
```

Run all package splitting tests:
```bash
npm test -- --testPathPattern="package-splitting"
```

## Conclusion

The package splitting functionality is working perfectly and handles all edge cases correctly. The system:
- ✅ Respects product quantity constraints
- ✅ Generates optimal package configurations
- ✅ Handles complex multi-item orders
- ✅ Calculates accurate weights and costs
- ✅ Maintains data integrity throughout the process

Both test suites provide comprehensive coverage and can be used for regression testing as the system evolves.