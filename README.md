# TMS Client - Next.js Frontend

Simple Next.js frontend for the Task Management System. Displays a hello world interface with gateway health status.

## 📋 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
# Edit .env.local with your gateway URL
```

### 3. Run Development Server
```bash
npm run dev
```

Access: http://localhost:3000

### 4. Build for Production
```bash
npm run build
npm start
```

## 📦 Project Structure

```
tms-client/
├─ app/
│  ├─ layout.tsx          # Root layout
│  ├─ page.tsx            # Home page with hello world
│  ├─ page.module.css     # Component styles
│  ├─ globals.css         # Global styles
│  └─ api/
│     └─ health/
│        └─ route.ts      # Health check endpoint
├─ .env.example           # Environment variables template
├─ package.json
├─ next.config.js
├─ tsconfig.json
└─ README.md
```

## 🔗 API Integration

The frontend health check connects to the gateway at:
- **Development:** http://localhost:3001/health
- **Production:** https://api.clound.io.vn/health

## 🎨 Features

- ✅ Hello World interface
- ✅ Gateway status indicator
- ✅ System info display
- ✅ Responsive design
- ✅ Real-time health checks
- ✅ API response preview

## 📝 Environment Variables

| Variable | Purpose | Example |
|----------|---------|---------|
| `NEXT_PUBLIC_GATEWAY_URL` | Gateway base URL | `http://localhost:3001` |
| `NEXT_PUBLIC_KEYCLOAK_URL` | Keycloak server URL | `http://localhost:8081/auth` |
| `NEXT_PUBLIC_KEYCLOAK_REALM` | Keycloak realm | `tms` |
| `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID` | Keycloak client ID | `tms-client` |
| `NEXT_PUBLIC_API_URL` | API base URL | `http://localhost:3001/api` |

## 🧪 Testing

Visit http://localhost:3000 and click "Refresh Status" to test the gateway connection.

Expected behavior:
- ✅ If gateway is running: Shows "✅ Online" with response data
- ❌ If gateway is down: Shows "❌ Offline"

## 📚 Documentation

See: [TMS-DOCUMENTATION/guides/onboarding/](../../TMS-DOCUMENTATION/guides/onboarding/)

