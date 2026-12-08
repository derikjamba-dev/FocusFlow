-- Pause/resume support
ALTER TABLE "focus_sessions"
  ADD COLUMN "lastResumedAt" TIMESTAMP(3),
  ADD COLUMN "pausedAt" TIMESTAMP(3),
  ADD COLUMN "accumulatedSeconds" INTEGER NOT NULL DEFAULT 0;

-- Fast lookup of the single open session
CREATE INDEX "focus_sessions_endedAt_idx" ON "focus_sessions"("endedAt");

-- Close any duplicate orphaned sessions, keeping the most recent one
UPDATE "focus_sessions"
SET "endedAt" = NOW(), "completed" = false
WHERE "endedAt" IS NULL
  AND "id" <> (
    SELECT "id"
    FROM "focus_sessions"
    WHERE "endedAt" IS NULL
    ORDER BY "startedAt" DESC
    LIMIT 1
  );

-- Enforce at most one open session at a time (single-user model)
CREATE UNIQUE INDEX "focus_sessions_single_active_idx"
  ON "focus_sessions" ((true))
  WHERE "endedAt" IS NULL;
