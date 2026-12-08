import type { Prisma } from '@prisma/client';
import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import {
  addLocalDays,
  dateFromLocalKey,
  dbDateFromKey,
  dbDateKey,
  localDateKey,
  startOfLocalDay,
} from '@/shared/utils/date';

const STATS_CACHE_PREFIX = 'stats:v2:';

/** Either the global Prisma client or a transaction client. */
type DbClient = Prisma.TransactionClient;

function sum(stats: Array<{ tasksCompleted: number; focusSessions: number; focusMinutes: number }>, key: 'tasksCompleted' | 'focusSessions' | 'focusMinutes') {
  return stats.reduce((acc, s) => acc + s[key], 0);
}

export class StatsService {
  /** Invalidates every derived stats key (daily/weekly/monthly/streak). */
  async invalidateCache(): Promise<void> {
    await cacheService.invalidatePattern('stats:*');
  }

  async getDailyStats(date?: string) {
    const dateKey = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localDateKey();
    const cacheKey = `${STATS_CACHE_PREFIX}daily:${dateKey}`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const stats = await prisma.dailyStat.upsert({
      where: {
        date: dbDateFromKey(dateKey),
      },
      update: {},
      create: {
        date: dbDateFromKey(dateKey),
        tasksCompleted: 0,
        focusSessions: 0,
        focusMinutes: 0,
        streakCount: 0,
      },
    });

    await cacheService.set(cacheKey, stats, 300);

    return stats;
  }

  /**
   * Current streak = consecutive days ending today (or yesterday, so the
   * streak is not shown as broken before today's first completion).
   * Best streak is the longest consecutive run ever recorded.
   */
  async getStreak(): Promise<{ streak: number; bestStreak: number }> {
    const cacheKey = `${STATS_CACHE_PREFIX}streak`;
    const cached = await cacheService.get<{ streak: number; bestStreak: number }>(cacheKey);
    if (cached && typeof cached === 'object' && typeof cached.streak === 'number') {
      return cached;
    }

    const rows = await prisma.dailyStat.findMany({
      where: { tasksCompleted: { gt: 0 } },
      orderBy: { date: 'asc' },
      select: { date: true },
    });

    const keys = rows.map((row) => dbDateKey(row.date));
    const keySet = new Set(keys);

    // Current streak
    let streak = 0;
    let cursor = startOfLocalDay();
    if (!keySet.has(localDateKey(cursor))) {
      cursor = addLocalDays(cursor, -1);
    }
    while (keySet.has(localDateKey(cursor)) && streak < 3660) {
      streak++;
      cursor = addLocalDays(cursor, -1);
    }

    // Best streak (computed from the DATE keys, avoiding timezone shifts)
    let bestStreak = 0;
    let run = 0;
    let previousKey: string | null = null;
    for (const key of keys) {
      if (previousKey) {
        const expected = localDateKey(addLocalDays(dateFromLocalKey(previousKey), 1));
        run = expected === key ? run + 1 : 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      previousKey = key;
    }

    const result = { streak: Math.max(streak, 0), bestStreak };

    await cacheService.set(cacheKey, result, 300);

    if (streak > 0) {
      await prisma.dailyStat.updateMany({
        where: { date: dbDateFromKey(localDateKey()) },
        data: { streakCount: streak },
      });
    }

    return result;
  }

  private buildDays(
    stats: Array<{
      date: Date;
      tasksCompleted: number;
      focusSessions: number;
      focusMinutes: number;
      streakCount: number;
    }>,
    start: Date,
    numberOfDays: number,
  ) {
    const byKey = new Map(stats.map((s) => [dbDateKey(s.date), s]));
    return Array.from({ length: numberOfDays }, (_, index) => {
      const day = addLocalDays(start, index);
      const key = localDateKey(day);
      const row = byKey.get(key);
      return {
        date: key,
        tasksCompleted: row?.tasksCompleted ?? 0,
        focusSessions: row?.focusSessions ?? 0,
        focusMinutes: row?.focusMinutes ?? 0,
        streakCount: row?.streakCount ?? 0,
      };
    });
  }

  async getWeeklySummary() {
    const cacheKey = `${STATS_CACHE_PREFIX}weekly`;
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const end = startOfLocalDay();
    const start = addLocalDays(end, -6);
    const startKey = localDateKey(start);
    const endKey = localDateKey(end);

    const stats = await prisma.dailyStat.findMany({
      where: {
        date: {
          gte: dbDateFromKey(startKey),
          lte: dbDateFromKey(endKey),
        },
      },
      orderBy: { date: 'asc' },
    });

    const days = this.buildDays(stats, start, 7);
    const totalTasksCompleted = sum(days, 'tasksCompleted');
    const totalFocusSessions = sum(days, 'focusSessions');
    const totalFocusMinutes = sum(days, 'focusMinutes');

    const summary = {
      totalTasksCompleted,
      totalFocusSessions,
      totalSessions: totalFocusSessions,
      totalFocusMinutes,
      totalFocusHours: Math.round((totalFocusMinutes / 60) * 10) / 10,
      averageTasksPerDay: Math.round(totalTasksCompleted / 7),
      averageFocusMinutesPerDay: Math.round(totalFocusMinutes / 7),
      days,
      // Kept for backwards compatibility with the dashboard.
      dailyBreakdown: days,
    };

    await cacheService.set(cacheKey, summary, 300);

    return summary;
  }

  async getMonthlySummary(year?: number, month?: number) {
    const now = new Date();
    const targetYear = year || now.getFullYear();
    const targetMonth = month || now.getMonth() + 1;

    const cacheKey = `${STATS_CACHE_PREFIX}monthly:${targetYear}-${targetMonth}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const startKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
    const nextMonthYear = targetMonth === 12 ? targetYear + 1 : targetYear;
    const nextMonth = targetMonth === 12 ? 1 : targetMonth + 1;
    const endKey = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`;
    const startDate = dateFromLocalKey(startKey);
    const endDate = dateFromLocalKey(endKey);
    const numberOfDays = new Date(targetYear, targetMonth, 0).getDate();

    const [stats, groupedPriorities] = await Promise.all([
      prisma.dailyStat.findMany({
        where: {
          date: {
            gte: dbDateFromKey(startKey),
            lt: dbDateFromKey(endKey),
          },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.task.groupBy({
        by: ['priority'],
        where: {
          status: 'COMPLETED',
          completedAt: {
            gte: startDate,
            lt: endDate,
          },
        },
        _count: { _all: true },
      }),
    ]);

    const days = this.buildDays(stats, startDate, numberOfDays);
    const totalTasksCompleted = sum(days, 'tasksCompleted');
    const totalFocusSessions = sum(days, 'focusSessions');
    const totalFocusMinutes = sum(days, 'focusMinutes');

    const priorityBreakdown = { LOW: 0, MEDIUM: 0, HIGH: 0 } as Record<string, number>;
    for (const group of groupedPriorities) {
      priorityBreakdown[group.priority] = group._count._all;
    }

    const summary = {
      year: targetYear,
      month: targetMonth,
      totalTasksCompleted,
      totalFocusSessions,
      totalSessions: totalFocusSessions,
      totalFocusMinutes,
      totalFocusHours: Math.round((totalFocusMinutes / 60) * 10) / 10,
      averageTasksPerDay: Math.round(totalTasksCompleted / numberOfDays),
      averageFocusMinutesPerDay: Math.round(totalFocusMinutes / numberOfDays),
      productiveDays: days.filter((d) => d.tasksCompleted > 0).length,
      priorityBreakdown,
      days,
      // Kept for backwards compatibility with the dashboard.
      dailyBreakdown: days,
    };

    await cacheService.set(cacheKey, summary, 600);

    return summary;
  }

  async updateDailyStats(date: Date, updates: {
    tasksCompleted?: number;
    focusSessions?: number;
    focusMinutes?: number;
  }) {
    const dateKey = localDateKey(date);

    await prisma.dailyStat.upsert({
      where: {
        date: dbDateFromKey(dateKey),
      },
      update: updates,
      create: {
        date: dbDateFromKey(dateKey),
        tasksCompleted: updates.tasksCompleted || 0,
        focusSessions: updates.focusSessions || 0,
        focusMinutes: updates.focusMinutes || 0,
        streakCount: 0,
      },
    });

    await this.invalidateCache();
  }

  /**
   * Records a completed task on the given (local) day.
   *
   * Pass a transaction client (`tx`) when this must commit atomically with
   * the task update. Cache invalidation is the caller's responsibility so it
   * only happens after the transaction commits.
   */
  async recordTaskCompleted(date: Date = new Date(), db: DbClient = prisma) {
    const dateKey = localDateKey(date);

    await db.dailyStat.upsert({
      where: { date: dbDateFromKey(dateKey) },
      update: { tasksCompleted: { increment: 1 } },
      create: {
        date: dbDateFromKey(dateKey),
        tasksCompleted: 1,
        focusSessions: 0,
        focusMinutes: 0,
        streakCount: 0,
      },
    });
  }

  /** Reverts a previously completed task (best effort, never below zero). */
  async recordTaskUncompleted(date: Date = new Date(), db: DbClient = prisma) {
    const dateKey = localDateKey(date);
    const row = await db.dailyStat.findUnique({
      where: { date: dbDateFromKey(dateKey) },
    });

    if (!row || row.tasksCompleted <= 0) {
      return;
    }

    await db.dailyStat.update({
      where: { id: row.id },
      data: { tasksCompleted: { decrement: 1 } },
    });
  }

  /**
   * Records a finished focus session (only actually focused seconds).
   * Pass a transaction client when committing together with the session.
   */
  async recordSessionCompleted(
    durationSeconds: number,
    date: Date = new Date(),
    db: DbClient = prisma,
  ) {
    const dateKey = localDateKey(date);
    const minutes = Math.floor(Math.max(durationSeconds, 0) / 60);

    await db.dailyStat.upsert({
      where: { date: dbDateFromKey(dateKey) },
      update: {
        focusSessions: { increment: 1 },
        focusMinutes: { increment: minutes },
      },
      create: {
        date: dbDateFromKey(dateKey),
        tasksCompleted: 0,
        focusSessions: 1,
        focusMinutes: minutes,
        streakCount: 0,
      },
    });
  }
}

export const statsService = new StatsService();
