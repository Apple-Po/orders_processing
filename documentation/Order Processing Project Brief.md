# **Project Brief: Yes We Fulfill \- Order Automation Dashboard**

### **1\. Project Goal**

The project is to build a web-based, local-first dashboard application that automates the entire order processing workflow for "Yes We Fulfill". The application will transform raw OrderDesk CSV exports into optimized, ready-to-ship import files for the Dianxiaomi logistics platform.

### **2\. Core Processing Workflow**

The application's primary function follows a clear, multi-step process:

1. **Import:** The user uploads an OrderDesk export CSV file.  
2. **P.Order\# Generation:** For orders from specific suppliers (**HFCH** and **PECH**), a unique `P.Order#` is generated (e.g., `RW-0702-1-1-3-41B`). This ID encodes the seller, date, order sequence, item count, size, and color.  
3. **Package Optimization:** The system calculates the total weight for potential packages, including products, bags, and inserts. It then determines the most cost-effective package configuration, deciding whether to ship items in a single box or split them into multiple packages based on product limits and a configurable cost-saving threshold (default 20%).  
4. **Shipping Selection:**  
   * **Express** orders are automatically assigned to **DHL**.  
   * **Standard** orders are assigned to the cheapest available carrier (YUN Express, SF Express, China Post) after checking for country support and weight limits.  
5. **Finalization & Export:** The system applies various special rules, such as address formatting, country-specific value overrides (e.g., max $12 for Canada), and a configurable DHL surcharge. The final, processed data is then exported as a CSV file formatted for Dianxiaomi.

### **3\. Application & Technology**

* **Frontend:** A modern, dark-themed dashboard built with **Next.js**, **React**, **TypeScript**, and **Tailwind CSS**.  
* **Data Management:** Interactive tables, built with **TanStack Table**, allow users to view and manage all underlying data, such as products, carrier pricing, and seller aliases.  
* **Data Storage:** The application uses a "local-first" storage strategy.  
  * Core data is maintained in version-controlled **JSON files** within the project (`/storage/data/`).  
  * On launch, this data is loaded into the browser's **IndexedDB**.  
  * Users can modify data directly in the UI or by uploading new CSV files. All changes are persisted in IndexedDB, surviving page refreshes without needing a backend server.  
* **Processing Logic:** All the business logic for P.Order\# generation, package optimization, and shipping calculation is implemented within the Next.js application, operating on the data stored in IndexedDB.

