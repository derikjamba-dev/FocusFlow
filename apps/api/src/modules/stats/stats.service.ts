import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import {
  addLocalDays,
  dateFromLocalKey,
  dbDateFromKey,
  endOfLocalDay,
  localDateKey,
  startOfLocalDay,
} from '@/shared/utils/date';

const STATS_CACHE_PREFIX = 'stats:v4:';

function statsKey(userId: string, suffix: string) {
  return `${STATS_CACHE_PREFIX}${userId}:${suffix}`;
}

type DayTotals = {
  tasksCompleted: number;
  focusSessions: number;
  focusMinutes: number;
};

type DailyStatsResult = DayTotals & {
  id?: string;
  date: Date;
  streakCount: number;
};

function sum(stats: Array<DayTotals>, key: keyof DayTotals) {
  return stats.reduce((acc, s) => acc + s[key], 0);
}

function emptyTotals(): DayTotals {
  return { tasksCompleted: 0, focusSessions: 0, focusMinutes: 0 };
}

export class StatsService {
  /** Invalidates every derived stats key for one user. */
  async invalidateCache(userId: string): Promise<void> {
    await cacheService.invalidatePattern(`${STATS_CACHE_PREFIX}${userId}:*`);
  }

  private async computeDayTotals(userId: string, dateKey: string): Promise<DayTotals> {
    const day = dateFromLocalKey(dateKey);
    const start = startOfLocalDay(day);
    const end = endOfLocalDay(day);

    const [taskAgg, sessionAgg] = await Promise.all([
      prisma.task.aggregate({
        where: {
          userId,
          status: 'COMPLETED',
          completedAt: { gte: start, lte: end },
        },
        _count: { _all: true },
      }),
      prisma.focusSession.aggregate({
        where: {
          userId,
          endedAt: { gte: start, lte: end },
        },
        _count: { _all: true },
        _sum: { duration: true },
      }),
    ]);

    return {
      tasksCompleted: taskAgg._count._all,
      focusSessions: sessionAgg._count._all,
      focusMinutes: Math.floor(Math.max(sessionAgg._sum.duration ?? 0, 0) / 60),
    };
  }

  /**
   * Derive daily totals from the source-of-truth tables and refresh the
   * `daily_stats` row as a read cache (best effort).
   */
  private async syncDailyStat(userId: string, dateKey: string): Promise<DailyStatsResult> {
    const totals = await this.computeDayTotals(userId, dateKey);
    const date = dbDateFromKey(dateKey);

    const cached = await prisma.dailyStat.findUnique({
      where: { userId_date: { userId, date } },
    });
    const streakCount = cached?.streakCount ?? 0;

    // Materialize into DailyStat as a cache. This never drives the numbers
    // returned to clients; it only keeps the row available for inspection.
    const upserted = await prisma.dailyStat.upsert({
      where: { userId_date: { userId, date } },
      update: totals,
      create: { userId, date, ...totals, streakCount },
    });

    return { ...totals, date, streakCount, id: upserted.id };
  }

  async getDailyStats(userId: string, date?: string): Promise<DailyStatsResult> {
    const dateKey = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : localDateKey();
    const cacheKey = statsKey(userId, `daily:${dateKey}`);

    const cached = await cacheService.get<DailyStatsResult>(cacheKey);
    if (cached) {
      return cached;
    }

    const totals = await this.syncDailyStat(userId, dateKey);
    const result: DailyStatsResult = {
      id: totals.id,
      date: totals.date,
      tasksCompleted: totals.tasksCompleted,
      focusSessions: totals.focusSessions,
      focusMinutes: totals.focusMinutes,
      streakCount: totals.streakCount,
    };

    await cacheService.set(cacheKey, result, 300);

    return result;
  }

  private async rangeTotals(userId: string, startKey: string, endKeyExclusive: string) {
    const start = dateFromLocalKey(startKey);
    const end = dateFromLocalKey(endKeyExclusive);

    const [completedTasks, sessions] = await Promise.all([
      prisma.task.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          completedAt: { gte: start, lt: end },
        },
        select: { completedAt: true },
      }),
      prisma.focusSession.findMany({
        where: {
          userId,
          endedAt: { gte: start, lt: end },
        },
        select: { endedAt: true, duration: true },
      }),
    ]);

    const byKey = new Map<string, DayTotals>();
    const focusSeconds = new Map<string, number>();

    for (const task of completedTasks) {
      if (!task.completedAt) continue;
      const key = localDateKey(task.completedAt);
      const row = byKey.get(key) ?? emptyTotals();
      row.tasksCompleted += 1;
      byKey.set(key, row);
    }

    for (const session of sessions) {
      if (!session.endedAt) continue;
      const key = localDateKey(session.endedAt);
      const row = byKey.get(key) ?? emptyTotals();
      row.focusSessions += 1;
      byKey.set(key, row);
      focusSeconds.set(
        key,
        (focusSeconds.get(key) ?? 0) + Math.max(session.duration ?? 0, 0),
      );
    }

    // Convert total focused seconds per day to whole minutes.
    for (const [key, seconds] of focusSeconds) {
      const row = byKey.get(key);
      if (row) row.focusMinutes = Math.floor(seconds / 60);
    }

    return byKey;
  }

  /**
   * Current streak = consecutive days ending today (or yesterday, so the
   * streak is not shown as broken before today's first completion).
   * Best streak is the longest consecutive run ever recorded.
   */
  async getStreak(userId: string): Promise<{ streak: number; bestStreak: number }> {
    const cacheKey = statsKey(userId, 'streak');
    const cached = await cacheService.get<{ streak: number; bestStreak: number }>(cacheKey);
    if (cached && typeof cached === 'object' && typeof cached.streak === 'number') {
      return cached;
    }

    // Source of truth: completed tasks.
    const rows = await prisma.task.findMany({
      where: { userId, status: 'COMPLETED', completedAt: { not: null } },
      select: { completedAt: true },
      orderBy: { completedAt: 'asc' },
    });

    const keySet = new Set<string>();
    for (const row of rows) {
      if (row.completedAt) keySet.add(localDateKey(row.completedAt));
    }
    const keys = Array.from(keySet).sort();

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

    // Best-effort materialization: keep today's cache row in sync. This must
    // never fail the request, because the streak is already derived above.
    try {
      const todayKey = localDateKey();
      await this.syncDailyStat(userId, todayKey);
      await prisma.dailyStat.update({
        where: {
          userId_date: { userId, date: dbDateFromKey(todayKey) },
        },
        data: { streakCount: streak },
      });
    } catch {
      // Cache only.
    }

    return result;
  }

  private buildDays(byKey: Map<string, DayTotals>, start: Date, numberOfDays: number) {
    return Array.from({ length: numberOfDays }, (_, index) => {
      const day = addLocalDays(start, index);
      const key = localDateKey(day);
      const row = byKey.get(key);
      return {
        date: key,
        tasksCompleted: row?.tasksCompleted ?? 0,
        focusSessions: row?.focusSessions ?? 0,
        focusMinutes: row?.focusMinutes ?? 0,
        streakCount: 0,
      };
    });
  }

  async getWeeklySummary(userId: string) {
    const cacheKey = statsKey(userId, 'weekly');
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const end = startOfLocalDay();
    const start = addLocalDays(end, -6);
    const startKey = localDateKey(start);
    const endExclusiveKey = localDateKey(addLocalDays(end, 1));

    const byKey = await this.rangeTotals(userId, startKey, endExclusiveKey);

    const days = this.buildDays(byKey, start, 7);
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

  async getMonthlySummary(userId: string, year?: number, month?: number) {
    const now = new Date();
    const targetYear = year || now.getFullYear();
    const targetMonth = month || now.getMonth() + 1;

    const cacheKey = statsKey(userId, `monthly:${targetYear}-${targetMonth}`);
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

    const [byKey, groupedPriorities] = await Promise.all([
      this.rangeTotals(userId, startKey, endKey),
      prisma.task.groupBy({
        by: ['priority'],
        where: {
          userId,
          status: 'COMPLETED',
          completedAt: {
            gte: startDate,
            lt: endDate,
          },
        },
        _count: { _all: true },
      }),
    ]);

    const days = this.buildDays(byKey, startDate, numberOfDays);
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

  private sumRange(byKey: Map<string, DayTotals>) {
    return Array.from(byKey.values()).reduce(
      (acc, row) => ({
        tasksCompleted: acc.tasksCompleted + row.tasksCompleted,
        focusSessions: acc.focusSessions + row.focusSessions,
        focusMinutes: acc.focusMinutes + row.focusMinutes,
      }),
      { tasksCompleted: 0, focusSessions: 0, focusMinutes: 0 },
    );
  }

  /**
   * Higher-level insights: week-over-week comparison, focus split by task and
   * project, and the hours of the day with the most focused minutes.
   */
  async getInsights(userId: string) {
    const cacheKey = statsKey(userId, 'insights');
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const end = startOfLocalDay();
    const thisStart = addLocalDays(end, -6);
    const previousStart = addLocalDays(thisStart, -7);
    const endExclusive = addLocalDays(end, 1);

    const [thisWeekMap, previousWeekMap, sessions] = await Promise.all([
      this.rangeTotals(userId, localDateKey(thisStart), localDateKey(endExclusive)),
      this.rangeTotals(userId, localDateKey(previousStart), localDateKey(thisStart)),
      prisma.focusSession.findMany({
        where: {
          userId,
          endedAt: { gte: thisStart, lt: endExclusive },
        },
        select: {
          startedAt: true,
          duration: true,
          task: {
            select: {
              id: true,
              title: true,
              project: { select: { id: true, name: true, color: true } },
            },
          },
        },
      }),
    ]);

    const taskGroups = new Map<string, { id: string | null; label: string; color?: string; seconds: number; sessions: number }>();
    const projectGroups = new Map<string, { id: string | null; label: string; color?: string; seconds: number; sessions: number }>();
    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, seconds: 0, sessions: 0 }));

    for (const session of sessions) {
      const seconds = Math.max(session.duration ?? 0, 0);
      const sessionCount = 1;

      const taskKey = session.task?.id ?? '__none__';
      const taskGroup = taskGroups.get(taskKey) ?? {
        id: session.task?.id ?? null,
        label: session.task?.title ?? 'No task',
        seconds: 0,
        sessions: 0,
      };
      taskGroup.seconds += seconds;
      taskGroup.sessions += sessionCount;
      taskGroups.set(taskKey, taskGroup);

      const projectKey = session.task?.project?.id ?? '__none__';
      const projectGroup = projectGroups.get(projectKey) ?? {
        id: session.task?.project?.id ?? null,
        label: session.task?.project?.name ?? 'No project',
        color: session.task?.project?.color,
        seconds: 0,
        sessions: 0,
      };
      projectGroup.seconds += seconds;
      projectGroup.sessions += sessionCount;
      projectGroups.set(projectKey, projectGroup);

      const hour = session.startedAt.getHours();
      hours[hour].seconds += seconds;
      hours[hour].sessions += sessionCount;
    }

    const toGroup = (group: { id: string | null; label: string; color?: string; seconds: number; sessions: number }) => ({
      id: group.id,
      label: group.label,
      color: group.color,
      focusMinutes: Math.floor(group.seconds / 60),
      focusSessions: group.sessions,
    });

    const insights = {
      thisWeek: this.sumRange(thisWeekMap),
      previousWeek: this.sumRange(previousWeekMap),
      focusByTask: Array.from(taskGroups.values())
        .map(toGroup)
        .sort((a, b) => b.focusMinutes - a.focusMinutes)
        .slice(0, 6),
      focusByProject: Array.from(projectGroups.values())
        .map(toGroup)
        .sort((a, b) => b.focusMinutes - a.focusMinutes),
      productiveHours: hours.map((row) => ({
        hour: row.hour,
        focusMinutes: Math.floor(row.seconds / 60),
        focusSessions: row.sessions,
      })),
    };

    await cacheService.set(cacheKey, insights, 300);

    return insights;
  }

  /** CSV export of focus sessions, with optional ISO date bounds. */
  async exportSessionsCsv(userId: string, from?: string, to?: string) {
    const where: any = { userId, endedAt: { not: null } };
    if (from || to) {
      where.endedAt = {};
      if (from) where.endedAt.gte = new Date(from);
      if (to) where.endedAt.lte = new Date(to);
    }

    const sessions = await prisma.focusSession.findMany({
      where,
      orderBy: { startedAt: 'desc' },
      include: {
        task: {
          select: {
            title: true,
            project: { select: { name: true } },
          },
        },
      },
    });

    const escape = (value: unknown) => {
      if (value === null || value === undefined) return '';
      const text = String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };

    const header = [
      'startedAt',
      'endedAt',
      'durationMinutes',
      'completed',
      'task',
      'project',
      'note',
    ];
    const rows = sessions.map((session) => [
      session.startedAt.toISOString(),
      session.endedAt?.toISOString() ?? '',
      (Math.max(session.duration, 0) / 60).toFixed(1),
      session.completed ? 'yes' : 'no',
      session.task?.title ?? '',
      session.task?.project?.name ?? '',
      session.note ?? '',
    ]);

    return [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  }
}

export const statsService = new StatsService();
