jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    task: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

import { prisma } from '@/shared/database/prisma';
import { TaskRepository } from './task.repository';

const db = prisma as any;
const repo = new TaskRepository();

beforeEach(() => {
  jest.clearAllMocks();
  db.task.findMany.mockResolvedValue([]);
  db.task.count.mockResolvedValue(0);
});

function lastWhere() {
  return db.task.findMany.mock.calls[0][0].where;
}

describe('TaskRepository.findMany', () => {
  it('excludes soft-deleted tasks by default', async () => {
    await repo.findMany({ userId: 'user-1', page: 1, limit: 20 });

    expect(lastWhere()).toEqual(
      expect.objectContaining({
        userId: 'user-1',
        status: { not: 'DELETED' },
      }),
    );
  });

  it('still excludes soft-deleted tasks when DELETED is explicitly requested', async () => {
    await repo.findMany({
      userId: 'user-1',
      page: 1,
      limit: 20,
      status: 'DELETED' as any,
    });

    expect(lastWhere().status).toEqual({ not: 'DELETED' });
  });

  it('keeps an explicit non-deleted status filter', async () => {
    await repo.findMany({
      userId: 'user-1',
      page: 1,
      limit: 20,
      status: 'ACTIVE',
    });

    expect(lastWhere().status).toBe('ACTIVE');
  });
});
