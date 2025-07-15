# **Tech Stack | Project Directory**

## **Frontend Dependencies**

### **Core Framework**

* **next** \- React framework (v15.3.5)  
* **react** \- UI library (v19.1.0)  
* **typescript** \- Type safety (v5.8)

### **UI Components**

* **@shadcn/ui** \- Component library (latest)  
* **tailwindcss** \- Styling framework (v4.0)  
* **lucide-react** \- Icon library (v0.525.0)  
* **@tanstack/react-table** \- Data tables (v8.21.3)

### **File Handling**

* **react-dropzone** \- File uploads (v14.3.8)  
* **papaparse** \- CSV parsing (v5.4.1)  
* **file-saver** \- Download files (v2.0.5)

### **Forms & Validation**

* **react-hook-form** \- Form management (v7.51.2)  
* **zod** \- Schema validation (v3.22.4)  
* **@hookform/resolvers** \- Form validation (v3.3.4)

### **State & Storage**

* **zustand** \- State management (v4.5.2)  
* **idb** \- IndexedDB wrapper (v7.1.1)

### **Utilities**

* **lodash** \- Data manipulation (v4.17.21)  
* **date-fns** \- Date handling (v3.6.0)

## **Python Dependencies**

### **Core Processing**

* **pandas** \- Data analysis (v2.2.2)  
* **openpyxl** \- Excel support (v3.1.4)  
* **numpy** \- Numerical operations (v1.26.4)

### **Utilities**

* **click** \- CLI interface (v8.1.7)  
* **pytz** \- Timezone handling (v2024.1)  
* **python-dotenv** \- Environment variables (v1.0.1)  
* **tqdm** \- Progress bars (v4.66.4)

## **Project Structure**

```
order_processing/
├── src/
│   ├── app/                      # Next.js 13+ App Router
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── orders/
│   │   │   ├── shipping/
│   │   │   ├── settings/
│   │   │   └── reports/
│   │   ├── api/                  # API routes
│   │   │   ├── products/
│   │   │   ├── carriers/
│   │   │   ├── process/
│   │   │   └── export/
│   │   ├── layout.tsx
│   │   └── globals.css
│   │
│   ├── components/               # React components
│   │   ├── ui/                   # Shadcn/ui components
│   │   └── features/
│   │       ├── orders/
│   │       ├── shipping/
│   │       └── data-management/
│   │
│   ├── lib/                      # Shared utilities
│   │   ├── storage/              # Storage services
│   │   │   ├── base-storage.ts
│   │   │   ├── products.ts
│   │   │   ├── carriers.ts
│   │   │   └── mappings.ts
│   │   ├── validations/          # Zod schemas
│   │   └── utils/                # Helper functions
│   │
│   ├── hooks/                    # Custom React hooks
│   ├── stores/                   # Zustand state management
│   └── types/                    # TypeScript types
│
├── server/
│   ├── python/                   # Python processing
│   │   ├── src/
│   │   │   ├── processors/
│   │   │   ├── services/
│   │   │   └── utils/
│   │   ├── tests/
│   │   └── requirements.txt
│   │
│   └── scripts/                  # Data migration scripts
│       └── migrate-csv-to-json.ts
│
├── storage/                      # All persistent data storage
│   ├── data/                     # Core data files (version controlled)
│   │   ├── carriers/             # Carrier pricing data
│   │   │   ├── dhl-prices.json         # From: DHL Carrier Prices.csv
│   │   │   ├── china-post-prices.json  # From: China Post Carrier Prices.csv
│   │   │   ├── sf-express-prices.json  # From: SF Express Carrier Prices.csv
│   │   │   └── yun-prices.json         # From: YUN Carrier Prices.csv
│   │   │
│   │   ├── products/             # Product databases
│   │   │   ├── product-database.json   # From: Product database.tsv
│   │   │   ├── product-values.json     # From: Product Values Database.tsv
│   │   │   └── package-extras.json     # From: Package Extra Items Database.tsv
│   │   │
│   │   ├── mappings/             # System mappings
│   │   │   ├── seller-aliases.json     # Seller code mappings (RW→RAW, etc.)
│   │   │   ├── color-codes.json        # Color to code mappings
│   │   │   └── hs-codes.json           # HS code mappings
│   │   │
│   │   ├── rules/                  # Business rules
│   │   │   ├── special-rules.json      # From: Special Rules.tsv
│   │   │   └── validation-rules.json   # Validation configurations
│   │   │
│   │   └── templates/              # Export templates
│   │       └── dianxiaomi-template.json# From: Dianxiaomi Upload Template.tsv
│   │
│   ├── user-data/                # User-modified data (gitignored)
│   │   ├── overrides/              # User overrides for default data
│   │   ├── uploads/                # CSV/file uploads
│   │   ├── exports/                # Generated files
│   │   └── orders/                 # Processed orders
│   │
│   └── cache/                    # Temporary data (gitignored)
│       ├── processing/
│       └── sessions/
│
├── public/                       # Static assets
├── tests/                        # All tests
├── .github/                      # GitHub Actions
│   └── workflows/
├── .husky/                       # Git hooks
├── .vscode/                      # VS Code settings
│
├── .env.example
├── .eslintrc.json
├── .gitignore
├── .prettierrc
├── next.config.mjs
├── package.json
├── requirements.txt
├── tailwind.config.ts
├── tsconfig.json
└── README.md

```

