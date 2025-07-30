# **Step 3: Shipment Number Generation**

## **Overview**

Shipment numbers are unique identifiers created after P. Order \#s are generated and orders are split into appropriate package weights. Each shipment number represents a single physical package and is used internally by Dianxiaomi to generate individual shipping labels for each package. When an original order requires multiple packages, Dianxiaomi will create 2 or more shipping labels \- one for each shipment number. These shipment numbers are for internal processing only; customers will only know their original order number for tracking and reference purposes.

**Prerequisites**:

* P. Order \#s must be generated (Step 1 completed)  
* Orders must be split according to package weight limits (Step 2 completed)  
* Package assignments must be determined by shipping method and carrier

## **Shipment Number Format**

### **Standard Structure**

```
[ORIGINAL_ORDER_NUMBER]-[CARRIER_CODE][PACKAGE_SEQUENCE]
```

### **Example**

```
183-9066-y1
183-9066-y2
```

* **183-9066**: Original order number (with seller prefix, split suffixes removed)  
* **y**: Carrier code for Yun  
* **1, 2**: Sequential package numbers for this order

## **Format Components**

### **1\. Original Order Number**

* **Source**: Extracted from `Order #` column in OD export  
* **Format**: Full order number including seller prefix, without split suffixes only  
* **Extraction Logic**:  
  * Keep seller code prefix (e.g., "183-9066" remains "183-9066")  
  * Remove only split suffixes (e.g., "-S1", "-S2" from "183-9066-S1")  
  * Result: Original order number with seller prefix (e.g., "183-9066")

### **2\. Carrier Code**

Maps shipping method/carrier to standardized codes:

| Shipping Method | Carrier Code |
| ----- | ----- |
| SF EXDCD | sd |
| SF e-packet | se |
| Yun | y |
| Yun Island | yi |
| Yun A01 | ya |
| CP e-packet | e |
| DHL | d |

### **3\. Package Sequence**

* **Format**: Sequential number starting from 1  
* **Scope**: Per original order number  
* **Logic**: Each package for the same original order gets consecutive numbers  
* **Reset**: Resets to 1 for each new original order

## **Generation Algorithm**

### **Step 1: Data Preparation**

1. **Input**: Orders with generated P. Order \#s from Step 1  
2. **Extract Original Orders**: Parse OD Order \# to get original order numbers  
3. **Group by Original Order**: Collect all items belonging to same original order  
4. **Identify Shipping Method**: Determine carrier/shipping method for each order group  
5. **Calculate Package Splits**: Apply weight limits to determine package distribution

### **Step 2: Package Sequence Assignment**

```
For each original order:
  1. Get all packages created for this order
  2. Sort packages by creation sequence or weight
  3. Assign sequential numbers (1, 2, 3, ...)
  4. Apply carrier code based on shipping method
```

### **Step 3: Shipment Number Construction**

```
For each package:
  Shipment# = [original_order] + "-" + [carrier_code] + [package_sequence]
```

### **Required Mapping Tables**

#### **1\. Carrier Code Mapping**

```
Shipping Method → Carrier Code
SF EXDCD → sd
SF e-packet → se
Yun → y
Yun Island → yi
Yun A01 → ya
CP e-packet → e
DHL → d
```

#### **2\. Order Number Extraction Pattern**

```
Input Format: [SELLER_CODE]-[ORIGINAL_ORDER][-SPLIT_SUFFIX]
Examples:
  183-9066 → 183-9066 (no change, no split suffix)
  183-9066-S1 → 183-9066 (remove split suffix only)
  173-87922 → 173-87922 (no change, no split suffix)
  186-5001-S3 → 186-5001 (remove split suffix only)
```

### **Processing Logic**

#### **Shipment Generation Workflow**

1. **Load Package Data**: Import package split results from Step 2  
2. **Extract Original Orders**: Parse OD Order \# to get original order numbers  
3. **Group by Original Order**: Collect packages per original order  
4. **Apply Carrier Mapping**: Determine carrier code from shipping method  
5. **Generate Sequences**: Assign sequential package numbers  
6. **Construct Shipment \#s**: Build final shipment numbers  
7. **Validate Results**: Check for duplicates and format consistency

#### **Error Handling**

* **Missing Shipping Method**: Default handling or error flagging  
* **Invalid Order Format**: Log orders that don't match expected pattern  
* **Duplicate Shipment \#s**: Alert for any duplicate generation  
* **Package Count Mismatch**: Verify package splits align with item counts

## **Example Processing**

### **Sample Input Data**

```
After Step 2 Package Splitting:

Original Order 183-9066 (Yun shipping):
  Package 1: Items A, B (2.1 kg)
  Package 2: Items C, D (1.8 kg)

Original Order 183-9055 (SF EXDCD shipping):
  Package 1: Items X, Y, Z (3.2 kg)

Original Order 186-5001 (DHL shipping):
  Package 1: Item M (0.8 kg)
  Package 2: Item N (1.2 kg)  
  Package 3: Item O (0.9 kg)
```

### **Processing Steps**

1. **Extract Original Orders**:  
   * 183-9066 → 183-9066 (no split suffix to remove)  
   * 183-9055 → 183-9055 (no split suffix to remove)  
   * 186-5001-S1 → 186-5001 (remove split suffix)  
2. **Apply Carrier Codes**:  
   * Order 183-9066: Yun → "y"  
   * Order 183-9055: SF EXDCD → "sd"  
   * Order 186-5001: DHL → "d"  
3. **Assign Package Sequences**:  
   * Order 183-9066: 2 packages → 1, 2  
   * Order 183-9055: 1 package → 1  
   * Order 186-5001: 3 packages → 1, 2, 3

### **Generated Shipment Numbers**

```
Order 183-9066 (Yun):
  183-9066-y1 (Package 1: Items A, B)
  183-9066-y2 (Package 2: Items C, D)

Order 183-9055 (SF EXDCD):
  183-9055-sd1 (Package 1: Items X, Y, Z)

Order 186-5001 (DHL):
  186-5001-d1 (Package 1: Item M)
  186-5001-d2 (Package 2: Item N)
  186-5001-d3 (Package 3: Item O)
```

## **Data Relationships**

### **Cross-Step Integration**

```
Step 1 Output (P. Order #s) → Step 2 Input (Package Splitting)
Step 2 Output (Package Groups) → Step 3 Input (Shipment # Generation)
Step 3 Output (Shipment #s) → Step 4 Input (Dianxiaomi CSV Format)
```

### **Key Relationships**

* **One Original Order** → **Multiple Packages** → **Multiple Shipment \#s** → **Multiple Dianxiaomi Labels**  
* **One Package** → **One Shipment \#** → **One Dianxiaomi Label** → **Multiple P. Order \#s** (items in package)  
* **One Shipment \#** → **One Dianxiaomi Shipping Label** → **One Carrier Tracking Number**  
* **Customer View**: Only sees original order number, not internal shipment numbers

