import { taskRepository, GetTasksOptions, TASK_SORT_FIELDS } from './task.repository';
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
    const cacheKey = `tasks:${JSON.stringify(normalized)}`;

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
    title: string;
    dueDate?: string;
    priority?: Priority;
  }) {
    const task = await taskRepository.create({
      title: data.title,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      priority: data.priority,
    });

    await this.invalidateCaches();

    taskCreated.inc({ priority: task.priority });

    return task;
  }

  async updateTask(id: string, data: any) {
    const existing = await this.getTaskById(id);

    const update: any = { ...data };
    if (data.dueDate !== undefined) {
      update.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    }

    const becameCompleted =
      data.status === 'COMPLETED' && existing.status !== 'COMPLETED';
    const becameActive =
      data.status === 'ACTIVE' && existing.status === 'COMPLETED';

    if (becameCompleted) {
      update.completedAt = new Date();
    }
    if (becameActive) {
      update.completedAt = null;
    }

    await taskRepository.update(id, update);

    if (becameCompleted) {
      await statsService.recordTaskCompleted();
      taskCompleted.inc();
    } else if (becameActive) {
      await statsService.recordTaskUncompleted(existing.completedAt ?? new Date());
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

    // Only the transition ACTIVE -> COMPLETED increments statistics, which
    // keeps the operation idempotent under retries/concurrent requests.
    const { count } = await taskRepository.complete(id);

    if (count > 0) {
      await statsService.recordTaskCompleted();
      taskCompleted.inc();
    }

    await this.invalidateCaches();

    return this.getTaskById(id);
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
