jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    task: {
      aggregate: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    focusSession: {
      aggregate: jest.fn(),
      findMany: jest.fn(),
    },
    dailyStat: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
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
import {
  addLocalDays,
  localDateKey,
  startOfLocalDay,
} from '@/shared/utils/date';

const db = prisma as any;
const cache = cacheService as any;

function completedAt(day: Date, hour = 12) {
  const d = new Date(day);
  d.setHours(hour, 0, 0, 0);
  return d;
}

beforeEach(() => {
  jest.clearAllMocks();
  cache.get.mockResolvedValue(null);
  cache.set.mockResolvedValue(undefined);
  cache.invalidatePattern.mockResolvedValue(undefined);

  db.task.findMany.mockResolvedValue([]);
  db.focusSession.findMany.mockResolvedValue([]);
  db.task.groupBy.mockResolvedValue([]);
  db.task.aggregate.mockResolvedValue({ _count: { _all: 0 } });
  db.focusSession.aggregate.mockResolvedValue({
    _count: { _all: 0 },
    _sum: { duration: 0 },
  });
  db.dailyStat.findUnique.mockResolvedValue(null);
  db.dailyStat.upsert.mockResolvedValue({ id: 'stat-1' });
  db.dailyStat.update.mockResolvedValue({});
  db.dailyStat.create.mockResolvedValue({});
});

describe('StatsService daily stats', () => {
  it('derives totals from tasks and focus sessions', async () => {
    db.task.aggregate.mockResolvedValue({ _count: { _all: 2 } });
    db.focusSession.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _sum: { duration: 5400 },
    });
    db.dailyStat.findUnique.mockResolvedValue({ id: 'stat-1', streakCount: 4 });

    const result = await statsService.getDailyStats('user-1', '2026-12-08');

    expect(result).toEqual({
      id: 'stat-1',
      date: new Date('2026-12-08T00:00:00.000Z'),
      tasksCompleted: 2,
      focusSessions: 3,
      focusMinutes: 90,
      streakCount: 4,
    });
    expect(db.dailyStat.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_date: { userId: 'user-1', date: new Date('2026-12-08T00:00:00.000Z') } },
        update: { tasksCompleted: 2, focusSessions: 3, focusMinutes: 90 },
      }),
    );
  });

  it('uses today when the date parameter is invalid', async () => {
    const result = (await statsService.getDailyStats('user-1', 'not-a-date')) as any;

    expect(localDateKey(new Date(result.date))).toBe(localDateKey());
  });
});

describe('StatsService weekly summary contract', () => {
  it('returns days, totals and the backwards-compatible dailyBreakdown', async () => {
    const today = startOfLocalDay();
    db.task.findMany.mockResolvedValue([
      { completedAt: completedAt(today) },
      { completedAt: completedAt(addLocalDays(today, -1)) },
    ]);
    db.focusSession.findMany.mockResolvedValue([
      { endedAt: completedAt(today), duration: 5400 },
      { endedAt: completedAt(addLocalDays(today, -2)), duration: 1800 },
    ]);

    const summary = (await statsService.getWeeklySummary('user-1')) as any;

    expect(summary.days).toHaveLength(7);
    expect(summary.days.at(-1)).toMatchObject({
      date: localDateKey(today),
      tasksCompleted: 1,
      focusSessions: 1,
      focusMinutes: 90,
    });
    expect(summary.days.at(-2)).toMatchObject({
      date: localDateKey(addLocalDays(today, -1)),
      tasksCompleted: 1,
    });
    expect(summary.totalTasksCompleted).toBe(2);
    expect(summary.totalFocusSessions).toBe(2);
    expect(summary.totalSessions).toBe(2);
    expect(summary.totalFocusMinutes).toBe(120);
    expect(summary.dailyBreakdown).toEqual(summary.days);
  });

  it('caches the derived summary', async () => {
    await statsService.getWeeklySummary('user-1');

    expect(cache.set).toHaveBeenCalledWith('stats:v4:user-1:weekly', expect.any(Object), 300);
  });
});

describe('StatsService monthly summary contract', () => {
  it('includes priorityBreakdown and totalSessions', async () => {
    db.task.findMany.mockResolvedValue([
      { completedAt: new Date(2026, 11, 2, 10, 0, 0) },
      { completedAt: new Date(2026, 11, 2, 18, 0, 0) },
    ]);
    db.task.groupBy.mockResolvedValue([
      { priority: 'HIGH', _count: { _all: 2 } },
      { priority: 'LOW', _count: { _all: 1 } },
    ]);

    const summary = (await statsService.getMonthlySummary('user-1', 2026, 12)) as any;

    expect(summary.totalSessions).toBe(0);
    expect(summary.totalTasksCompleted).toBe(2);
    expect(summary.priorityBreakdown).toEqual({ LOW: 1, MEDIUM: 0, HIGH: 2 });
    expect(summary.days).toHaveLength(31);
    expect(summary.days[1]).toMatchObject({ date: '2026-12-02', tasksCompleted: 2 });
  });
});

describe('StatsService streak', () => {
  it('computes current and best streak from completed tasks', async () => {
    const today = startOfLocalDay();
    db.task.findMany.mockResolvedValue([
      { completedAt: completedAt(addLocalDays(today, -5)) },
      { completedAt: completedAt(addLocalDays(today, -2)) },
      { completedAt: completedAt(addLocalDays(today, -1)) },
      { completedAt: completedAt(today) },
    ]);
    db.dailyStat.findUnique.mockResolvedValue({ id: 'stat-1', streakCount: 0 });

    const result = await statsService.getStreak('user-1');

    expect(result).toEqual({ streak: 3, bestStreak: 3 });
    expect(db.dailyStat.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { streakCount: 3 } }),
    );
  });

  it('does not break the streak when today has no completion yet', async () => {
    const today = startOfLocalDay();
    db.task.findMany.mockResolvedValue([
      { completedAt: completedAt(addLocalDays(today, -2)) },
      { completedAt: completedAt(addLocalDays(today, -1)) },
    ]);
    db.dailyStat.findUnique.mockResolvedValue({ id: 'stat-1', streakCount: 0 });

    const result = await statsService.getStreak('user-1');

    expect(result.streak).toBe(2);
  });

  it('materializes today row when it does not exist yet', async () => {
    db.task.findMany.mockResolvedValue([]);

    await statsService.getStreak('user-1');

    expect(db.dailyStat.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ streakCount: 0 }),
      }),
    );
    expect(db.dailyStat.update).toHaveBeenCalled();
  });
});

