import { prisma } from '@/shared/database/prisma';
import { Priority, TaskStatus } from '@prisma/client';
import { startOfLocalDay } from '@/shared/utils/date';

export interface GetTasksOptions {
  userId: string;
  page: number;
  limit: number;
  status?: TaskStatus;
  priority?: Priority;
  projectId?: string;
  search?: string;
  sortBy?: string;
}

/** Columns that clients are allowed to sort by (prevents arbitrary Prisma paths). */
export const TASK_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'dueDate',
  'priority',
  'title',
  'completedAt',
  'sortOrder',
] as const;

export class TaskRepository {
  async findNextTask(userId: string) {
    const today = startOfLocalDay();

    // NOTE: column identifiers must be quoted, otherwise Postgres lowercases
    // them (`dueDate` -> `duedate`) and the query fails. `dueDate` is a
    // timestamp, so compare against a Date, not a string.
    const task = await prisma.$queryRaw<any[]>`
      SELECT * FROM "tasks"
      WHERE "userId" = ${userId}
      AND "status" = 'ACTIVE'
      AND "parentId" IS NULL
      ORDER BY
        CASE
          WHEN "dueDate" IS NOT NULL AND "dueDate" < ${today} THEN 0
          ELSE 1
        END,
        CASE "priority"
          WHEN 'HIGH' THEN 0
          WHEN 'MEDIUM' THEN 1
          WHEN 'LOW' THEN 2
        END,
        CASE
          WHEN "dueDate" IS NOT NULL THEN "dueDate"
          ELSE '9999-12-31'::timestamp
        END,
        "createdAt" ASC
      LIMIT 1
    `;

    return task[0] || null;
  }

  async findMany(options: GetTasksOptions) {
    const { userId, page, limit, status, priority, projectId, search, sortBy = 'createdAt' } = options;
    const skip = (page - 1) * limit;

    const where: any = { userId };
    // Soft-deleted tasks must never leak into "All" (or any) listing.
    if (status && status !== 'DELETED') {
      where.status = status;
    } else {
      where.status = { not: 'DELETED' };
    }
    if (priority) where.priority = priority;
    if (projectId) where.projectId = projectId;
    // Subtasks are shown inside their parent, not as top-level rows.
    where.parentId = null;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { tags: { has: search } },
      ];
    }

    const include = {
      project: { select: { id: true, name: true, color: true } },
      subtasks: {
        where: { status: { not: 'DELETED' as const } },
        select: { id: true, title: true, status: true },
        orderBy: { sortOrder: 'asc' as const },
      },
    };

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: limit,
        include,
        orderBy:
          sortBy === 'sortOrder'
            ? { sortOrder: 'asc' }
            : { [sortBy]: 'desc' },
      }),
      prisma.task.count({ where }),
    ]);

    return {
      tasks,
      total,
      hasMore: total > skip + limit,
    };
  }

  async findById(userId: string, id: string) {
    return prisma.task.findFirst({
      where: { id, userId },
      include: {
        project: { select: { id: true, name: true, color: true } },
        subtasks: {
          where: { status: { not: 'DELETED' } },
          select: { id: true, title: true, status: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
  }

  async create(data: {
    userId: string;
    id?: string;
    title: string;
    description?: string;
    dueDate?: Date;
    priority?: Priority;
    tags?: string[];
    projectId?: string;
    parentId?: string;
    recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  }) {
    return prisma.task.create({
      data: {
        ...data,
        status: 'ACTIVE',
      },
    });
  }

  async update(userId: string, id: string, data: any) {
    return prisma.task.updateMany({
      where: { id, userId },
      data,
    });
  }

  async delete(userId: string, id: string) {
    return prisma.task.updateMany({
      where: { id, userId },
      data: { status: 'DELETED' },
    });
  }

  async restore(userId: string, id: string) {
    return prisma.task.updateMany({
      where: { id, userId, status: 'DELETED' },
      data: { status: 'ACTIVE', completedAt: null },
    });
  }

  async bulk(
    userId: string,
    ids: string[],
    action: 'COMPLETE' | 'DELETE' | 'RESTORE',
  ) {
    if (action === 'COMPLETE') {
      return prisma.task.updateMany({
        where: { id: { in: ids }, userId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    }
    if (action === 'DELETE') {
      return prisma.task.updateMany({
        where: { id: { in: ids }, userId, status: { not: 'DELETED' } },
        data: { status: 'DELETED' },
      });
    }
    return prisma.task.updateMany({
      where: { id: { in: ids }, userId, status: 'DELETED' },
      data: { status: 'ACTIVE', completedAt: null },
    });
  }

  async reorder(userId: string, ids: string[]) {
    await prisma.$transaction(
      ids.map((id, index) =>
        prisma.task.updateMany({
          where: { id, userId },
          data: { sortOrder: index },
        }),
      ),
    );
  }

  async complete(userId: string, id: string) {
    return prisma.task.updateMany({
      where: { id, userId, status: 'ACTIVE' },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
  }

  async incrementSessionCount(userId: string, id: string) {
    return prisma.task.updateMany({
      where: { id, userId },
      data: {
        focusSessionsCount: { increment: 1 },
      },
    });
  }

  async getCompletedToday(userId: string) {
    const today = startOfLocalDay();

    return prisma.task.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        completedAt: {
          gte: today,
        },
      },
      orderBy: { completedAt: 'desc' },
    });
  }

  async getOverdue(userId: string) {
    const today = startOfLocalDay();

    return prisma.task.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        dueDate: {
          lt: today,
        },
      },
      orderBy: { dueDate: 'asc' },
    });
  }
}

export const taskRepository = new TaskRepository();
