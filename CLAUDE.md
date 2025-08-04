# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Development Commands

### Development
```bash
npm run dev               # Run frontend (Next.js) and backend (Flask) concurrently
npm run dev:frontend      # Run frontend only (http://localhost:3000)
npm run dev:backend       # Run backend only (http://localhost:5000)
```

### Testing & Quality
```bash
npm test                  # Run all tests
npm run test:watch        # Run tests in watch mode
npm run test:coverage     # Run tests with coverage report
npm run lint             # Run Next.js linting
```

### Production
```bash
npm run build            # Build production version
npm start                # Start production server
```

## High-Level Architecture

This is an order processing system that transforms OrderDesk CSV exports into optimized shipping manifests for the Dianxiaomi logistics platform.

### Core Processing Pipeline
1. **CSV Import**: Users upload OrderDesk export files through the web UI
2. **P.Order# Generation**: Creates unique identifiers for HFCH/PECH suppliers encoding seller, date, sequence, items, size, and color
3. **Package Optimization**: Calculates optimal package configurations based on weight limits and cost thresholds (default 20% savings)
4. **Carrier Selection**: 
   - Express orders → DHL
   - Standard orders → Cheapest available (YUN, SF Express, China Post) based on country/weight
5. **Export**: Generates Dianxiaomi-formatted CSV with applied business rules

### Data Architecture
- **Local-First Storage**: Core data in `/storage/data/` JSON files, loaded into IndexedDB on startup
- **No Backend Dependency**: All processing logic runs client-side in the browser
- **State Management**: Zustand stores manage UI state and data persistence

### Key Business Logic Locations
- **P.Order# Generation**: `src/lib/porder-generator.ts`
- **Package Optimization**: `src/lib/combinatorial-package-generator.ts`, `src/lib/cost-optimization-engine.ts`
- **Carrier Selection**: `src/lib/dynamic-shipping-engine.ts`, `src/lib/carrier-availability-engine.ts`
- **Export Processing**: `src/lib/export/dianxiaomi-exporter.ts`
- **Shipment Numbers**: `src/lib/shipment-number-generator.ts`

### Data Management
- Products, carriers, mappings, and rules are managed through interactive TanStack tables in the UI
- All changes persist in IndexedDB without requiring backend updates
- Storage services in `src/lib/storage/` handle data loading and persistence

### UI Components
- Dashboard pages in `src/app/(dashboard)/`
- Feature components in `src/components/features/`
- Cyber-themed UI components in `src/components/ui/`