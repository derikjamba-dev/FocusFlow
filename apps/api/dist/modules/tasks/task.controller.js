"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.taskController = exports.TaskController = void 0;
const task_service_1 = require("./task.service");
class TaskController {
    async getTasks(req, res) {
        const { page = 1, limit = 20, status, priority, sortBy = 'createdAt' } = req.query;
        const result = await task_service_1.taskService.getTasks({
            page: Number(page),
            limit: Math.min(Number(limit), 100),
            status: status,
            priority: priority,
            sortBy: sortBy,
        });
        res.json({
            data: result.tasks,
            meta: {
                total: result.total,
                page: Number(page),
                limit: Number(limit),
                totalPages: Math.ceil(result.total / Number(limit)),
                hasMore: result.hasMore,
            },
        });
    }
    async getNextTask(req, res) {
        const task = await task_service_1.taskService.getNextTask();
        res.json({
            data: task,
        });
    }
    async getCompletedToday(req, res) {
        const tasks = await task_service_1.taskService.getCompletedToday();
        res.json({
            data: tasks,
        });
    }
    async getOverdue(req, res) {
        const tasks = await task_service_1.taskService.getOverdueTasks();
        res.json({
            data: tasks,
        });
    }
    async getTask(req, res) {
        const task = await task_service_1.taskService.getTaskById(req.params.id);
        res.json({
            data: task,
        });
    }
    async createTask(req, res) {
        const task = await task_service_1.taskService.createTask(req.body);
        res.status(201).json({
            message: 'Task created successfully',
            data: task,
        });
    }
    async updateTask(req, res) {
        const task = await task_service_1.taskService.updateTask(req.params.id, req.body);
        res.json({
            message: 'Task updated successfully',
            data: task,
        });
    }
    async deleteTask(req, res) {
        await task_service_1.taskService.deleteTask(req.params.id);
        res.json({
            message: 'Task deleted successfully',
        });
    }
    async completeTask(req, res) {
        const task = await task_service_1.taskService.completeTask(req.params.id);
        res.json({
            message: 'Task completed successfully',
            data: task,
        });
    }
}
exports.TaskController = TaskController;
exports.taskController = new TaskController();
//# sourceMappingURL=task.controller.js.map