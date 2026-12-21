# Implementation Status — FocusFlow

Tracks what is implemented and what needs improvement.

**Last Updated:** 2026-12-21

---

## Summary

| Feature | Status | Notes |
|---------|--------|-------|
| Authentication | ✅ Implemented | JWT auth, single-user mode |
| Timer (Global Persistent) | ✅ Implemented | Absolute timestamps, background support |
| Sessions | ✅ Implemented | Linked to tasks, pause/resume, notes |
| Tasks | ✅ Implemented | CRUD, subtasks, recurrence, bulk actions, drag & drop ordering (web) |
| Analytics | ✅ Implemented | Streaks, breakdown, CSV export |
| Settings & i18n | ⚠️ Partial | Theme, language switcher; page content English |
| Mobile App Blocking | ⚠️ Partial | Accessibility consent, icons; missing scheduling |
| Offline Sync | ✅ Implemented | Mutation outbox, idempotency keys |
| PWA | ✅ Implemented | Manifest, service worker, offline page |
| Rate Limiting | ✅ Implemented | Auth throttling, API limits |
| Documentation | ✅ Done | This file, API.md, architecture.md |

---

## 4.1 Global Persistent Timer — ✅ Done

- [x] Absolute `endsAt` stored in persisted Zustand store
- [x] `TimerEngine` mounts once in dashboard layout and keeps ticking across routes/reloads
- [x] Sidebar mini player with status, progress, pause/resume/stop
- [x] End-of-session alarm with Notification API integration (toggleable in Settings)
- [x] Pause pauses the server session; resume reuses the same session

---

## 4.2 Real Sessions — ✅ Done

- [x] Session linked to a task on web and mobile
- [x] Optional notes editable while session is active, shown in history
- [x] Completed vs interrupted is explicit (`completed` field)
- [x] Duration from server-side accumulated focus time
- [x] Active session endpoint: `GET /sessions/active`
- [x] Pause/Resume endpoints: `POST /sessions/:id/pause`, `POST /sessions/:id/resume`

---

## 4.3 Richer Tasks — ✅ 95% Done

- [x] Description, tags, projects with colors
- [x] Subtasks (`parentId`) shown inside parent with inline creation
- [x] Recurrence (daily/weekly/monthly) spawns next occurrence
- [x] Agenda page grouped by due date
- [x] Server-side search and project filtering
- [x] Bulk complete/delete (`POST /tasks/bulk`)
- [x] Undo after delete (`POST /tasks/:id/restore`)
- [x] Drag & drop API ready (`POST /tasks/reorder`, `sortOrder` field)
- [x] Drag & drop UI implementation (web Active list: drag handle + keyboard move, optimistic update)

---

## 4.4 Useful Analytics — ✅ Done

- [x] Best streak vs current streak
- [x] Focus split by task and project
- [x] Most productive hours
- [x] Week-over-week comparison
- [x] Monthly breakdown with priority distribution
- [x] CSV export of sessions

---

## 4.5 Settings, i18n and Accessibility — ⚠️ Partial

### Implemented
- [x] Settings page: theme (dark/light/system), language (en/pt), notification permission/test
- [x] Default focus duration setting
- [x] CSV export
- [x] Theme tokens in CSS variables
- [x] Icon buttons with `aria-label`, visible focus rings, reduced-motion support
- [x] Skip-to-content link, `aria-current` on navigation

### Open Issues
- [x] Main dashboard pages translated in Portuguese (EN/PT toggle) — dashboard, tasks, agenda, sessions, analytics, profile, settings, timer, onboarding
- [ ] Validate notification permission UX on real mobile devices after reinstall/permission reset (code persists one-time prompt)

### Audit Findings (Code-Review)

| Priority | Issue | Location | Status |
|----------|-------|----------|--------|
| High | Idempotency middleware ignores query params | `apps/api/src/shared/middleware/idempotency.ts:15` | Fixed |
| High | Cache invalidation key mismatch | `apps/api/src/shared/services/cache.service.ts` | Fixed |
| Medium | Redaction regex misses common keys | `apps/api/src/shared/utils/safe-log.ts` | Fixed |

---

## 4.6 Mobile — ⚠️ Partial

### Implemented
- [x] Explicit accessibility-service consent dialog
- [x] Real launcher icons in the blocklist
- [x] Note/task support in mobile timer and history
- [x] Android-only decision documented in `docs/MOBILE_PLATFORM.md`

### Open
- [ ] Focus-session scheduling (needs local notifications + background scheduling)

---

## 4.7 Onboarding and Continuity — ✅ Done

- [x] First-run onboarding card with sample tasks
- [x] Installable PWA manifest, offline service worker, `/offline` page
- [x] Persistent query cache (localStorage) for offline rendering
- [x] Durable offline mutation outbox with:
  - Per-entry `Idempotency-Key`
  - Exponential backoff retry
  - Ordered replay on reconnect
  - Duplicate suppression
  - Status indicator with manual "Sync now"
- [x] Offline-created entities use client-generated UUIDs
- [x] CSV export in Settings

---

## Critical Bugs Requiring Immediate Attention

| # | Bug | Impact | Status |
|---|-----|--------|--------|
| 1 | Task list rendering bug (Web) | Dashboard shows "No active tasks" | Fixed (hook normalizes API envelope) |
| 2 | Orphan session problem | Sessions stuck open forever | Fixed (`SESSION_MAX_HOURS`, default 6h) |
| 3 | Cache invalidation key mismatch | Stale data, up to 60s delay | Fixed (`sessions:${userId}:*` / `stats:v4:${userId}:*` invalidation) |
| 4 | Idempotency ignores query params | Stale cached responses | Fixed (fingerprint includes query string) |
| 5 | Notification permission requested every time | Bad user experience | Fixed in code (web explicit action; mobile one-time prompt) |
| 6 | Time zone boundary issues | Streak breaks near midnight PT/BR | Fixed (local date keys; date-only parsing) |

---

## Technical Debt / Improvements

### Backend
- [x] Validate main list/query params with Zod (tasks/sessions/projects/stats); keep as regression checklist for new endpoints
- [x] Implement session auto-expiry (6h default, `SESSION_MAX_HOURS`)
- [x] Safe-log redaction hardened (`pwd`/`jwt`/`clientSecret`/`privateKey`/`credential`)
- [ ] Remove build artifacts from git if they reappear (`apps/api/dist`, `.gradle/`, etc.) — currently not tracked
- [ ] Add more integration/E2E tests (API unit/service tests exist; 50 passing)

### Frontend
- [x] Fix task list data normalization
- [x] Implement drag & drop task ordering UI (web)
- [ ] Complete Portuguese translation for all pages
- [x] Sync pause state with server

### Infrastructure
- [x] Docker Compose files exist at `infrastructure/docker/`
- [x] `CONTRIBUTING.md` exists at repository root
- [x] `LICENSE` file exists at repository root
- [x] Fix ESLint configuration / lint errors (root lint passes)
- [x] Remove unused scaffold files (root `App.jsx`, `index.html`, vite.svg) — none tracked/found

---

## Database Migrations

```sql
-- Session note support
ALTER TABLE focus_sessions ADD COLUMN note TEXT;

-- Rich tasks
ALTER TABLE tasks ADD COLUMN description TEXT;
ALTER TABLE tasks ADD COLUMN tags TEXT[];
ALTER TABLE tasks ADD COLUMN sortOrder INT DEFAULT 0;
ALTER TABLE tasks ADD COLUMN recurrence VARCHAR(20) DEFAULT 'NONE';
ALTER TABLE tasks ADD COLUMN completedAt TIMESTAMP;

-- Idempotency keys for offline sync
CREATE TABLE idempotency_keys (
  key VARCHAR PRIMARY KEY,
  userId VARCHAR,
  method VARCHAR,
  path VARCHAR,
  statusCode INT,
  response TEXT,
  createdAt TIMESTAMP DEFAULT now(),
  expiresAt TIMESTAMP
);
```

---

## API Endpoints

All endpoints require authentication **except** `/auth/register` and `/auth/login`.

### Auth
- `POST /auth/register`, `POST /auth/login` - Authentication
- `GET /auth/me`, `PATCH /auth/me`, `POST /auth/change-password` - Profile management

### Tasks
- `GET /tasks` - List with pagination/filtering/s sorting
- `GET /tasks/next` - Get next prioritized task
- `POST /tasks` - Create
- `PATCH /tasks/:id` - Update
- `DELETE /tasks/:id` - Soft delete
- `POST /tasks/:id/complete` - Complete
- `POST /tasks/:id/restore` - Restore
- `POST /tasks/bulk` - Bulk actions
- `POST /tasks/reorder` - Reorder (drag & drop)

### Sessions
- `POST /sessions` - Start
- `GET /sessions/active` - Get active session
- `POST /sessions/:id/pause` - Pause
- `POST /sessions/:id/resume` - Resume
- `POST /sessions/:id/complete` - Complete
- `PATCH /sessions/:id` - Update note

### Stats
- `GET /stats/daily` - Daily stats
- `GET /stats/streak` - Current/best streak
- `GET /stats/weekly` - Weekly summary
- `GET /stats/monthly` - Monthly summary
- `GET /stats/insights` - Advanced insights
- `GET /stats/export` - CSV export of sessions

### User
- `GET /users/me` - Profile
- `PATCH /users/me` - Update
- `DELETE /users/me` - Delete account

---

## Architecture Notes

### Time Handling
- Uses local timezone via `localDateKey()` function, not UTC day boundaries
- Critical for correct streak calculations near midnight PT/BR

### Session Management
- Global session per user (one active at a time)
- Pause accumulates seconds, stops tracking
- Resume reuses same session (doesn't create new)
- Completed flag distinguishes intentional stops vs interruptions

### Offline Sync
- Mutation outbox pattern with client-generated UUIDs
- Idempotency keys prevent duplicate processing
- Exponential backoff with ordered replay

### Cache Strategy
- Redis with prefixed keys (`sessions:<userId>:<sessionId>`)
- SCAN + UNLINK for bulk invalidation
- Rate limit data stored in user-specific keys