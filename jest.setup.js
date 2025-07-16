import '@testing-library/jest-dom'

// Mock IndexedDB for testing
global.indexedDB = global.indexedDB || {
  open: jest.fn(),
  deleteDatabase: jest.fn(),
}

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}
global.localStorage = localStorageMock

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}
global.sessionStorage = sessionStorageMock

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
}

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
}

// Mock file operations
global.URL.createObjectURL = jest.fn()
global.URL.revokeObjectURL = jest.fn()

// Mock fetch for API calls
global.fetch = jest.fn((url) => {
  if (url.includes('/api/data/products')) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        'product-database': [
          { id: 'test-product-1', name: 'Test Product 1', weight: 1.0, packageType: 'shoe', seller: 'OFS' }
        ],
        'package-extras': [
          { id: 'string-bag', name: 'String Bag', weight: 0.05, seller: 'OFS' }
        ],
        'product-values': [
          { id: 'test-product-1', value: 25.0, seller: 'OFS' }
        ]
      }),
    })
  }
  
  if (url.includes('/api/data/mappings')) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        'seller-aliases': {
          'OFS': 'OFS',
          'OF': 'OFS'
        },
        'color-codes': {
          'Black Sole': 'BLACK',
          'White Sole': 'WHITE'
        }
      }),
    })
  }
  
  if (url.includes('/api/data/carriers')) {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        'YUN': [
          { country: 'AU', min_weight: 0.001, max_weight: 2, shipping_cost: 30 },
          { country: 'US', min_weight: 0.001, max_weight: 2, shipping_cost: 25 },
          { country: 'GB', min_weight: 0.001, max_weight: 2, shipping_cost: 35 }
        ],
        'DHL': [
          { country: 'AU', min_weight: 0.001, max_weight: 5, shipping_cost: 50 },
          { country: 'US', min_weight: 0.001, max_weight: 5, shipping_cost: 45 },
          { country: 'GB', min_weight: 0.001, max_weight: 5, shipping_cost: 55 }
        ],
        'SF': [
          { country: 'AU', min_weight: 0.001, max_weight: 3, shipping_cost: 40 },
          { country: 'US', min_weight: 0.001, max_weight: 3, shipping_cost: 35 },
          { country: 'GB', min_weight: 0.001, max_weight: 3, shipping_cost: 45 }
        ],
        'China Post': [
          { country: 'AU', min_weight: 0.001, max_weight: 2, shipping_cost: 20 },
          { country: 'US', min_weight: 0.001, max_weight: 2, shipping_cost: 15 },
          { country: 'GB', min_weight: 0.001, max_weight: 2, shipping_cost: 25 }
        ]
      }),
    })
  }
  
  return Promise.resolve({
    ok: true,
    json: () => Promise.resolve({}),
  })
})

// Mock the storage data files - using the correct API endpoints instead of direct module imports

// Mock the file system access for JSON files
jest.mock('fs', () => ({
  readFileSync: jest.fn((path) => {
    if (path.includes('product-database.json')) {
      return JSON.stringify([
        { id: 'test-product-1', name: 'Test Product 1', weight: 1.0, packageType: 'shoe', seller: 'OFS' }
      ])
    }
    if (path.includes('package-extras.json')) {
      return JSON.stringify([
        { id: 'string-bag', name: 'String Bag', weight: 0.05, seller: 'OFS' }
      ])
    }
    if (path.includes('carriers')) {
      return JSON.stringify([
        { country: 'AU', min_weight: 0.001, max_weight: 2, shipping_cost: 30 }
      ])
    }
    return JSON.stringify({})
  }),
  existsSync: jest.fn(() => true),
  writeFileSync: jest.fn(),
}))

// Mock path module
jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/')),
  resolve: jest.fn((...args) => args.join('/'))
}))

// Mock the types module
jest.mock('@/types', () => ({
  OrderRow: {},
  ProcessedOrder: {},
}))

// Mock next/config
jest.mock('next/config', () => ({
  __esModule: true,
  default: () => ({
    publicRuntimeConfig: {},
    serverRuntimeConfig: {},
  }),
}))

// Mock idb
jest.mock('idb', () => ({
  openDB: jest.fn(() => Promise.resolve({
    get: jest.fn(() => Promise.resolve({})),
    put: jest.fn(() => Promise.resolve()),
    delete: jest.fn(() => Promise.resolve()),
    clear: jest.fn(() => Promise.resolve()),
  })),
})) 