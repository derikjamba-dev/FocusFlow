# Implementation status — product/UX block

Tracks the work from `docs/RELATORIO_MELHORIAS.md`, section 4.

## 4.1 Global persistent timer — done

- Absolute `endsAt` stored in the persisted Zustand store.
- `TimerEngine` mounts once in the dashboard layout and keeps ticking across
  routes and reloads.
- Sidebar mini player with status, progress, pause/resume/stop.
- End-of-session alarm and Notification API integration (can be disabled in
  Settings).
- Pause now pauses the server session too; resume reuses the same session.

## 4.2 Real sessions — done

- Session linked to a task on web and mobile.
- Optional notes, editable while the session is active and shown in history.
- Completed vs interrupted is explicit.
- Duration comes from server-side accumulated focus time.

## 4.3 Richer tasks — mostly done

- Description, tags, projects and project colours.
- Subtasks (`parentId`), shown inside the parent with inline creation.
- Recurrence (daily/weekly/monthly) that spawns the next occurrence.
- Agenda page grouped by due date.
- Server-side search and project filter.
- Bulk complete/delete.
- Undo after delete (soft delete + restore endpoint).
- Still open: drag & drop manual ordering UI. The API (`POST /tasks/reorder`
  and `sortOrder`) is ready for it.

## 4.4 Useful analytics — done

- Best streak shown separately from the current streak.
- Focus split by task and by project.
- Most productive hours.
- Week-over-week comparison.
- CSV export of sessions.

## 4.5 Settings, i18n and accessibility — partially done

- Settings page: theme (dark/light/system), language (en/pt), default focus
  duration, notification permission/test, CSV export.
- Theme tokens moved to CSS variables so both themes use the same utilities.
- Icon buttons have `aria-label`, visible focus rings and reduced-motion
  support; skip-to-content link and `aria-current` on navigation.
- Still open: translating every page string (today the navigation and Settings
  page react to the language switch; page content is still English).

## 4.6 Mobile — partially done

- Explicit accessibility-service consent dialog before opening system settings.
- Real launcher icons in the blocklist.
- Note/task support in the mobile timer and history.
- Android-only decision documented in `docs/MOBILE_PLATFORM.md`.
- Still open: focus-session scheduling (needs local notifications + background
  scheduling).

## 4.7 Onboarding and continuity — done (offline sync included)

- First-run onboarding card with sample tasks.
- Installable PWA manifest, offline shell service worker and `/offline` page.
- Persistent query cache (localStorage) so the last tasks/sessions render offline.
- Durable offline mutation outbox (tasks, projects, session start/pause/resume/
  complete/notes) replayed on reconnect with per-entry `Idempotency-Key`,
  exponential backoff, ordered replay, duplicate suppression and a status
  indicator with a manual "Sync now" action.
- Offline-created tasks, projects and sessions use client-generated UUIDs, so a
  replay after a lost response is applied at most once.
- CSV export available from Settings.

## Migrations

- `20261208120000_session_note`
- `20261208130000_rich_tasks`
- `20261208140000_idempotency_keys`
