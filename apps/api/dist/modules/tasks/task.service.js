"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.taskService = exports.TaskService = void 0;
const task_repository_1 = require("./task.repository");
const cache_service_1 = require("../../shared/services/cache.service");
const queue_service_1 = require("../../shared/queues/queue.service");
const errors_1 = require("../../shared/utils/errors");
const metrics_1 = require("../../shared/utils/metrics");
class TaskService {
    async getTasks(options) {
        const cacheKey = `tasks:${JSON.stringify(options)}`;
        const cached = await cache_service_1.cacheService.get(cacheKey);
        if (cached) {
            return cached;
        }
        const result = await task_repository_1.taskRepository.findMany(options);
        await cache_service_1.cacheService.set(cacheKey, result, 300);
        return result;
    }
    async getNextTask() {
        const cacheKey = 'tasks:next';
        const cached = await cache_service_1.cacheService.get(cacheKey);
        if (cached) {
            return cached;
        }
        const task = await task_repository_1.taskRepository.findNextTask();
        if (task) {
            await cache_service_1.cacheService.set(cacheKey, task, 300);
        }
        return task;
    }
    async getTaskById(id) {
        const task = await task_repository_1.taskRepository.findById(id);
        if (!task) {
            throw new errors_1.NotFoundError('Task not found');
        }
        return task;
    }
    async createTask(data) {
        const task = await task_repository_1.taskRepository.create({
            title: data.title,
            dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
            priority: data.priority,
        });
        await this.invalidateCaches();
        metrics_1.taskCreated.inc({ priority: task.priority });
        return task;
    }
    async updateTask(id, data) {
        await this.getTaskById(id);
        await task_repository_1.taskRepository.update(id, data);
        await this.invalidateCaches();
        return this.getTaskById(id);
    }
    async deleteTask(id) {
        await this.getTaskById(id);
        await task_repository_1.taskRepository.delete(id);
        await this.invalidateCaches();
    }
    async completeTask(id) {
        const task = await this.getTaskById(id);
        if (task.status === 'COMPLETED') {
            return task;
        }
        await task_repository_1.taskRepository.complete(id);
        await queue_service_1.queueService.addAnalyticsJob({
            type: 'task-completed',
            data: { taskId: id },
        });
        await queue_service_1.queueService.addAnalyticsJob({
            type: 'update-streak',
        });
        await this.invalidateCaches();
        metrics_1.taskCompleted.inc();
        return this.getTaskById(id);
    }
    async getCompletedToday() {
        const cacheKey = 'tasks:completed-today';
        const cached = await cache_service_1.cacheService.get(cacheKey);
        if (cached) {
            return cached;
        }
        const tasks = await task_repository_1.taskRepository.getCompletedToday();
        await cache_service_1.cacheService.set(cacheKey, tasks, 300);
        return tasks;
    }
    async getOverdueTasks() {
        return task_repository_1.taskRepository.getOverdue();
    }
    async invalidateCaches() {
        await cache_service_1.cacheService.invalidatePattern('tasks:*');
    }
}
exports.TaskService = TaskService;
exports.taskService = new TaskService();
//# sourceMappingURL=task.service.js.map