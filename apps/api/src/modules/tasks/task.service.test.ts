jest.mock('./task.repository', () => ({
  TASK_SORT_FIELDS: ['createdAt', 'updatedAt', 'dueDate', 'priority', 'title', 'completedAt'],
  taskRepository: {
    findMany: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    complete: jest.fn(),
  },
}));

jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    task: {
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

jest.mock('@/shared/utils/metrics', () => ({
  taskCreated: { inc: jest.fn() },
  taskCompleted: { inc: jest.fn() },
}));

jest.mock('@/modules/stats/stats.service', () => ({
  statsService: {
    invalidateCache: jest.fn(),
  },
}));

import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import { taskRepository } from './task.repository';
import { statsService } from '@/modules/stats/stats.service';
import { TaskService } from './task.service';

const db = prisma as any;
const repo = taskRepository as any;
const cache = cacheService as any;
const stats = statsService as any;

const service = new TaskService();

function task(overrides: Record<string, any> = {}) {
  return {
    id: 'task-1',
    title: 'Task',
    status: 'ACTIVE',
    priority: 'MEDIUM',
    completedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  db.$transaction.mockImplementation(async (callback: any) => callback(db));
  db.task.updateMany.mockResolvedValue({ count: 1 });
  cache.get.mockResolvedValue(null);
  cache.set.mockResolvedValue(undefined);
  cache.invalidatePattern.mockResolvedValue(undefined);
  stats.invalidateCache.mockResolvedValue(undefined);
});

describe('TaskService.completeTask', () => {
  it('only invalidates stats when the conditional update wins', async () => {
    repo.findById
      .mockResolvedValueOnce(task())
      .mockResolvedValueOnce(task({ status: 'COMPLETED' }));
    // A concurrent request already completed the task.
    db.task.updateMany.mockResolvedValue({ count: 0 });

    await service.completeTask('user-1', 'task-1');

    expect(db.task.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'task-1', userId: 'user-1', status: 'ACTIVE' } }),
    );
    expect(stats.invalidateCache).not.toHaveBeenCalled();
  });

  it('invalidates the stats cache when it wins', async () => {
    repo.findById
      .mockResolvedValueOnce(task())
      .mockResolvedValueOnce(task({ status: 'COMPLETED' }));

    await service.completeTask('user-1', 'task-1');

    expect(stats.invalidateCache).toHaveBeenCalled();
  });

  it('is a no-op for an already completed task', async () => {
    repo.findById.mockResolvedValue(task({ status: 'COMPLETED' }));

    await service.completeTask('user-1', 'task-1');

    expect(db.$transaction).not.toHaveBeenCalled();
    expect(stats.invalidateCache).not.toHaveBeenCalled();
  });
});

describe('TaskService.updateTask', () => {
  it('sets completedAt and records stats when transitioning to COMPLETED', async () => {
    repo.findById
      .mockResolvedValueOnce(task())
      .mockResolvedValueOnce(task({ status: 'COMPLETED' }));

    await service.updateTask('user-1', 'task-1', { status: 'COMPLETED' });

    const data = db.task.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('COMPLETED');
    expect(data.completedAt).toBeInstanceOf(Date);
    expect(stats.invalidateCache).toHaveBeenCalled();
  });

  it('reopens a completed task and invalidates stats', async () => {
    const completedAt = new Date('2026-12-01T10:00:00.000Z');
    repo.findById
      .mockResolvedValueOnce(task({ status: 'COMPLETED', completedAt }))
      .mockResolvedValueOnce(task());

    await service.updateTask('user-1', 'task-1', { status: 'ACTIVE' });

    expect(db.task.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'task-1', userId: 'user-1', status: 'COMPLETED' },
        data: expect.objectContaining({ status: 'ACTIVE', completedAt: null }),
      }),
    );
    expect(stats.invalidateCache).toHaveBeenCalled();
  });

  it('persists non-status fields without touching stats', async () => {
    repo.findById
      .mockResolvedValueOnce(task())
      .mockResolvedValueOnce(task({ title: 'New title' }));

    await service.updateTask('user-1', 'task-1', { title: 'New title' });

    expect(db.task.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'task-1', userId: 'user-1' }, data: { title: 'New title' } }),
    );
    expect(stats.invalidateCache).not.toHaveBeenCalled();
  });
});

describe('TaskService.getTasks', () => {
  it('falls back to createdAt for unknown sort fields', async () => {
    repo.findMany.mockResolvedValue({ tasks: [], total: 0, hasMore: false });

    await service.getTasks({ userId: 'user-1', page: 1, limit: 20, sortBy: 'DROP TABLE tasks' });

    expect(repo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ sortBy: 'createdAt' }),
    );
  });
});

