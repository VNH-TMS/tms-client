---
title: TMS Client - Development & Deployment Workflow
doc-type: Developer Guide
author: TMS Development Team
status: Active
version: 1.0
last-updated: 2026-04-18
classification: Internal - Development
---

# 🚀 Development & Deployment Workflow

Complete guide for developers to push code and watch it automatically build and deploy via CI/CD.

---

## 📋 Prerequisites

Before starting, ensure:

1. ✅ Git installed and configured
2. ✅ GitHub repository cloned locally
3. ✅ GitHub Secrets configured (see [CI-CD.md](CI-CD.md))
4. ✅ Docker Hub account created
5. ✅ Node.js 18+ installed
6. ✅ npm installed

---

## 🔄 Development Workflow

### Step 1: Create Feature Branch

```bash
# Clone repository (if not already done)
git clone https://github.com/VNH-TMS/tms-client.git
cd tms-client

# Create feature branch
git checkout -b feature/my-feature
# or
git checkout -b bugfix/my-bug
```

### Step 2: Make Changes

```bash
# Edit files
nano app/page.tsx
# or open in editor
code .

# Install dependencies (if new packages added)
npm install new-package

# Run locally to test
npm run dev
# Visit http://localhost:3000
```

### Step 3: Lint and Build Locally

```bash
# Format code
npm run format

# Check types
npm run type-check

# Lint code
npm run lint

# Build locally (simulate CI)
npm run build
```

### Step 4: Commit Changes

```bash
# Stage changes
git add .

# Commit with clear message (follow conventional commits)
git commit -m "feat: add user profile page"
git commit -m "fix: correct gateway health check"
git commit -m "refactor: improve component structure"
git commit -m "docs: update setup instructions"

# View commits
git log --oneline -5
```

### Step 5: Push to Repository

```bash
# Push to develop branch (daily development)
git push origin feature/my-feature

# Create Pull Request on GitHub
# 1. Go to https://github.com/VNH-TMS/tms-client
# 2. Click "Pull requests"
# 3. Click "New pull request"
# 4. Select: base=develop, compare=feature/my-feature
# 5. Write description
# 6. Click "Create pull request"

# Wait for CI/CD checks to pass
# Then merge via GitHub UI
```

### Step 6: Push to Main (Releases)

```bash
# Only after PR is merged and tested in develop
git checkout main
git pull origin main

# Merge develop into main
git merge develop

# OR: Create release via GitHub
# 1. Go to Releases
# 2. Click "Draft a new release"
# 3. Tag: v1.0.0
# 4. Title: Version 1.0.0
# 5. Click "Publish release"

# Push tags
git push origin main --tags
```

---

## 🔄 CI/CD Pipeline Flow

### What Happens When You Push

```
1. git push origin develop
        ↓
2. GitHub receives push
        ↓
3. GitHub Actions triggers workflow
   (.github/workflows/client-ci.yml)
        ↓
4. Jobs start in parallel:
   - Setup Node.js 24
   - Install npm cache
        ↓
5. Build steps run sequentially:
   - Checkout code
   - Install dependencies
   - Lint code
   - Type check
   - Build Next.js app
   - Build Docker image
        ↓
6. If build succeeds:
   - Login to Docker Hub
   - Push image with tags:
     * <username>/tms-client:develop
     * <username>/tms-client:<commit-sha>
        ↓
7. Image available on Docker Hub
   Ready for server deployment!
```

---

## 🐳 Docker Images Generated

### For `develop` Branch

When you push to `develop`:

```
Image 1: <username>/tms-client:develop
  ↑ Always latest from develop branch
  ↑ Use for development/testing environment
  ↑ Gets overwritten with each new push

Image 2: <username>/tms-client:<commit-sha>
  ↑ Immutable tag (first 7 chars of commit hash)
  ↑ Points to exact commit
  ↑ Never overwritten
```

### For `main` Branch

When you push to `main`:

```
Image 1: <username>/tms-client:latest
  ↑ Always latest from main branch
  ↑ Use for production environment
  ↑ Gets overwritten with each new push

Image 2: <username>/tms-client:<commit-sha>
  ↑ Immutable tag (first 7 chars of commit hash)
  ↑ Points to exact commit
  ↑ Never overwritten
```

---

## ✅ Verify Build Success

### Option 1: GitHub Actions Tab

```
1. Push code: git push origin develop
2. Go to: https://github.com/VNH-TMS/tms-client
3. Click "Actions" tab
4. See workflow running:
   - 🟠 Yellow = Building...
   - ✅ Green = Success!
   - ❌ Red = Failed
```

### Option 2: Docker Hub

```
1. Go to: https://hub.docker.com/r/<username>/tms-client
2. Click "Tags" tab
3. Check for latest tag:
   - develop (for develop branch push)
   - latest (for main branch push)
   - <commit-sha> (immutable)
```

### Option 3: Pull and Test

```bash
# Pull the built image
docker pull <username>/tms-client:develop

# Run it locally
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001 \
  <username>/tms-client:develop

# Test in browser
curl http://localhost:3000
# Should get HTML response
```

---

## 🔄 Branch Naming Convention

Follow these patterns:

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feature/*` | `feature/user-profile` |
| Bug Fix | `bugfix/*` | `bugfix/gateway-timeout` |
| Refactor | `refactor/*` | `refactor/api-structure` |
| Hotfix | `hotfix/*` | `hotfix/critical-bug` |
| Docs | `docs/*` | `docs/setup-guide` |

---

## 💬 Commit Message Convention

Use conventional commits:

```
feat:     New feature (feature/*)
fix:      Bug fix (bugfix/*)
refactor: Code refactoring (refactor/*)
docs:     Documentation changes (docs/*)
test:     Test additions/changes
chore:    Build, deps, configs
ci:       CI/CD changes
perf:     Performance improvement
```

**Examples**:
```bash
git commit -m "feat: add task filtering"
git commit -m "fix: correct health check response"
git commit -m "refactor: simplify api calls"
git commit -m "docs: update setup instructions"
git commit -m "chore: update dependencies"
```

---

## 📊 Status Checks

### Required Checks in CI/CD

The workflow checks:

- ✅ **Lint**: Code style (ESLint)
- ✅ **Type Check**: TypeScript types
- ✅ **Build**: Next.js build succeeds
- ✅ **Docker Build**: Docker image builds
- ✅ **Docker Push**: Image pushes to Docker Hub (on main/develop)

### Pull Request Checks

Before merging PR:

```
✅ All checks passed
✅ Code review approved
✅ No conflicts with base branch
✅ Build successful
```

---

## ❌ Troubleshooting

### Issue: Workflow Failed

**Check workflow logs**:
```
1. Go to GitHub Actions
2. Click failed workflow
3. Expand "Build Docker image" step
4. Read error message
```

**Common fixes**:
```bash
# ESLint errors?
npm run lint:fix

# TypeScript errors?
npm run type-check

# Build errors?
npm run build

# Push again after fixes
git add .
git commit -m "fix: resolve linting issues"
git push origin feature/my-feature
```

### Issue: Slow Builds

**Optimize**:
```bash
# Clear npm cache
npm cache clean --force

# Use npm ci instead of install
npm ci

# Check node_modules size
du -sh node_modules/

# Remove unused dependencies
npm prune
```

### Issue: Docker Hub Authentication Failed

**Fix**:
```
1. Check GitHub Secrets are correct
2. Regenerate Docker Hub token
3. Update GitHub secret with new token
4. Try push again
```

---

## 🚀 Deploying to Production Server

After image is built and on Docker Hub:

### On Ubuntu Server (192.168.21.129)

```bash
# SSH into server
ssh haivinh557@192.168.21.129

# Navigate to deployment directory
cd ~/tms-deploy

# Update docker-compose.yml
sudo nano docker-compose.yml

# Change image line:
# From: image: <username>/tms-client:develop
# To:   image: <username>/tms-client:latest

# Pull latest image
sudo docker-compose pull tms-client

# Restart service
sudo docker-compose up -d tms-client

# Verify it's running
sudo docker-compose ps tms-client

# Check logs
sudo docker-compose logs tms-client --tail=20
```

### Watchtower Auto-Deploy (Optional)

If Watchtower is running, it automatically:

```
1. Watches Docker Hub for new images
2. Detects `latest` tag update
3. Pulls new image
4. Restarts container
5. No manual intervention needed!
```

---

## 📋 Development Checklist

Before pushing code:

- [ ] Feature code complete
- [ ] Code follows convention commits
- [ ] `npm run format` passed
- [ ] `npm run lint` passed (no errors)
- [ ] `npm run type-check` passed
- [ ] `npm run build` successful
- [ ] Tested locally: `npm run dev`
- [ ] No console errors in browser
- [ ] README updated if needed
- [ ] Commit message is clear and descriptive
- [ ] Ready to push!

---

## 📚 Related Documentation

- [TMS Client Setup](SETUP.md)
- [CI/CD Configuration](CI-CD.md)
- [Implementation Details](IMPLEMENTATION.md)
- [TMS Repository Architecture](../../TMS-DOCUMENTATION/architecture/foundation/TMS-Repository-Architecture.md)
- [TMS Branching Strategy](../../TMS-DOCUMENTATION/governance/policies/TMS-Branching-Strategy.md)

---

## 🎯 Workflow Summary

```
┌─────────────────────────────────────────┐
│ 1. Make changes locally                 │
│    - Edit files                         │
│    - Test: npm run dev                  │
└────────────────┬────────────────────────┘

┌─────────────────────────────────────────┐
│ 2. Verify quality                       │
│    - npm run format                     │
│    - npm run lint                       │
│    - npm run type-check                 │
│    - npm run build                      │
└────────────────┬────────────────────────┘

┌─────────────────────────────────────────┐
│ 3. Commit and push                      │
│    - git add .                          │
│    - git commit -m "msg"                │
│    - git push origin branch             │
└────────────────┬────────────────────────┘

┌─────────────────────────────────────────┐
│ 4. GitHub Actions runs                  │
│    - Lints code                         │
│    - Builds Next.js app                 │
│    - Builds Docker image                │
│    - Pushes to Docker Hub               │
└────────────────┬────────────────────────┘

┌─────────────────────────────────────────┐
│ 5. Docker Hub has new image             │
│    - develop: <username>/tms-client     │
│    - latest: <username>/tms-client      │
│    - Ready for deployment!              │
└─────────────────────────────────────────┘
```

---

**Version**: 1.0.0  
**Created**: April 18, 2026  
**Status**: ✅ Ready for Development  
**Type**: Developer Workflow Guide
