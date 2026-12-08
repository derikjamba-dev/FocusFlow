import { prisma } from '@/shared/database/prisma';
import { Priority, TaskStatus } from '@prisma/client';
import { startOfLocalDay } from '@/shared/utils/date';

export interface GetTasksOptions {
  page: number;
  limit: number;
  status?: TaskStatus;
  priority?: Priority;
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
] as const;

export class TaskRepository {
  async findNextTask() {
    const today = startOfLocalDay();

    // NOTE: column identifiers must be quoted, otherwise Postgres lowercases
    // them (`dueDate` -> `duedate`) and the query fails. `dueDate` is a
    // timestamp, so compare against a Date, not a string.
    const task = await prisma.$queryRaw<any[]>`
      SELECT * FROM "tasks"
      WHERE "status" = 'ACTIVE'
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
    const { page, limit, status, priority, sortBy = 'createdAt' } = options;
    const skip = (page - 1) * limit;

    const where: any = {};
    // Soft-deleted tasks must never leak into "All" (or any) listing.
    if (status) {
      where.status = status;
    } else {
      where.status = { not: 'DELETED' };
    }
    if (priority) where.priority = priority;

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: 'desc' },
      }),
      prisma.task.count({ where }),
    ]);

    return {
      tasks,
      total,
      hasMore: total > skip + limit,
    };
  }

  async findById(id: string) {
    return prisma.task.findFirst({
      where: { id },
    });
  }

  async create(data: {
    title: string;
    dueDate?: Date;
    priority?: Priority;
  }) {
    return prisma.task.create({
      data: {
        ...data,
        status: 'ACTIVE',
      },
    });
  }

  async update(id: string, data: any) {
    return prisma.task.updateMany({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    return prisma.task.updateMany({
      where: { id },
      data: { status: 'DELETED' },
    });
  }

  async complete(id: string) {
    return prisma.task.updateMany({
      where: { id, status: 'ACTIVE' },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
  }

  async incrementSessionCount(id: string) {
    return prisma.task.update({
      where: { id },
      data: {
        focusSessionsCount: { increment: 1 },
      },
    });
  }

  async getCompletedToday() {
    const today = startOfLocalDay();

    return prisma.task.findMany({
      where: {
        status: 'COMPLETED',
        completedAt: {
          gte: today,
        },
      },
      orderBy: { completedAt: 'desc' },
    });
  }

  async getOverdue() {
    const today = startOfLocalDay();

    return prisma.task.findMany({
      where: {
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
