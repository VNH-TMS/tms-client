# 🚀 TMS Client - Hello World Setup Guide

This guide will help you set up and run the TMS Client hello world interface to verify your system is working correctly.

---

## 📋 Prerequisites

- **Node.js 18+** and npm
- **Docker** and **Docker Compose** (for containerized setup)
- **Git** (to clone the repository)

---

## 🔧 Local Development Setup

### Step 1: Clone and Install

```bash
# Navigate to the tms-client directory
cd tms-client

# Install dependencies
npm install

# Copy environment variables template
cp .env.example .env.local
```

### Step 2: Configure Environment

Edit `.env.local`:

```bash
# .env.local
NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001
NEXT_PUBLIC_KEYCLOAK_URL=http://localhost:8081/auth
NEXT_PUBLIC_KEYCLOAK_REALM=tms
NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=tms-client
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

### Step 3: Start Development Server

```bash
npm run dev
```

**Expected Output:**
```
> tms-client@1.0.0 dev
> next dev

  ▲ Next.js 14.0.0
  - Local:        http://localhost:3000
  - Environments: .env.local

✓ Ready in 3.5s
```

### Step 4: Open in Browser

Navigate to: **http://localhost:3000**

---

## 🐳 Docker Setup (Recommended for Testing)

### Step 1: Build and Run

```bash
# From tms-client directory
docker-compose up -d
```

**Expected Output:**
```
Creating tms-client-dev        ... done
Creating tms-gateway-dev       ... done
Creating keycloak-dev          ... done
Creating keycloak-postgres-dev ... done
```

### Step 2: Verify Services

```bash
# Check running containers
docker-compose ps

# Expected output:
NAME                      STATUS              PORTS
tms-client-dev           Up (healthy)         127.0.0.1:3000->3000/tcp
tms-gateway-dev          Up (healthy)         127.0.0.1:3001->3001/tcp
keycloak-dev             Up                   127.0.0.1:8081->8080/tcp
keycloak-postgres-dev    Up (healthy)         5432/tcp
```

### Step 3: Access Services

| Service | URL | Purpose |
|---------|-----|---------|
| **TMS Client (Hello World)** | http://localhost:3000 | Frontend interface |
| **API Gateway** | http://localhost:3001 | Backend API endpoint |
| **Keycloak Admin** | http://localhost:8081/admin | Identity provider |

---

## 🎯 Hello World Interface

When you open http://localhost:3000, you should see:

### ✅ Success Indicators

1. **Title**: "🎯 TMS - Task Management System"
2. **Subtitle**: "Hello World Interface"
3. **Gateway Status**: Shows "✅ Online" if gateway is running

### 🔄 How It Works

The hello world interface:
- Displays the TMS system status
- Checks the gateway health automatically on load
- Shows system component information
- Displays gateway API response (if online)
- Allows manual refresh of health status

---

## 🧪 Testing the Integration

### Test 1: Frontend is Accessible

```bash
curl -I http://localhost:3000
# Expected: HTTP/1.1 200 OK
```

### Test 2: Gateway is Accessible

```bash
curl http://localhost:3001/health
# Expected: JSON response with status
```

### Test 3: Frontend Can Reach Gateway

1. Open http://localhost:3000 in browser
2. Click "🔄 Refresh Status" button
3. **Expected Result**: Status shows "✅ Online" with gateway response

---

## ❌ Troubleshooting

### Issue: "Cannot GET /"

**Cause**: Next.js dev server not running or not built

**Solution**:
```bash
npm install
npm run dev
```

### Issue: Gateway Status Shows "❌ Offline"

**Cause**: Gateway (tms-gateway) is not running

**Solution**:
```bash
# Start the gateway manually
cd ../tms-gateway
npm run start:dev

# OR in Docker:
docker-compose up tms-gateway
```

### Issue: Port 3000 Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Then restart
npm run dev
```

### Issue: Docker Services Won't Start

```bash
# Clean up previous containers
docker-compose down -v

# Rebuild and start
docker-compose up --build -d

# Check logs
docker-compose logs -f
```

---

## 📦 Building for Production

### Step 1: Build

```bash
npm run build
```

### Step 2: Start Production Server

```bash
npm start
```

### Step 3: Build Docker Image

```bash
docker build -t tms-client:latest .
```

### Step 4: Run Production Container

```bash
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_GATEWAY_URL=http://gateway:3001 \
  tms-client:latest
```

---

## 📚 Project Structure

```
tms-client/
├─ app/
│  ├─ layout.tsx              # Root layout
│  ├─ page.tsx                # Home page (hello world UI)
│  ├─ page.module.css         # Page styles
│  ├─ globals.css             # Global styles
│  ├─ api/
│  │  └─ health/
│  │     └─ route.ts          # Health check API endpoint
│  └─ favicon.ico
├─ public/                     # Static files
├─ .env.example               # Environment template
├─ .env.local                 # Local environment (not in git)
├─ .gitignore
├─ .dockerignore
├─ package.json               # Dependencies
├─ next.config.js             # Next.js config
├─ tsconfig.json              # TypeScript config
├─ Dockerfile                 # Docker build instructions
├─ docker-compose.yml         # Local development stack
├─ README.md                  # Quick start guide
└─ SETUP.md                   # This file
```

---

## 🔗 API Integration Examples

### Health Check (Automatic)

The hello world interface automatically calls:
```
GET /api/health
```

### Manual Health Check

```bash
# Using curl
curl http://localhost:3000/api/health

# Expected response:
{
  "status": "online",
  "timestamp": "2026-04-18T10:00:00.000Z",
  "gateway": {
    "status": "ok"
  }
}
```

---

## 📊 System Verification Checklist

- [ ] Node.js 18+ installed: `node -v`
- [ ] npm installed: `npm -i`
- [ ] Dependencies installed: `npm ls`
- [ ] `.env.local` configured with correct URLs
- [ ] Frontend starts without errors: `npm run dev`
- [ ] Frontend accessible at http://localhost:3000
- [ ] Hello world interface displays correctly
- [ ] Gateway shows "✅ Online" status
- [ ] Can click "🔄 Refresh Status" button
- [ ] API response displays when gateway is online

---

## 🎓 Next Steps

After verifying the hello world interface is working:

1. **Setup Keycloak**: [Keycloak Setup Guide](../../TMS-DOCUMENTATION/guides/operator/KEYCLOAK-UBUNTU-SETUP-COMPLETE.md)
2. **Deploy Gateway**: [CI/CD Guide](../../TMS-DOCUMENTATION/guides/CI-CD-COMPLETE-SETUP.md)
3. **Deploy Full Stack**: [Deployment Guide](../../TMS-DOCUMENTATION/guides/DEPLOYMENT-CLOUDFLARE-GUIDE.md)
4. **Read Architecture**: [TMS Architecture](../../TMS-DOCUMENTATION/architecture/foundation/TMS-Software-Architecture-Overview.md)

---

## 💬 Support

For issues or questions:
1. Check [TMS-DOCUMENTATION](../../TMS-DOCUMENTATION/README.md)
2. Review [Troubleshooting Guide](../../TMS-DOCUMENTATION/guides/operator/KEYCLOAK-TROUBLESHOOTING.md)
3. Check Docker logs: `docker-compose logs -f`
4. Check application logs: `npm run dev` console output

---

**Version**: 1.0.0  
**Last Updated**: April 18, 2026  
**Status**: ✅ Ready for Testing
