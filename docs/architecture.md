# Architecture Overview

FocusFlow is a monorepo with three applications and shared packages.

```
apps/
  api/      Express + TypeScript API, Prisma, PostgreSQL, Redis
  web/      Next.js 14 (App Router) client
  mobile/   Expo / React Native client (Android focus blocking)
packages/
  types/    Shared Zod contracts and inferred domain types (tasks, sessions, stats)
  utils/    Shared formatting helpers
  ui/       Shared UI components
```

## API

- `modules/tasks` — CRUD and soft delete (`DELETED` is never listed).
- `modules/sessions` — focus timer lifecycle: start, pause, resume and
  complete. A session stores only **actually focused seconds**; paused time is
  excluded. At most one open session exists (enforced by a partial unique
  index), and orphans older than `SESSION_MAX_HOURS` (default 6h) are
  auto-closed.
- `modules/stats` — derives daily/weekly/monthly summaries on read from
  `tasks` (`completedAt`) and `focus_sessions` (`endedAt`). `DailyStat` is a
  materialized cache refreshed from those tables, not the source of truth.

All "day" calculations use **local time** (`shared/utils/date.ts`), never UTC
day boundaries, so streaks and analytics do not break around midnight.

### Caching

- Entity caches use prefixed keys (`tasks:*`, `sessions:*`, `stats:*`).
- Invalidation uses `SCAN` + `UNLINK` (never blocking `KEYS`).
- Writes invalidate their own prefix and the whole `stats:*` namespace.

### Shared contracts

`@focusflow/types` is the single source of truth for request/response shapes.

- API validators import the Zod schemas directly.
- Web and mobile import the inferred types.
- The package compiles to `dist` before workspace checks/builds
  (`npm run build:types`, also wired into `dev`, `type-check`, `test` and
  `build`). The API Docker image copies `packages/types/dist` so the runtime
  import resolves.

### Security

- CORS allowlist from `CORS_ORIGINS` (fallback: local dev origins).
- Rate limiting on tasks, sessions and stats.
- `trust proxy` enabled for deployment behind a reverse proxy.
- `/metrics` can be protected with `METRICS_TOKEN`.

## Web

- `lib/api/*` contains typed API clients.
- `lib/hooks/*` normalizes API envelopes into page-friendly shapes and owns
  React Query invalidation.
- `store/app-store.ts` persists the active session and an **absolute**
  `endsAt`, so the timer survives reloads and does not drift in background
  tabs.

## Mobile

- Mirrors the web features and adds Android app blocking.
- The timer also uses an absolute end timestamp and the same pause/resume API.

## Authentication

Not implemented yet. The current model is single-user/local. See
`docs/RELATORIO_MELHORIAS.md` (section 2.3) for the multi-user plan.
