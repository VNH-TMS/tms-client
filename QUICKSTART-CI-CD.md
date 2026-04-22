---
title: TMS Client - Quick Start for CI/CD
doc-type: Quick Start Guide
author: TMS DevOps Team
status: Active
version: 1.0
last-updated: 2026-04-18
classification: Internal - Getting Started
---

# ⚡ TMS Client - Quick Start CI/CD Guide

Get up and running with automatic Docker builds in 5 minutes.

---

## 🎯 What You Get

When you `git push`:

```
Your Code → GitHub → Automatic Build → Docker Hub Image → Ready to Deploy
```

**Example**:
```bash
$ git push origin develop
# ... GitHub Actions starts building ...
# ✅ Lint passed
# ✅ Build passed
# ✅ Docker image pushed: haivinh9051/tms-client:develop
# ✅ Ready to pull on server!
```

---

## ⚙️ 1-Time Setup (5 minutes)

### Step 1: Create Docker Hub Token

1. Go to https://hub.docker.com/account/security
2. Click **"New Access Token"**
3. Name: `TMS-CI-Token`
4. Permissions: Read, Write, Delete
5. Click **"Generate"** and **copy token**

### Step 2: Add GitHub Secrets

1. Go to your GitHub repo: https://github.com/VNH-TMS/tms-client
2. **Settings** → **Secrets and variables** → **Actions**
3. Add two secrets:

**Secret 1**:
```
Name: DOCKER_USERNAME
Value: your-docker-hub-username
```

**Secret 2**:
```
Name: DOCKER_PASSWORD
Value: paste-the-token-from-step-1
```

Done! ✅

---

## 🚀 Now Push Your Code

```bash
# Make changes
nano app/page.tsx

# Commit
git add .
git commit -m "feat: update hello world"

# Push
git push origin develop
```

**That's it!** GitHub Actions will:
- ✅ Lint your code
- ✅ Build Next.js app
- ✅ Build Docker image
- ✅ Push to Docker Hub

---

## 📊 Check Build Status

### Option 1: GitHub Actions

Go to: https://github.com/VNH-TMS/tms-client/actions

You'll see:
- 🟠 Yellow = Building...
- ✅ Green = Done!
- ❌ Red = Failed

Click to see logs.

### Option 2: Docker Hub

Go to: https://hub.docker.com/r/YOUR-USERNAME/tms-client

You'll see your image tags:
- `develop` - Latest from develop branch
- `latest` - Latest from main branch
- `<commit-sha>` - Specific commits

---

## 📋 Files Created

```
tms-client/
├─ .github/
│  └─ workflows/
│     └─ client-ci.yml           ← Automatic builds
├─ .eslintrc.json               ← Code linting
├─ .prettierrc.json             ← Code formatting
├─ .prettierignore
├─ Dockerfile                   ← Docker image
├─ docker-compose.yml           ← Local testing
├─ package.json                 ← Dependencies
├─ README.md                    ← Quick start
├─ SETUP.md                     ← Detailed setup
├─ CI-CD.md                     ← This CI/CD guide
├─ DEVELOPMENT-WORKFLOW.md      ← Development guide
└─ IMPLEMENTATION.md            ← Implementation details
```

---

## 🧪 Test Your Setup

### Test 1: Make a Commit

```bash
echo "test" > test.txt
git add test.txt
git commit -m "test: ci-cd workflow"
git push origin develop
```

### Test 2: Watch it Build

Go to GitHub Actions tab and watch the green checkmark appear.

### Test 3: Pull the Image

```bash
docker pull YOUR-USERNAME/tms-client:develop
docker run -p 3000:3000 YOUR-USERNAME/tms-client:develop
```

Visit: http://localhost:3000

---

## 📖 Learn More

| Document | Topic |
|----------|-------|
| [CI-CD.md](CI-CD.md) | Complete CI/CD setup |
| [DEVELOPMENT-WORKFLOW.md](DEVELOPMENT-WORKFLOW.md) | How to push code |
| [SETUP.md](SETUP.md) | Local development |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Code details |

---

## ❌ If Something Goes Wrong

**Workflow failed?**
1. Go to GitHub Actions
2. Click the failed workflow
3. Read the error message
4. Fix and push again

**Docker login failed?**
1. Check GitHub Secrets (Settings → Secrets)
2. Verify username and token are correct
3. Regenerate token on Docker Hub
4. Update GitHub Secret
5. Push code again

**Image not on Docker Hub?**
1. Check GitHub workflow shows green ✅
2. Go to Docker Hub and refresh
3. Check "Tags" tab for your image

---

## 🎯 Typical Workflow

```bash
# 1. Make changes
code app/page.tsx

# 2. Test locally
npm run dev
# Check: http://localhost:3000

# 3. Lint and build
npm run lint --fix
npm run build

# 4. Commit
git add .
git commit -m "feat: add new feature"

# 5. Push
git push origin develop
# GitHub Actions takes it from here! ✅
```

---

## 📚 Technology Stack

- **Frontend**: Next.js 14 + TypeScript + CSS Modules
- **Package Manager**: npm
- **Linting**: ESLint + Next.js config
- **Formatting**: Prettier
- **Containerization**: Docker + multi-stage build
- **CI/CD**: GitHub Actions
- **Registry**: Docker Hub
- **Deployment**: Docker Compose (local) / Watchtower (server)

---

## 🔐 Security Notes

- ✅ Secrets stored in GitHub (never in code)
- ✅ Docker tokens regenerated annually
- ✅ Environment variables in `.env.example` (template only)
- ✅ No credentials in Git history
- ✅ Images scanned on Docker Hub

---

## 📞 Support

- **Setup issues?** See [CI-CD.md](CI-CD.md)
- **Development questions?** See [DEVELOPMENT-WORKFLOW.md](DEVELOPMENT-WORKFLOW.md)
- **Code issues?** See [SETUP.md](SETUP.md)
- **Deployment?** See [IMPLEMENTATION.md](IMPLEMENTATION.md)

---

**Version**: 1.0.0  
**Time to Setup**: ~5 minutes  
**Time to First Build**: ~3 minutes  
**Status**: ✅ Ready to Go
