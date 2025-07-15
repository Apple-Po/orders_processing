# **Package Construction & Shipping Optimization Documentation**

## **Overview**

This document defines the complete logic for constructing packages and selecting the most cost-effective shipping methods for Yes We Fulfill orders. The system processes OrderDesk (OD) exports, optimizes package configurations, and generates Dianxiaomi import files.

## **1\. Data Validation & Prerequisites**

### **Initial Validation**

Before processing, validate that all required data points are available:

**Required Fields from OD Export:**

* Supplier (to filter HFCH/PECH orders)  
* Seller (for alias mapping)  
* Order \# (for P.Order\# generation)  
* Product Type (for database lookups)  
* EU SIZE (for database lookups)  
* Color (for P.Order\# generation)  
* Quantity  
* Shipping method (Standard/Express)  
* Shipping Address 1 (required)  
* Shipping Address 2 (optional)  
* Shipping City  
* Shipping State/Province  
* Shipping Postal Code  
* Shipping Country  
* Shipping Phone (optional \- replaced with Derrick's if missing)  
* Email Address

**Required Database Lookups:**

* Product exists in Product Database  
* Size exists for that product type  
* Seller alias exists in mapping table  
* Country exists in at least one carrier price table

**Validation Errors:**

* Missing product type/size → "Product \[type\] size \[size\] not found in database"  
* Missing seller alias → "Seller \[name\] not found in alias mapping"  
* Unsupported country → "No carrier supports shipping to \[country\]"

---

## **2\. Package Weight Calculation**

### **Weight Components**

For each package, calculate total weight by summing:

1. **Product Weights**

   * Look up in Product Database using Product Type \+ EU Size  
   * Multiply by quantity  
2. **String Bag Weights** (one per pair of shoes, footwear only)

   * Size determined by Product Database `string_bag_size` field  
   * Weights: small \= 0.02kg, medium \= 0.027kg  
3. **Air Bubble Bag Weights** (one per pair of shoes)

   * Size determined by Product Database `air_bubble_bag_size` field  
   * Weights: small \= 0.033kg, medium \= 0.04kg, large \= 0.052kg  
4. **Package Insert Weight**

   * Check seller's `has_package_insert` flag in Seller Alias Database  
   * If true: add 0.05kg once per package (not per item)

### **Formula**

```
Total Package Weight = 
  Sum(product_weight × quantity) +
  Sum(string_bag_weight × quantity) +
  Sum(air_bubble_bag_weight × quantity) +
  (package_insert_weight if applicable)
```

---

## **3\. Package Configuration Logic**

### **Configuration Strategy**

The system evaluates all possible package configurations to find the most cost-effective option.

### **Configuration Rules**

1. **Maximum Items per Package**

   * Retrieved from Product Database `qty_per_package` field  
   * Cannot exceed this limit for any product type  
2. **Configuration Generation**

   * Generate all valid ways to split items across packages  
   * Each configuration must respect qty\_per\_package limits  
3. **Cost Optimization**

   * Calculate shipping cost for each configuration  
   * Compare single package vs multiple package options  
   * Apply splitting threshold (default 20%, configurable)

### **Splitting Decision Logic**

```
1. Calculate cost for single package (if within limits)
2. Calculate cost for all valid multi-package configurations
3. Find cheapest multi-package option
4. If multi-package saves > threshold%:
   → Use multi-package configuration
5. Else:
   → Use single package
```

---

## **4\. Shipping Method Selection**

### **Express Orders (Shipping Method \= "Express")**

* **Use DHL exclusively** (no cost comparison needed)  
* If DHL doesn't service the country:  
  * Generate error: "Cannot ship to \[country\] using express shipping"  
  * Check if standard shipping is available

### **Standard Orders (Shipping Method \= "Standard")**

**Carrier-Agnostic Processing:**

* The system processes based on the standardized CSV format, not specific carriers  
* Any carrier using the standard price table format can be added without code changes  
* Special rules handle carrier-specific requirements

**Selection Process:**

1. For each package configuration:  
   * Check each carrier's availability for destination country  
   * Verify weight is within carrier's min/max limits  
   * Check PO Box compatibility if applicable  
   * Calculate total cost (base rate \+ dealing fee \+ extra fees)  
2. Apply any special rules that affect cost or eligibility  
3. Select the cheapest eligible option

### **Carrier Eligibility Checks**

**Country Support:**

* Carrier must have the destination country in their price table

**Weight Limits:**

* Package weight must be: min\_weight ≤ weight \< max\_weight

**PO Box Handling:**

* Check carrier's `po_box` field in price table  
* Apply special rules if defined

---

## **5\. Special Rules & Hardcoded Logic**

### **Address Formatting Rules**

1. **30 character limit** for each address line  
2. **Street address** cannot be pure numbers  
3. **Recipient address** must be at least 5 characters  
4. **English alphabet only** for shipping addresses  
5. **Remove \+ sign** from contact numbers

### **Contact Number Rules**

* All orders must have contact number  
* If missing: use Derrick's number (18305944019)  
* Log when substitution occurs

### **Carrier-Specific Rules**

**DHL Surcharge:**

* Apply surcharge percentage from dashboard settings  
* Formula: `final_cost = base_cost × (1 + surcharge_percentage/100)`

**China Post:**

* Special handling for PO Box addresses (defined in special rules)

### **Package Value Rules**

**Standard Value Calculation:**

```
package_value = sum(item_value × quantity)
```

**Override for Specific Countries:**

* If country has `shipment_required_value > 0` in Product Values Database:  
  * Use `shipment_required_value` for entire package  
  * Ignore actual item count/values

**Country-Specific Values (USD):**

* EU countries: Max $58 USD  
* Australia: Max $48 USD   
* Canada: Max $12 USD

---

## **6\. Output Generation**

### **Dianxiaomi Export Format**

**Required Fields:**

* 订单号 (Order Number): Original order number  
* 店铺账号 (Store Account): Leave empty  
* sku: P.Order\#   
* 属性: Leave empty  
* 数量: Always 1 (orders are pre-split)  
* 单价: Item value based on rules  
* 总运费: Leave empty  
* 币种: "USD"  
* 买家指定物流: Carrier code (YUN, SF, CP, DHL)  
* 发货仓库: "默认仓库"  
* \[Shipping address fields\]  
* 中文报关名: From Product Database  
* 英文报关名: Product description  
* 申报金额: Package value  
* 申报重量: Package weight in grams  
* 海关编码: HS code from Product Database  
* 卖家税号: IOSS number for EU shipments

### **Carrier Code Mapping**

* YUN Express → "YUN"  
* SF Express → "SF" (regardless of service type)  
* China Post → "CP"  
* DHL → "DHL"

---

## **7\. Package Optimization Calculation (Step-by-Step)**

### **Overview**

This section explains the exact mathematical process for determining the optimal package configuration and shipping method.

### **The Calculation Process**

**Step 1: Start with the Order**

* Take all items in the order  
* Keep track of each item individually (don't group by type)

**Step 2: Find All Valid Package Combinations**

* Look at each product's maximum items per package limit  
* Create every possible way to split the items into packages  
* Mix different product types if it results in better pricing  
* Example: 2 boots \+ 2 sneakers could be \[2 boots, 2 sneakers\] or \[1 boot \+ 1 sneaker, 1 boot \+ 1 sneaker\]

**Step 3: Calculate Weight for Each Package** For each package in each combination:

* Add up all product weights  
* Add packaging materials (string bags \+ bubble bags for each item)  
* Add package insert weight if seller uses them (0.05kg once per package)

**Step 4: Find Shipping Cost for Each Package**

**For Express Orders:**

* Only check DHL prices  
* Find the price bracket that fits the package weight  
* Add DHL surcharge percentage

**For Standard Orders:**

* Check YUN Express price for that weight and country  
* Check all SF Express services for that weight and country  
* Check China Post price for that weight and country  
* Pick the cheapest option that can deliver to that address

**Step 5: Calculate Total Cost for Each Combination**

* Add up all package shipping costs in that combination  
* This gives you the total shipping cost for that way of splitting

**Step 6: Compare and Decide**

* Find the combination with the lowest total cost  
* If it's a multi-package option, check if it saves more than the threshold (default 20%)  
* If yes, use the multi-package split  
* If no, stick with single package (if possible)

### **Example Calculation**

**Order: 3 pairs of boots (same type/size)**

* Max per package: 2  
* Each boot: 1.2kg  
* Packaging adds: 0.15kg per pair

**Option 1: Two packages \[2 boots, 1 boot\]**

* Package 1: (2 × 1.2kg) \+ (2 × 0.15kg) \+ 0.05kg \= 2.75kg → YUN: $15  
* Package 2: (1 × 1.2kg) \+ (1 × 0.15kg) \+ 0.05kg \= 1.40kg → YUN: $12  
* Total: $27

**Option 2: Cannot fit all 3 in one package (exceeds limit)**

**Result: Ship as 2 packages for $27**

---

## **8\. Error Handling**

### **Validation Errors (Stop Processing)**

* Missing product in database  
* Missing seller alias  
* Invalid address format  
* No carrier available for destination

### **Warning Logs (Continue Processing)**

* Phone number substitution  
* Special rules applied  
* Package splitting decisions

### **Error Messages Format**

```
ERROR: [Category] - [Specific Issue] - Order: [Order#]
Example: "ERROR: Product Lookup - Product 'Boots' size '55' not found - Order: 173-87024"
```

---

## **8\. Dashboard Configuration**

### **Configurable Parameters**

1. **Package Split Threshold**

   * Default: 20%  
   * Description: If splitting saves this percentage or more, use multiple packages  
2. **DHL Surcharge Percentage**

   * Applied to all DHL shipments  
   * Formula: base\_cost × (1 \+ surcharge\_percentage/100)  
3. **Seller Alias Database**

   * Seller name mapping  
   * Package insert flag (true/false)  
4. **Carrier Price Updates**

   * Upload new price tables  
   * Effective date management

### **Special Rules Display**

* Show all hardcoded rules with:  
  * Rule ID  
  * Description  
  * Status (active/inactive)  
  * Applied count

### **Monitoring Features**

* Orders processed  
* Errors encountered  
* Special rules applied  
* Cost savings from optimization

---

## **Processing Flow Summary**

```
1. Import OD Export
   ↓
2. Validate all data points
   ↓
3. Generate P.Order# (HFCH/PECH only)
   ↓
4. Apply special rules that affect package configuration
   ↓
5. Calculate package weights
   ↓
6. Generate package configurations
   ↓
7. Determine shipping method (Express → DHL, Standard → Compare)
   ↓
8. Calculate costs for each configuration
   ↓
9. Select optimal configuration
   ↓
10. Apply remaining special rules & formatting
   ↓
11. Generate Dianxiaomi export
```

