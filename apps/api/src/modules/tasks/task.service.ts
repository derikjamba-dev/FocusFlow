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
    };    const cacheKey = `tasks:${JSON.stringify(normalized)}`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await taskRepository.findMany(normalized);

    await cacheService.set(cacheKey, result, 300);

    return result;
  }

  async getNextTask() {
    const cacheKey = 'tasks:next';

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const task = await taskRepository.findNextTask();

    if (task) {
      await cacheService.set(cacheKey, task, 300);
    }

    return task;
  }

  async getTaskById(id: string) {
    const task = await taskRepository.findById(id);

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    return task;
  }

  async createTask(data: {
    id?: string;
    title: string;
    description?: string;
    dueDate?: string;
    priority?: Priority;
    tags?: string[];
    projectId?: string;
    parentId?: string;
    recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  }) {
    // Offline-created tasks arrive with a client-generated UUID. If a previous
    // attempt reached the server but its response was lost, replaying the
    // request must not fail with a unique-constraint error.
    if (data.id) {
      const existing = await taskRepository.findById(data.id);
      if (existing) {
        return existing;
      }
    }

    const task = await taskRepository.create({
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

    await this.invalidateCaches();

    taskCreated.inc({ priority: task.priority });

    return task;
  }

  async updateTask(id: string, data: any) {
    const existing = await this.getTaskById(id);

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
          where: { id, status: { not: 'COMPLETED' } },
          data: { ...update, status: 'COMPLETED', completedAt: new Date() },
        });

        if (count > 0) {
          statsChange = 'completed';
        } else {
          // A concurrent request already completed it; still persist the
          // non-status fields the client sent.
          await tx.task.updateMany({ where: { id }, data: update });
        }
        return;
      }

      if (becameActive) {
        const { count } = await tx.task.updateMany({
          where: { id, status: 'COMPLETED' },
          data: { ...update, status: 'ACTIVE', completedAt: null },
        });

        if (count > 0) {
          statsChange = 'uncompleted';
        } else {
          await tx.task.updateMany({ where: { id }, data: update });
        }
        return;
      }

      await tx.task.updateMany({ where: { id }, data: update });
    });

    if (statsChange === 'completed') {
      taskCompleted.inc();
    }
    if (statsChange) {
      await statsService.invalidateCache();
    }
    await this.invalidateCaches();

    return this.getTaskById(id);
  }

  async deleteTask(id: string) {
    await this.getTaskById(id);

    await taskRepository.delete(id);

    await this.invalidateCaches();
  }

  async completeTask(id: string) {
    const task = await this.getTaskById(id);

    if (task.status === 'COMPLETED') {
      return task;
    }

    // The conditional update makes this idempotent: only the request that
    // actually flips ACTIVE -> COMPLETED invalidates the derived stats cache.
    const completed = await prisma.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { id, status: 'ACTIVE' },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return count > 0;
    });

    if (completed) {
      taskCompleted.inc();
      await statsService.invalidateCache();
      await this.spawnNextRecurrence(task);
    }

    await this.invalidateCaches();

    return this.getTaskById(id);
  }

  async restoreTask(id: string) {
    await this.getTaskById(id);
    await taskRepository.restore(id);
    await this.invalidateCaches();
    return this.getTaskById(id);
  }

  async bulkTasks(ids: string[], action: 'COMPLETE' | 'DELETE' | 'RESTORE') {
    const result = await taskRepository.bulk(ids, action);

    if (action === 'COMPLETE' && result.count > 0) {
      taskCompleted.inc(result.count);
      await statsService.invalidateCache();
      const completed = await prisma.task.findMany({
        where: { id: { in: ids }, status: 'COMPLETED' },
      });
      await Promise.all(completed.map((task) => this.spawnNextRecurrence(task)));
    }
    if (action === 'RESTORE') {
      await statsService.invalidateCache();
    }

    await this.invalidateCaches();
    return result;
  }

  async reorderTasks(ids: string[]) {
    await taskRepository.reorder(ids);
    await this.invalidateCaches();
  }

  /** Creates the next occurrence of a recurring task after completion. */
  private async spawnNextRecurrence(task: { recurrence: string; dueDate: Date | null; title: string; description: string | null; priority: Priority; tags: string[]; projectId: string | null; parentId: string | null; }) {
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

  async getCompletedToday() {
    const cacheKey = 'tasks:completed-today';

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const tasks = await taskRepository.getCompletedToday();

    await cacheService.set(cacheKey, tasks, 300);

    return tasks;
  }

  async getOverdueTasks() {
    return taskRepository.getOverdue();
  }

  private async invalidateCaches() {
    await cacheService.invalidatePattern('tasks:*');
  }
}

export const taskService = new TaskService();
