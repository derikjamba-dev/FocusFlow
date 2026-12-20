jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    focusSession: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    task: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock('@/shared/services/cache.service', () => ({
  cacheService: {
    get: jest.fn(),
    set: jest.fn(),
    invalidatePattern: jest.fn(),
  },
}));

jest.mock('@/modules/stats/stats.service', () => ({
  statsService: {
    invalidateCache: jest.fn(),
  },
}));

import { prisma } from '@/shared/database/prisma';
import { statsService } from '@/modules/stats/stats.service';
import { SessionService } from './session.service';

const db = prisma as any;
const stats = statsService as any;

const service = new SessionService();

function session(overrides: Record<string, any> = {}) {
  return {
    id: 'session-1',
    userId: 'user-1',
    taskId: null,
    startedAt: new Date(),
    endedAt: null,
    pausedAt: null,
    lastResumedAt: new Date(),
    accumulatedSeconds: 0,
    duration: 0,
    completed: false,
    note: null,
    task: null,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  db.$transaction.mockImplementation(async (callback: any) => callback(db));
  db.focusSession.create.mockResolvedValue(session({ id: 'new-session' }));
  db.focusSession.findUnique.mockResolvedValue(session());
  db.focusSession.update.mockResolvedValue({});
  db.focusSession.updateMany.mockResolvedValue({ count: 1 });
  db.task.updateMany.mockResolvedValue({ count: 1 });
  stats.invalidateCache.mockResolvedValue(undefined);
});

describe('SessionService.startSession', () => {
  it('rejects a second session while a recent one is still open and returns it in the error details', async () => {
    const active = session({ startedAt: new Date(Date.now() - 60_000) });
    db.focusSession.findFirst.mockResolvedValue(active);

    await expect(service.startSession('user-1')).rejects.toMatchObject({
      statusCode: 409,
      details: {
        code: 'ACTIVE_SESSION_EXISTS',
        session: {
          id: 'session-1',
          taskId: null,
          endedAt: null,
          completed: false,
          duration: expect.any(Number),
        },
      },
    });
    expect(db.focusSession.create).not.toHaveBeenCalled();
  });

  it('expires a stale orphan session and starts a new one', async () => {
    const sevenHoursAgo = new Date(Date.now() - 7 * 60 * 60 * 1000);
    db.focusSession.findFirst.mockResolvedValue(
      session({ startedAt: sevenHoursAgo, lastResumedAt: sevenHoursAgo }),
    );

    const created = await service.startSession('user-1');

    expect(db.focusSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session-1' },
        data: expect.objectContaining({ endedAt: expect.any(Date), completed: false }),
      }),
    );
    expect(db.focusSession.create).toHaveBeenCalled();
    expect(created.id).toBe('new-session');
  });
});

describe('SessionService.completeSession', () => {
  it('does not double-count when two requests complete the same session', async () => {
    db.focusSession.findFirst.mockResolvedValue(
      session({ taskId: 'task-1', startedAt: new Date(Date.now() - 60_000) }),
    );
    // Another request already closed it.
    db.focusSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.completeSession('user-1', 'session-1')).rejects.toThrow(
      'Session already completed',
    );
    expect(db.task.updateMany).not.toHaveBeenCalled();
    expect(stats.invalidateCache).not.toHaveBeenCalled();
  });

  it('closes the session, updates the task and records stats atomically', async () => {
    db.focusSession.findFirst.mockResolvedValue(
      session({
        taskId: 'task-1',
        startedAt: new Date(Date.now() - 120_000),
        lastResumedAt: new Date(Date.now() - 120_000),
      }),
    );
    db.focusSession.findUnique.mockResolvedValue(session({ endedAt: new Date() }));

    const result = await service.completeSession('user-1', 'session-1', true);

    const data = db.focusSession.updateMany.mock.calls[0][0].data;
    expect(db.focusSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session-1', userId: 'user-1', endedAt: null },
        data: expect.objectContaining({ completed: true }),
      }),
    );
    expect(data.duration).toBeGreaterThanOrEqual(100);
    expect(db.task.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'task-1', userId: 'user-1' },
        data: { focusSessionsCount: { increment: 1 } },
      }),
    );
    expect(stats.invalidateCache).toHaveBeenCalled();
    expect(result).not.toBeNull();
  });
});

describe('SessionService pause/resume', () => {
  it('stores accumulated focused seconds when pausing', async () => {
    db.focusSession.findFirst.mockResolvedValue(
      session({
        startedAt: new Date(Date.now() - 90_000),
        lastResumedAt: new Date(Date.now() - 90_000),
      }),
    );

    await service.pauseSession('user-1', 'session-1');

    const data = db.focusSession.updateMany.mock.calls[0][0].data;
    expect(data.accumulatedSeconds).toBeGreaterThanOrEqual(85);
    expect(data.pausedAt).toBeInstanceOf(Date);
  });

  it('only resumes a paused session', async () => {
    db.focusSession.findFirst.mockResolvedValue(
      session({ pausedAt: new Date(), accumulatedSeconds: 300 }),
    );

    await service.resumeSession('user-1', 'session-1');

    expect(db.focusSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session-1', userId: 'user-1', endedAt: null, pausedAt: { not: null } },
      }),
    );
  });
});

