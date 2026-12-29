# tms-client

User-facing web application and Backend-for-Frontend (BFF) for **VNH-TMS**, built with **Next.js 14 (App Router)**, **React**, and **TypeScript**.

## Key Features

- **3-Tier Task Management & Kanban:** Project → Shared Task → Personal Task hierarchy with drag-and-drop Kanban (mobile touch delay tuning), `?slim=1` lightweight board loading, and evidence attachments.
- **Bulk Excel Import:** 7-column template preview, validation errors per row, UTC normalization, and automatic group/task creation via `tms-task`.
- **Real-time Chat & Voice Messages:** Group and 1-1 direct messages over Socket.IO with unread count badges per tab (`Group` / `Personal`), `@username` mention autocomplete, per-room mute durations (`1h | 8h | 24h | forever | off`), encrypted image/document uploads (up to `25 MB` with client-side HD compression for large iPhone HEIF photos), and inline voice message recording/playback.
- **Mobile PWA & Web Push:** Installable on iOS 16.4+ ("Add to Home Screen"), Android, and desktop with `manifest.json`, `sw.js`, VAPID Web Push toggle, deep-linking (`?roomId=`), and logout unsubscribe / login rebind protection.
- **Auth & Theme:** Keycloak OIDC integration (24h sessions), clean editorial login page, Light/Dark mode, and VI/EN localization.

## Tech Stack

- Next.js `14.2.35` (App Router + Server Route Handlers as BFF)
- React, TypeScript, Tailwind CSS
- Socket.IO Client, Web Push API / Service Worker

## Local Development

```bash
cp .env.example .env.local   # Configure local URLs & Keycloak client
pnpm install
pnpm dev                     # Runs on http://localhost:3000
```

## Build & Verify

```bash
pnpm build
```

## CI/CD

GitHub Actions builds and pushes the Docker image to Docker Hub on pushes to `develop` and `main` (pull requests checked on `main` only, with `concurrency` enabled to avoid duplicate runs).
