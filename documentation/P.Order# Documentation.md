\# \*\*Step 1: Production Order Number (P. Order \\\#) Generation\*\*

\#\# \*\*Overview\*\*

The Production Order Number (P. Order \\\#) is a unique identifier that consolidates order information into a standardized format for efficient processing and tracking. This number serves as the primary key for linking orders to production, inventory, and shipping processes.

\*\*Important\*\*: P. Order \\\#s are only generated for orders going to specific suppliers: \*\*HFCH\*\* and \*\*PECH\*\*. Orders to other suppliers are excluded from P. Order \\\# generation.

\#\# \*\*P. Order \\\# Format\*\*

\#\#\# \*\*Standard Structure\*\*

\`\`\`  
\[SELLER\_CODE\_ALIAS\]-\[DATE\]-\[ORDER\_COUNT\]-\[ITEM\_COUNT\]-\[TOTAL\_ITEMS\]-\[EU\_SIZE\]\[OUTSOLE\_COLOR\]  
\`\`\`

\#\#\# \*\*Example\*\*

\`\`\`  
RW-0702-2-1-3-41B  
\`\`\`

\* \*\*RW\*\*: Seller code alias    
\* \*\*0702\*\*: July 2nd (current processing date)    
\* \*\*2\*\*: 2nd order sent to supplier for this seller    
\* \*\*1-3\*\*: 1st item out of 3 total items in this order    
\* \*\*41B\*\*: EU size 41, Black outsole

\#\# \*\*Format Components\*\*

\#\#\# \*\*1\\. Seller Code Alias\*\*

Maps the seller name from the \`Seller\` column to standardized seller codes:

\* \*\*Source\*\*: \`Seller\` column from CSV data    
\* \*\*Format\*\*: 2 uppercase characters    
\* \*\*Mapping\*\*:    
  \* OFS → OF    
  \* RAW → RW    
  \* LLA → LA    
  \* SKT → SK

\#\#\# \*\*2\\. Date Code (MMDD)\*\*

\* \*\*Source\*\*: Current processing date in Philippine Time (PHT)    
\* \*\*Format\*\*: 4 digits (MMDD)    
\* \*\*Examples\*\*:    
  \* July 2nd → 0702    
  \* June 3rd → 0603    
  \* December 25th → 1225

\#\#\# \*\*3\\. Order Count\*\*

\* \*\*Definition\*\*: Sequential number across all filtered orders (HFCH and PECH suppliers only)    
\* \*\*Scope\*\*: Global counter across all sellers, not per-seller    
\* \*\*Logic\*\*:    
  \* Filter orders by supplier (HFCH and PECH only)    
  \* Sort by seller code first, then by original order number    
  \* Assign sequential numbers starting from 1    
\* \*\*Reset\*\*: Daily (starts fresh each processing day)

\#\#\# \*\*4\\. Item Count Format: \\\[CURRENT\\\_ITEM\\\]-\\\[TOTAL\\\_ITEMS\\\]\*\*

\* \*\*Current Item\*\*: Sequential position of current item within the original order    
\* \*\*Total Items\*\*: Total count of non-sticker items in the original order    
\* \*\*Exclusions\*\*: Sticker items are not counted    
\* \*\*Examples\*\*:    
  \* Single item order: \`1-1\`    
  \* First of three items: \`1-3\`    
  \* Second of three items: \`2-3\`

\#\#\# \*\*5\\. EU Size \\+ Outsole Color\*\*

\* \*\*Source\*\*: Direct from \`EU SIZE\` and \`Color\` columns    
\* \*\*Format\*\*: \\\[Size\\\]\\\[Color\\\_Code\\\]    
\* \*\*Color Codes\*\*:    
  \* \*\*B\*\*: Black    
  \* \*\*W\*\*: White    
  \* \*\*Other codes\*\*: As defined in color mapping table

\#\# \*\*OD Order \\\# Analysis\*\*

\#\#\# \*\*Order Number Structure\*\*

OD Order numbers follow this pattern:

\`\`\`  
\[SELLER\_CODE\]-\[ORIGINAL\_ORDER\]-\[SPLIT\_SUFFIX\]  
\`\`\`

\#\#\# \*\*Examples\*\*

\* \`183-9055\` → Seller: 183, Original Order: 9055    
\* \`183-9056\` → Seller: 183, Original Order: 9056    
\* \`183-9056-S1\` → Seller: 183, Original Order: 9056, Split Item 1    
\* \`183-9056-S2\` → Seller: 183, Original Order: 9056, Split Item 2

\#\#\# \*\*Key Rules\*\*

1\. \*\*Original Order Identification\*\*: Remove split suffixes (-S1, \\-S2, etc.) to identify original order    
2\. \*\*Seller Grouping\*\*: Group by seller code (first 3-5 digits before first dash)    
3\. \*\*Order Sorting\*\*: Sort original orders numerically in ascending order

\#\# \*\*Generation Algorithm\*\*

\#\#\# \*\*Step 1: Data Preparation\*\*

1\. \*\*Filter by Supplier\*\*: Only process orders where \`Supplier\` \\= "HFCH" or "PECH"    
2\. \*\*Map Seller Aliases\*\*: Use \`Seller\` column to get seller alias (OFS→OF, RAW→RW, etc.)    
3\. \*\*Extract Original Orders\*\*: Parse \`Order \#\` to remove split suffixes (-S1, \\-S2, etc.)    
4\. \*\*Filter Non-Stickers\*\*: Exclude items where \`Product Type\` \\= "Stickers"    
5\. \*\*Get Processing Date\*\*: Use current date in PHT timezone

\#\#\# \*\*Step 2: Global Order Count Assignment\*\*

\`\`\`  
1\. Filter all orders to only HFCH and PECH suppliers  
2\. Group filtered orders by seller code and original order number  
3\. Sort by:  
   \- First: Seller code (ascending)  
   \- Then: Original order number (ascending) within each seller  
4\. Assign global sequential order count (1, 2, 3, ...) across all sellers  
\`\`\`

\#\#\# \*\*Step 3: Item Count Assignment\*\*

\`\`\`  
For each original order:  
  1\. Group all non-sticker items by original order number  
  2\. Count total items in the order  
  3\. Assign sequential item numbers (1, 2, 3, ...)  
  4\. Format as \[current\_item\]-\[total\_items\]  
\`\`\`

\#\#\# \*\*Step 4: P. Order \\\# Construction\*\*

\`\`\`  
P.Order\# \= \[seller\_alias\] \+ "-" \+ \[MMDD\] \+ "-" \+ \[order\_count\] \+ "-" \+ \[item\_count\] \+ "-" \+ \[eu\_size\] \+ \[color\_code\]  
\`\`\`

\#\# \*\*Implementation Requirements\*\*

\#\#\# \*\*Input Data (from OD Export)\*\*

\* \`Supplier\`: For filtering (only HFCH and PECH orders processed)    
\* \`Seller\`: For mapping to seller alias (OFS→OF, RAW→RW, etc.)    
\* \`Order \#\`: For extracting original order numbers    
\* \`Product Type\`: For filtering out stickers    
\* \`EU SIZE\`: Direct mapping to size component    
\* \`Color\`: For color code mapping    
\* Current processing date (system-generated)

\#\#\# \*\*Required Mapping Tables\*\*

\#\#\#\# \*\*1\\. Seller Code Mapping\*\*

\`\`\`  
Seller Name → Seller Alias  
OFS → OF  
RAW → RW    
LLA → LA  
SKT → SK  
\`\`\`

\#\#\#\# \*\*2\\. Color Code Mapping\*\*

\`\`\`  
Color Name → Color Code  
Black → B  
White → W  
Black Sole → B  
White Sole → W  
\[Other mappings as needed\]  
\`\`\`

\#\#\# \*\*Processing Logic\*\*

\#\#\#\# \*\*Daily Processing Workflow\*\*

1\. \*\*Filter by Supplier\*\*: Only process HFCH and PECH orders    
2\. \*\*Initialize\*\*: Reset global order counter for new processing day    
3\. \*\*Group and Sort\*\*:    
   \* Group by seller code and original order number    
   \* Sort by seller code first, then original order number    
4\. \*\*Assign Global Counts\*\*: Apply global order count across all filtered orders    
5\. \*\*Generate P. Order \\\#\*\*: Construct final P. Order \\\# for each filtered item    
6\. \*\*Validate\*\*: Check for duplicates and format consistency

\#\#\#\# \*\*Error Handling\*\*

\* \*\*Missing Data\*\*: Handle missing EU SIZE or Color values    
\* \*\*Invalid Order Format\*\*: Log orders that don't match expected pattern    
\* \*\*Duplicate P. Order \\\#\*\*: Alert for any duplicate generation    
\* \*\*Sticker Identification\*\*: Ensure proper exclusion from counts

\#\# \*\*Example Processing\*\*

\#\#\# \*\*Sample Input Data\*\*

\`\`\`  
Supplier: HFCH, Seller: RAW, Order \#: 173-87922, Product Type: Boots, EU SIZE: 40, Color: Black  
Supplier: OTHER, Seller: RAW, Order \#: 173-87923, Product Type: Sneakers, EU SIZE: 41, Color: White  
Supplier: PECH, Seller: RAW, Order \#: 173-87924, Product Type: Hightops, EU SIZE: 42, Color: Black  
Supplier: HFCH, Seller: OFS, Order \#: 183-9055, Product Type: Lowtops, EU SIZE: 39, Color: Black  
Supplier: DIFFERENT, Seller: OFS, Order \#: 183-9056, Product Type: Boots, EU SIZE: 40, Color: White  
Supplier: PECH, Seller: LLA, Order \#: 186-5001, Product Type: Sneakers, EU SIZE: 38, Color: White  
Supplier: HFCH, Seller: SKT, Order \#: 192-3002, Product Type: Boots, EU SIZE: 43, Color: Black  
\`\`\`

\#\#\# \*\*Processing Steps\*\*

1\. \*\*Supplier Filtering\*\*:

   \* HFCH/PECH Orders: 173-87922, 173-87924, 183-9055, 186-5001, 192-3002    
   \* Excluded Orders: 173-87923 (OTHER), 183-9056 (DIFFERENT)    
2\. \*\*Global Order Count Assignment\*\*:

   \* RAW-87922 (HFCH): count \\= 1    
   \* RAW-87924 (PECH): count \\= 2    
   \* OFS-9055 (HFCH): count \\= 3    
   \* LLA-5001 (PECH): count \\= 4    
   \* SKT-3002 (HFCH): count \\= 5    
3\. \*\*Item Count Assignment\*\*:

   \* All orders have 1 item each → all get 1-1

\#\#\# \*\*Generated P. Order \\\#s\*\*

\`\`\`  
Processing Date: July 2nd (0702)  
Only for HFCH and PECH suppliers:

RW-0702-1-1-1-40B      (173-87922, HFCH)  
RW-0702-2-1-1-42B      (173-87924, PECH)  
OF-0702-3-1-1-39B      (183-9055, HFCH)  
LA-0702-4-1-1-38W      (186-5001, PECH)  
SK-0702-5-1-1-43B      (192-3002, HFCH)

No P.Order\# generated for:  
\- 173-87923 (OTHER supplier)  
\- 183-9056 (DIFFERENT supplier)  
\`\`\`

\#\# \*\*Validation Rules\*\*

\#\#\# \*\*Format Validation\*\*

\* Pattern: \`^\[A-Z\]{2,3}-\\d{4}-\\d+-\\d+-\\d+-\\d+(\\.\\d+)?\[A-Z\]+$\`    
\* No special characters except hyphens and periods    
\* Proper component lengths and formats

\#\#\# \*\*Business Logic Validation\*\*

\* \*\*Uniqueness\*\*: Each P. Order \\\# must be unique within processing batch    
\* \*\*Consistency\*\*: Same original order items should have same order count    
\* \*\*Completeness\*\*: All non-sticker items must have P. Order \\\# generated    
\* \*\*Accuracy\*\*: Order counts should be sequential without gaps

\#\# \*\*Next Steps\*\*

After implementing P. Order \\\# generation:

\* \*\*Step 2\*\*: Define shipping methods and package structure analysis    
\* \*\*Step 3\*\*: Create shipment number generation    
\* \*\*Step 4\*\*: Generate Dianxiaomi CSV import format

