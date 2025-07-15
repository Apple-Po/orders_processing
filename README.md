# Order Processing System

A comprehensive order processing and shipping management system built with Next.js frontend and Python Flask backend.

## 🚀 Quick Start

### Prerequisites
- Node.js (v18 or higher)
- Python (v3.8 or higher)
- npm or yarn

### Installation

1. **Clone and navigate to the project:**
   ```bash
   cd order_processing
   ```

2. **Install frontend dependencies:**
   ```bash
   npm install
   ```

3. **Set up Python environment:**
   ```bash
   python -m venv server/python/venv
   server/python/venv/Scripts/activate  # Windows
   pip install -r server/python/requirements.txt
   ```

### Running the Application

**Start both frontend and backend servers:**
```bash
npm run dev
```

This will automatically start:
- **Frontend**: Next.js dev server at `http://localhost:3000`
- **Backend**: Flask server at `http://localhost:5000`

### Individual Server Commands

**Frontend only:**
```bash
npm run dev:frontend
```

**Backend only:**
```bash
npm run dev:backend
```

## 🏗️ Project Structure

```
order_processing/
├── src/                      # Next.js frontend
│   ├── app/                  # App Router pages
│   ├── components/           # React components
│   ├── lib/                  # Utilities and API client
│   └── types/                # TypeScript types
├── server/                   # Backend services
│   ├── python/               # Python Flask server
│   │   ├── src/              # Server source code
│   │   ├── venv/             # Virtual environment
│   │   └── requirements.txt  # Python dependencies
│   └── scripts/              # Utility scripts
├── storage/                  # Data storage
│   ├── data/                 # Core data files
│   ├── user-data/            # User uploads (gitignored)
│   └── cache/                # Temporary files (gitignored)
└── documentation/            # Project documentation
```

## 🔧 Development

### Frontend (Next.js)
- Built with Next.js 14 and TypeScript
- Styled with Tailwind CSS
- State management with Zustand
- Form handling with React Hook Form + Zod

### Backend (Python Flask)
- Flask web server with CORS support
- Data processing with Pandas
- File handling with OpenPyXL
- Environment configuration with python-dotenv

## 📡 API Endpoints

### Backend API (`http://localhost:5000`)
- `GET /api/health` - Health check
- `GET /api/carriers` - Get carrier information
- `GET /api/products` - Get product information
- `POST /api/process` - Process orders

### Frontend API Proxy
Backend APIs are accessible from the frontend at `/api/backend/*`

## 🔧 Configuration

### Environment Variables
Copy `.env.example` to `.env` and configure:
- `BACKEND_PORT` - Backend server port (default: 5000)
- `PYTHON_ENV` - Python environment (development/production)
- `STORAGE_PATH` - Data storage path

### VS Code Setup
The project includes VS Code settings for:
- TypeScript configuration
- Python virtual environment
- Prettier formatting
- ESLint integration

## 📦 Dependencies

### Frontend
- Next.js, React, TypeScript
- Tailwind CSS for styling
- React Hook Form + Zod for forms
- Zustand for state management
- Various utilities (lodash, date-fns, etc.)

### Backend
- Flask + Flask-CORS for web server
- Pandas for data processing
- OpenPyXL for Excel support
- Click for CLI interfaces
- Python-dotenv for configuration

## 🚀 Deployment

### Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm run start
```

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Run tests and linting
4. Submit a pull request

## 📄 License

This project is private and proprietary. 