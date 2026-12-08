jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    dailyStat: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    task: {
      groupBy: jest.fn(),
    },
  },
}));

jest.mock('@/shared/services/cache.service', () => ({
  cacheService: {
    get: jest.fn(),
    set: jest.fn(),
    invalidatePattern: jest.fn(),
  },
}));

import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import { statsService } from './stats.service';
import { addLocalDays, dbDateFromKey, localDateKey, startOfLocalDay } from '@/shared/utils/date';

const db = prisma as any;
const cache = cacheService as any;

function dbRow(day: Date, values: Partial<Record<string, number>> = {}) {
  return {
    id: localDateKey(day),
    date: dbDateFromKey(localDateKey(day)),
    tasksCompleted: values.tasksCompleted ?? 0,
    focusSessions: values.focusSessions ?? 0,
    focusMinutes: values.focusMinutes ?? 0,
    streakCount: values.streakCount ?? 0,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  cache.get.mockResolvedValue(null);
  cache.set.mockResolvedValue(undefined);
  cache.invalidatePattern.mockResolvedValue(undefined);
  db.dailyStat.upsert.mockResolvedValue({});
  db.dailyStat.update.mockResolvedValue({});
  db.dailyStat.updateMany.mockResolvedValue({ count: 0 });
});

describe('StatsService weekly summary contract', () => {
  it('returns days, totals and the backwards-compatible dailyBreakdown', async () => {
    const today = startOfLocalDay();
    db.dailyStat.findMany.mockResolvedValue([
      dbRow(today, { tasksCompleted: 2, focusSessions: 3, focusMinutes: 90 }),
    ]);

    const summary = (await statsService.getWeeklySummary()) as any;

    expect(summary.days).toHaveLength(7);
    expect(summary.days.at(-1)).toMatchObject({
      date: localDateKey(today),
      tasksCompleted: 2,
      focusSessions: 3,
      focusMinutes: 90,
    });
    expect(summary.totalTasksCompleted).toBe(2);
    expect(summary.totalFocusSessions).toBe(3);
    expect(summary.totalSessions).toBe(3);
    expect(summary.totalFocusMinutes).toBe(90);
    expect(summary.dailyBreakdown).toEqual(summary.days);
  });

  it('caches the derived summary', async () => {
    db.dailyStat.findMany.mockResolvedValue([]);

    await statsService.getWeeklySummary();

    expect(cache.set).toHaveBeenCalledWith('stats:v2:weekly', expect.any(Object), 300);
  });
});

describe('StatsService monthly summary contract', () => {
  it('includes priorityBreakdown and totalSessions', async () => {
    db.dailyStat.findMany.mockResolvedValue([]);
    db.task.groupBy.mockResolvedValue([
      { priority: 'HIGH', _count: { _all: 4 } },
      { priority: 'LOW', _count: { _all: 1 } },
    ]);

    const summary = (await statsService.getMonthlySummary(2026, 12)) as any;

    expect(summary.totalSessions).toBe(0);
    expect(summary.priorityBreakdown).toEqual({ LOW: 1, MEDIUM: 0, HIGH: 4 });
    expect(summary.days).toHaveLength(31);
  });
});

describe('StatsService streak', () => {
  it('computes current and best streak from daily rows', async () => {
    const today = startOfLocalDay();
    db.dailyStat.findMany.mockResolvedValue([
      dbRow(addLocalDays(today, -5), { tasksCompleted: 1 }),
      dbRow(addLocalDays(today, -2), { tasksCompleted: 1 }),
      dbRow(addLocalDays(today, -1), { tasksCompleted: 1 }),
      dbRow(today, { tasksCompleted: 1 }),
    ]);

    const result = await statsService.getStreak();

    expect(result).toEqual({ streak: 3, bestStreak: 3 });
    expect(db.dailyStat.updateMany).toHaveBeenCalled();
  });

  it('does not break the streak when today has no completion yet', async () => {
    const today = startOfLocalDay();
    db.dailyStat.findMany.mockResolvedValue([
      dbRow(addLocalDays(today, -2), { tasksCompleted: 1 }),
      dbRow(addLocalDays(today, -1), { tasksCompleted: 1 }),
    ]);

    const result = await statsService.getStreak();

    expect(result.streak).toBe(2);
  });
});

describe('StatsService record helpers', () => {
  it('uses the provided transaction client and leaves cache invalidation to the caller', async () => {
    const tx = {
      dailyStat: {
        upsert: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    await statsService.recordSessionCompleted(150, new Date(), tx as any);

    expect(tx.dailyStat.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: {
          focusSessions: { increment: 1 },
          focusMinutes: { increment: 2 },
        },
      }),
    );
    expect(cache.invalidatePattern).not.toHaveBeenCalled();
  });
});
