# tms-client

[![Next.js](https://img.shields.io/badge/Next.js-14.2.35-000000?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-iOS%2016.4%2B%20%7C%20Web%20Push-5A0FC8)](#mobile-pwa--web-push)
[![Auth](https://img.shields.io/badge/Auth-Keycloak%2026%20OIDC-4D4D4D)](#architecture)

User-facing web application and Backend-for-Frontend (BFF) for **VNH-TMS** — a distributed task management, Kanban, and real-time collaboration platform.

---

## Architecture

```mermaid
flowchart LR
    B["Browser / iOS PWA"] --> CL["tms-client (:3000)\nNext.js 14 App Router + BFF"]
    CL -->|"OIDC / JWT"| KC["Keycloak 26.6"]
    CL -->|"HTTP (BFF)"| TA["tms-task (:3010)"]
    CL -->|"HTTP (BFF)"| GR["tms-group (:3020)"]
    CL -->|"HTTP + Socket.IO"| CH["tms-chat (:3050)"]
    CL -->|"HTTP + Socket.IO + Push"| NO["tms-notification (:3040)"]
```

## Core Features

| Area | Capabilities |
| :--- | :--- |
| **3-Tier Tasks & Kanban** | Project → Shared Task → Personal Task hierarchy, drag-and-drop board with mobile touch delay tuning (`60ms`), `?slim=1` fast loading, and evidence attachments. |
| **Bulk Excel Import** | 7-column flat template preview, per-row validation errors, UTC date normalization, and automated task/invite creation. |
| **Real-time Chat** | Group & 1-1 direct messages via Socket.IO, per-tab unread badges (`Group` / `Personal`), `@username` mention autocomplete, and per-room mute durations (`1h \| 8h \| 24h \| forever \| off`). |
| **Media & Voice** | Encrypted image/PDF/Word/Excel uploads (max `25 MB`), client-side HD compression for large iPhone HEIF photos (`<canvas>`, max `1920px`), and `MediaRecorder` voice clips (`audio/mp4` / `audio/webm`). |
| **Mobile PWA & Web Push** | Installable on iOS 16.4+, Android, and desktop (`manifest.json`, `sw.js`), VAPID push toggle, deep-linking (`?roomId=`), logout unsubscribe, and login rebind safeguards. |
| **Identity & UX** | Keycloak OIDC SSO (24h sessions), clean split login screen, transparent vector Monogram V branding, Light/Dark mode, and VI/EN localization. |

## Environment Variables

Copy `.env.example` to `.env.local` for local development:

| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_KEYCLOAK_URL` | Keycloak base URL (`http://localhost:8080` in dev) |
| `NEXT_PUBLIC_KEYCLOAK_REALM` | Keycloak realm (`tms`) |
| `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID` | Public OIDC client (`tms-client`) |
| `TASK_SERVICE_URL` | Internal `tms-task` endpoint (`http://localhost:3010`) |
| `GROUP_SERVICE_URL` | Internal `tms-group` endpoint (`http://localhost:3020`) |
| `CHAT_SERVICE_URL` | Internal `tms-chat` endpoint (`http://localhost:3050`) |
| `NOTIFICATION_SERVICE_URL` | Internal `tms-notification` endpoint (`http://localhost:3040`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public VAPID key for Web Push subscription |

## Local Development

```bash
cp .env.example .env.local
pnpm install
pnpm dev      # http://localhost:3000
pnpm build    # Production build check
```

## CI/CD

GitHub Actions builds and pushes Docker images to Docker Hub on pushes to `develop` and `main` (PR checks scoped to `main`, with `concurrency` enabled to prevent duplicate runs). Watchtower rolls out updates from `develop`.
