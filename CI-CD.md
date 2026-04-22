---
title: TMS Client CI/CD Pipeline - GitHub Actions Setup
doc-type: DevOps / CI-CD
author: TMS DevOps Team
status: Active
version: 1.0
last-updated: 2026-04-18
classification: Internal - DevOps / Deployment
---

# 🚀 TMS Client CI/CD Pipeline - GitHub Actions Setup

Complete setup guide for automatic Docker image building and pushing to Docker Hub using GitHub Actions.

---

## 📋 Overview

When you push code to the `tms-client` repository:

```
git push origin develop
        ↓
GitHub detects push
        ↓
GitHub Actions workflow triggers
        ↓
Build Next.js application
        ↓
Build Docker image
        ↓
Push to Docker Hub
        ↓
Image available for deployment
```

---

## 🔑 Prerequisites

1. **GitHub Repository**: `VNH-TMS/tms-client`
2. **Docker Hub Account**: Create at https://hub.docker.com
3. **Docker Hub Credentials**: Access token or password

---

## ⚙️ Step 1: Create Docker Hub Access Token

### Get Docker Hub Credentials

1. Go to https://hub.docker.com/account/security
2. Click **"New Access Token"**
3. Enter name: `TMS-CI-Token`
4. Set permissions: **Read, Write, Delete**
5. Click **"Generate"**
6. Copy the token (you won't see it again!)

**Alternative**: Use Docker Hub password (not recommended for security)

---

## 🔐 Step 2: Add GitHub Secrets

### Add DOCKER_USERNAME Secret

1. Go to GitHub repository: https://github.com/VNH-TMS/tms-client
2. **Settings** → **Secrets and variables** → **Actions**
3. Click **"New repository secret"**
4. **Name**: `DOCKER_USERNAME`
5. **Value**: Your Docker Hub username
6. Click **"Add secret"**

### Add DOCKER_PASSWORD Secret

1. Click **"New repository secret"** again
2. **Name**: `DOCKER_PASSWORD`
3. **Value**: Docker Hub access token (from Step 1)
4. Click **"Add secret"**

**Verification**:
```
✅ DOCKER_USERNAME (hidden)
✅ DOCKER_PASSWORD (hidden)
```

---

## 📁 Step 3: Verify Workflow File

The CI/CD workflow is already in place:

```
tms-client/
└─ .github/
   └─ workflows/
      └─ client-ci.yml        # ← Workflow definition
```

**File location**: `.github/workflows/client-ci.yml`

---

## 🔄 Step 4: Push Code and Watch It Build

### Push to `develop` Branch

```bash
cd tms-client

# Make a change
echo "# Updated" >> README.md

# Commit and push
git add .
git commit -m "chore: update readme"
git push origin develop
```

### Watch the Build

1. Go to GitHub: https://github.com/VNH-TMS/tms-client
2. Click **"Actions"** tab
3. See the workflow running:
   - 🟠 Yellow = Building
   - ✅ Green = Success
   - ❌ Red = Failed

---

## 📊 Workflow Details

### Triggers

| Branch | Tag Created | Image Tag |
|--------|-------------|-----------|
| `develop` | Automatic | `develop` |
| `main` | Automatic | `latest` |
| Pull Request | No | No push |

### Build Steps

```yaml
1. Checkout code               (5 sec)
2. Setup Node.js 24            (10 sec)
3. Install dependencies        (30 sec)
4. Lint code                   (10 sec)
5. Build Next.js app           (60 sec)
6. Build Docker image          (20 sec)
7. Login to Docker Hub         (3 sec)
8. Push image to registry      (30 sec)
---
Total time: ~3-5 minutes
```

### Output Images

After successful build, images available on Docker Hub:

**For `develop` branch**:
```
docker.io/<username>/tms-client:develop
docker.io/<username>/tms-client:<commit-sha>
```

**For `main` branch**:
```
docker.io/<username>/tms-client:latest
docker.io/<username>/tms-client:<commit-sha>
```

---

## 🧪 Test the Workflow

### Option 1: Make a Test Commit

```bash
cd tms-client
echo "test" > test.txt
git add test.txt
git commit -m "test: ci-cd workflow"
git push origin develop
```

### Option 2: Check Docker Hub

After workflow succeeds:

```bash
# Login to Docker
docker login

# Pull the image
docker pull <username>/tms-client:develop

# Run it
docker run -p 3000:3000 <username>/tms-client:develop
```

---

## 📋 Workflow File Breakdown

### Environment Variables

```yaml
REGISTRY: docker.io
IMAGE_NAME: ${{ secrets.DOCKER_USERNAME }}/tms-client
```

### Triggers

```yaml
on:
  push:
    branches: [main, develop]      # Trigger on push
  pull_request:
    branches: [main, develop]      # No push on PR
```

### Key Steps

**1. Build Next.js**
```yaml
- name: Build Next.js application
  run: npm run build
  env:
    NEXT_PUBLIC_GATEWAY_URL: http://localhost:3001
    # ... other vars
```

**2. Determine Tag**
```yaml
- name: Set Docker image tag
  id: docker-tag
  run: |
    if [[ "${{ github.ref }}" == "refs/heads/main" ]]; then
      echo "tag=latest" >> $GITHUB_OUTPUT
    else
      echo "tag=develop" >> $GITHUB_OUTPUT
    fi
```

**3. Build & Push Docker Image**
```yaml
- name: Build Docker image
  run: |
    docker build -t $IMAGE:$TAG .

- name: Push image to Docker Hub
  run: |
    docker push $IMAGE:$TAG
```

---

## ✅ Verification Checklist

- [ ] GitHub Secrets added: `DOCKER_USERNAME` and `DOCKER_PASSWORD`
- [ ] Workflow file exists: `.github/workflows/client-ci.yml`
- [ ] Made test commit and pushed to `develop`
- [ ] GitHub Actions workflow completed successfully (green checkmark)
- [ ] Docker Hub image available: `<username>/tms-client:develop`
- [ ] Can pull image: `docker pull <username>/tms-client:develop`
- [ ] Can run image: `docker run -p 3000:3000 <username>/tms-client:develop`

---

## 🐳 Using the Built Image

### Pull from Docker Hub

```bash
docker pull <username>/tms-client:develop
```

### Run Locally

```bash
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001 \
  <username>/tms-client:develop
```

### Deploy to Ubuntu Server

```bash
# On Ubuntu 22.04 (192.168.21.129)
ssh haivinh557@192.168.21.129

cd ~/tms-deploy

# Update docker-compose.yml with new image
nano docker-compose.yml
# Change: image: <username>/tms-client:develop

# Pull and restart
docker-compose pull tms-client
docker-compose up -d tms-client
```

---

## ❌ Troubleshooting

### Issue: Workflow Failed

**Check logs**:
1. Go to GitHub → Actions
2. Click failed workflow
3. Expand failed step
4. Read error message

**Common causes**:
- `npm ci` failed → Missing dependencies
- `npm run build` failed → TypeScript error
- `docker login` failed → Wrong credentials
- `docker push` failed → No permission on Docker Hub

### Issue: Docker Login Failed

**Solution**:
1. Re-verify `DOCKER_USERNAME` and `DOCKER_PASSWORD` secrets
2. Test locally: `docker login -u <username>`
3. Regenerate Docker Hub access token
4. Update GitHub secret with new token

### Issue: Image Not on Docker Hub

**Check**:
1. GitHub workflow shows green ✅
2. Docker Hub page: https://hub.docker.com/r/<username>/tms-client
3. Tags tab: Should show `develop` tag

---

## 📈 Monitoring

### Check Workflow Status

```
https://github.com/VNH-TMS/tms-client/actions
```

### View Build Logs

```
1. Click workflow name
2. Click build job
3. Expand "Build Docker image" step
4. See full output
```

### Monitor Docker Hub

```
https://hub.docker.com/r/<username>/tms-client
```

Check:
- Tags created
- Image size
- Push history

---

## 🔄 Workflow Files

### Location

```
tms-client/
└─ .github/
   └─ workflows/
      ├─ client-ci.yml     # TMS Client pipeline
      └─ (future)          # Other workflows
```

### Repository Structure After Setup

```
tms-client/
├─ .github/
│  └─ workflows/
│     └─ client-ci.yml            # ← CI/CD Workflow
├─ .dockerignore
├─ .gitignore
├─ app/
├─ Dockerfile
├─ docker-compose.yml
├─ package.json
├─ next.config.js
├─ tsconfig.json
├─ README.md
├─ SETUP.md
├─ IMPLEMENTATION.md
└─ CI-CD.md                        # ← This file
```

---

## 📚 Related Guides

- [TMS Client Setup Guide](SETUP.md)
- [TMS Client Implementation](IMPLEMENTATION.md)
- [TMS CI/CD Complete Setup](../../TMS-DOCUMENTATION/guides/CI-CD-COMPLETE-SETUP.md)
- [TMS Deployment Guide](../../TMS-DOCUMENTATION/guides/DEPLOYMENT-CLOUDFLARE-GUIDE.md)

---

## 🎯 Next Steps

1. ✅ **Setup GitHub Secrets** (This guide)
2. ✅ **Test CI/CD pipeline** (Push test commit)
3. 📋 **Verify Docker Hub image** (Check pull works)
4. 🚀 **Deploy to Ubuntu server** (See deployment guide)
5. 🔄 **Setup Watchtower** (Auto-pull updates)

---

## 💡 Tips

### Speed Up Builds

- Use `npm ci` instead of `npm install` (faster)
- Cache npm dependencies (already configured)
- Use Docker BuildKit: `export DOCKER_BUILDKIT=1`

### Security

- Never commit secrets to Git
- Use GitHub Secrets for sensitive data
- Rotate Docker Hub tokens regularly
- Use read-only tokens when possible

### Optimization

- Multi-stage Docker build (already in Dockerfile)
- Minimize image size (<500MB)
- Use alpine base images when possible
- Cache npm layers in Docker

---

**Version**: 1.0.0  
**Created**: April 18, 2026  
**Status**: ✅ Ready for Use  
**Type**: GitHub Actions CI/CD Pipeline
