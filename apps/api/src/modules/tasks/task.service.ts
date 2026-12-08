import { taskRepository, GetTasksOptions, TASK_SORT_FIELDS } from './task.repository';
import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import { NotFoundError } from '@/shared/utils/errors';
import { taskCreated, taskCompleted } from '@/shared/utils/metrics';
import { statsService } from '@/modules/stats/stats.service';
import { Priority } from '@prisma/client';

function normalizeSortBy(sortBy?: string): string {
  if (sortBy && (TASK_SORT_FIELDS as readonly string[]).includes(sortBy)) {
    return sortBy;
  }
  return 'createdAt';
}

export class TaskService {
  async getTasks(options: GetTasksOptions) {
    const normalized: GetTasksOptions = {
      ...options,
      sortBy: normalizeSortBy(options.sortBy),
    };
    const cacheKey = `tasks:${options.userId}:list:${JSON.stringify(normalized)}`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await taskRepository.findMany(normalized);

    await cacheService.set(cacheKey, result, 300);

    return result;
  }

  async getNextTask(userId: string) {
    const cacheKey = `tasks:${userId}:next`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const task = await taskRepository.findNextTask(userId);

    if (task) {
      await cacheService.set(cacheKey, task, 300);
    }

    return task;
  }

  async getTaskById(userId: string, id: string) {
    const task = await taskRepository.findById(userId, id);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    return task;
  }

  /** Ensures linked projects/parents belong to the same user. */
  private async assertOwnedRelations(
    userId: string,
    data: { projectId?: string | null; parentId?: string | null },
  ) {
    if (data.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: data.projectId, userId },
        select: { id: true },
      });
      if (!project) {
        throw new NotFoundError('Project not found');
      }
    }

    if (data.parentId) {
      const parent = await prisma.task.findFirst({
        where: { id: data.parentId, userId },
        select: { id: true },
      });
      if (!parent) {
        throw new NotFoundError('Parent task not found');
      }
    }
  }

  async createTask(
    userId: string,
    data: {
      id?: string;
      title: string;
      description?: string;
      dueDate?: string;
      priority?: Priority;
      tags?: string[];
      projectId?: string;
      parentId?: string;
      recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
    },
  ) {
    await this.assertOwnedRelations(userId, data);

    // Offline-created tasks arrive with a client-generated UUID. If a previous
    // attempt reached the server but its response was lost, replaying the
    // request must not fail with a unique-constraint error.
    if (data.id) {
      const existing = await taskRepository.findById(userId, data.id);
      if (existing) {
        return existing;
      }
    }

    const task = await taskRepository.create({
      userId,
      id: data.id,
      title: data.title,
      description: data.description,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      priority: data.priority,
      tags: data.tags,
      projectId: data.projectId,
      parentId: data.parentId,
      recurrence: data.recurrence,
    });

    await this.invalidateCaches(userId);

    taskCreated.inc({ priority: task.priority });

    return task;
  }

  async updateTask(userId: string, id: string, data: any) {
    const existing = await this.getTaskById(userId, id);

    await this.assertOwnedRelations(userId, data);

    // `status` transitions are handled separately so the statistics update
    // happens inside the same transaction (and only once, even under
    // concurrent requests).
    const { status: _status, ...fields } = data;
    const update: any = { ...fields };
    if (data.dueDate !== undefined) {
      update.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    }
    if (data.projectId === undefined) {
      delete update.projectId;
    }
    if (data.parentId === undefined) {
      delete update.parentId;
    }

    const becameCompleted =
      data.status === 'COMPLETED' && existing.status !== 'COMPLETED';
    const becameActive =
      data.status === 'ACTIVE' && existing.status === 'COMPLETED';

    let statsChange: 'completed' | 'uncompleted' | null = null;

    await prisma.$transaction(async (tx) => {
      if (becameCompleted) {
        const { count } = await tx.task.updateMany({
          where: { id, userId, status: { not: 'COMPLETED' } },
          data: { ...update, status: 'COMPLETED', completedAt: new Date() },
        });

        if (count > 0) {
          statsChange = 'completed';
        } else {
          // A concurrent request already completed it; still persist the
          // non-status fields the client sent.
          await tx.task.updateMany({ where: { id, userId }, data: update });
        }
        return;
      }

      if (becameActive) {
        const { count } = await tx.task.updateMany({
          where: { id, userId, status: 'COMPLETED' },
          data: { ...update, status: 'ACTIVE', completedAt: null },
        });

        if (count > 0) {
          statsChange = 'uncompleted';
        } else {
          await tx.task.updateMany({ where: { id, userId }, data: update });
        }
        return;
      }

      await tx.task.updateMany({ where: { id, userId }, data: update });
    });

    if (statsChange === 'completed') {
      taskCompleted.inc();
    }
    if (statsChange) {
      await statsService.invalidateCache(userId);
    }
    await this.invalidateCaches(userId);

    return this.getTaskById(userId, id);
  }

  async deleteTask(userId: string, id: string) {
    await this.getTaskById(userId, id);

    await taskRepository.delete(userId, id);

    await this.invalidateCaches(userId);
  }

  async completeTask(userId: string, id: string) {
    const task = await this.getTaskById(userId, id);

    if (task.status === 'COMPLETED') {
      return task;
    }

    // The conditional update makes this idempotent: only the request that
    // actually flips ACTIVE -> COMPLETED invalidates the derived stats cache.
    const completed = await prisma.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { id, userId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return count > 0;
    });

    if (completed) {
      taskCompleted.inc();
      await statsService.invalidateCache(userId);
      await this.spawnNextRecurrence(task);
    }

    await this.invalidateCaches(userId);

    return this.getTaskById(userId, id);
  }

  async restoreTask(userId: string, id: string) {
    await this.getTaskById(userId, id);
    await taskRepository.restore(userId, id);
    await this.invalidateCaches(userId);
    return this.getTaskById(userId, id);
  }

  async bulkTasks(
    userId: string,
    ids: string[],
    action: 'COMPLETE' | 'DELETE' | 'RESTORE',
  ) {
    const result = await taskRepository.bulk(userId, ids, action);

    if (action === 'COMPLETE' && result.count > 0) {
      taskCompleted.inc(result.count);
      await statsService.invalidateCache(userId);
      const completed = await prisma.task.findMany({
        where: { id: { in: ids }, userId, status: 'COMPLETED' },
      });
      await Promise.all(completed.map((task) => this.spawnNextRecurrence(task)));
    }
    if (action === 'RESTORE') {
      await statsService.invalidateCache(userId);
    }

    await this.invalidateCaches(userId);
    return result;
  }

  async reorderTasks(userId: string, ids: string[]) {
    await taskRepository.reorder(userId, ids);
    await this.invalidateCaches(userId);
  }

  /** Creates the next occurrence of a recurring task after completion. */
  private async spawnNextRecurrence(task: { userId: string; recurrence: string; dueDate: Date | null; title: string; description: string | null; priority: Priority; tags: string[]; projectId: string | null; parentId: string | null; }) {
    if (!task.recurrence || task.recurrence === 'NONE' || !task.dueDate) {
      return;
    }

    const next = new Date(task.dueDate);
    if (task.recurrence === 'DAILY') {
      next.setDate(next.getDate() + 1);
    } else if (task.recurrence === 'WEEKLY') {
      next.setDate(next.getDate() + 7);
    } else if (task.recurrence === 'MONTHLY') {
      next.setMonth(next.getMonth() + 1);
    }

    await taskRepository.create({
      userId: task.userId,
      title: task.title,
      description: task.description ?? undefined,
      dueDate: next,
      priority: task.priority,
      tags: task.tags,
      projectId: task.projectId ?? undefined,
      parentId: task.parentId ?? undefined,
      recurrence: task.recurrence as 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY',
    });
  }

  async getCompletedToday(userId: string) {
    const cacheKey = `tasks:${userId}:completed-today`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const tasks = await taskRepository.getCompletedToday(userId);

    await cacheService.set(cacheKey, tasks, 300);

    return tasks;
  }

  async getOverdueTasks(userId: string) {
    return taskRepository.getOverdue(userId);
  }

  private async invalidateCaches(userId: string) {
    await cacheService.invalidatePattern(`tasks:${userId}:*`);
  }
}

export const taskService = new TaskService();
