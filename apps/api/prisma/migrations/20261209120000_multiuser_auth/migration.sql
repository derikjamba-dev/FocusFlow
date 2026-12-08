-- Multiuser authentication.
--
-- Existing single-user data is attached to a disabled "legacy" account. The
-- first registration that presents the bootstrap token takes over that account
-- (email/password/name are updated in place), keeping every existing row.

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- passwordHash '!' can never match a bcrypt comparison, so this account cannot
-- be logged into until the bootstrap registration claims it.
INSERT INTO "users" ("id", "email", "passwordHash", "name", "tokenVersion", "createdAt", "updatedAt")
VALUES (
    'legacyuser000000000000001',
    'legacy@focusflow.invalid',
    '!',
    'Legacy workspace',
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

-- ============================================
-- TASKS
-- ============================================
ALTER TABLE "tasks" ADD COLUMN "userId" TEXT;
UPDATE "tasks" SET "userId" = 'legacyuser000000000000001' WHERE "userId" IS NULL;
ALTER TABLE "tasks" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "tasks_userId_idx" ON "tasks"("userId");
CREATE INDEX "tasks_userId_status_createdAt_idx" ON "tasks"("userId", "status", "createdAt");

-- ============================================
-- PROJECTS
-- ============================================
ALTER TABLE "projects" ADD COLUMN "userId" TEXT;
UPDATE "projects" SET "userId" = 'legacyuser000000000000001' WHERE "userId" IS NULL;
ALTER TABLE "projects" ALTER COLUMN "userId" SET NOT NULL;
DROP INDEX "projects_name_key";
CREATE UNIQUE INDEX "projects_userId_name_key" ON "projects"("userId", "name");
CREATE INDEX "projects_userId_idx" ON "projects"("userId");
ALTER TABLE "projects" ADD CONSTRAINT "projects_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================
-- FOCUS SESSIONS
-- ============================================
ALTER TABLE "focus_sessions" ADD COLUMN "userId" TEXT;
UPDATE "focus_sessions" SET "userId" = 'legacyuser000000000000001' WHERE "userId" IS NULL;
ALTER TABLE "focus_sessions" ALTER COLUMN "userId" SET NOT NULL;
CREATE INDEX "focus_sessions_userId_idx" ON "focus_sessions"("userId");
CREATE INDEX "focus_sessions_userId_endedAt_idx" ON "focus_sessions"("userId", "endedAt");
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================
-- DAILY STATS
-- ============================================
ALTER TABLE "daily_stats" ADD COLUMN "userId" TEXT;
UPDATE "daily_stats" SET "userId" = 'legacyuser000000000000001' WHERE "userId" IS NULL;
ALTER TABLE "daily_stats" ALTER COLUMN "userId" SET NOT NULL;
DROP INDEX "daily_stats_date_key";
CREATE UNIQUE INDEX "daily_stats_userId_date_key" ON "daily_stats"("userId", "date");
CREATE INDEX "daily_stats_userId_date_idx" ON "daily_stats"("userId", "date");
ALTER TABLE "daily_stats" ADD CONSTRAINT "daily_stats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================
-- IDEMPOTENCY
-- ============================================
ALTER TABLE "idempotency_keys" ADD COLUMN "userId" TEXT;
UPDATE "idempotency_keys" SET "userId" = 'legacyuser000000000000001' WHERE "userId" IS NULL;
ALTER TABLE "idempotency_keys" ALTER COLUMN "userId" SET NOT NULL;
CREATE INDEX "idempotency_keys_userId_idx" ON "idempotency_keys"("userId");
