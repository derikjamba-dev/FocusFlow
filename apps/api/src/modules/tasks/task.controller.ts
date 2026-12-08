import { Request, Response } from 'express';
import { taskService } from './task.service';
import { currentUserId } from '@/shared/middleware/authenticate';

export class TaskController {
  async getTasks(req: Request, res: Response) {
    const {
      page = 1,
      limit = 20,
      status,
      priority,
      projectId,
      search,
      sortBy = 'createdAt',
    } = req.query;

    const result: any = await taskService.getTasks({
      userId: currentUserId(res),
      page: Number(page),
      limit: Math.min(Number(limit), 100),
      status: status as any,
      priority: priority as any,
      projectId: projectId as string | undefined,
      search: search as string | undefined,
      sortBy: sortBy as string,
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

  async getNextTask(req: Request, res: Response) {
    const task = await taskService.getNextTask(currentUserId(res));

    res.json({
      data: task,
    });
  }

  async getCompletedToday(req: Request, res: Response) {
    const tasks = await taskService.getCompletedToday(currentUserId(res));

    res.json({
      data: tasks,
    });
  }

  async getOverdue(req: Request, res: Response) {
    const tasks = await taskService.getOverdueTasks(currentUserId(res));

    res.json({
      data: tasks,
    });
  }

  async getTask(req: Request, res: Response) {
    const task = await taskService.getTaskById(currentUserId(res), req.params.id);

    res.json({
      data: task,
    });
  }

  async createTask(req: Request, res: Response) {
    const task = await taskService.createTask(currentUserId(res), req.body);

    res.status(201).json({
      message: 'Task created successfully',
      data: task,
    });
  }

  async updateTask(req: Request, res: Response) {
    const task = await taskService.updateTask(currentUserId(res), req.params.id, req.body);

    res.json({
      message: 'Task updated successfully',
      data: task,
    });
  }

  async deleteTask(req: Request, res: Response) {
    await taskService.deleteTask(currentUserId(res), req.params.id);

    res.json({
      message: 'Task deleted successfully',
    });
  }

  async completeTask(req: Request, res: Response) {
    const task = await taskService.completeTask(currentUserId(res), req.params.id);

    res.json({
      message: 'Task completed successfully',
      data: task,
    });
  }

  async restoreTask(req: Request, res: Response) {
    const task = await taskService.restoreTask(currentUserId(res), req.params.id);

    res.json({
      message: 'Task restored successfully',
      data: task,
    });
  }

  async bulkTasks(req: Request, res: Response) {
    const { ids, action } = req.body;
    const result = await taskService.bulkTasks(currentUserId(res), ids, action);

    res.json({
      message: `${result.count} task(s) updated`,
      count: result.count,
    });
  }

  async reorderTasks(req: Request, res: Response) {
    await taskService.reorderTasks(currentUserId(res), req.body.ids);

    res.json({ message: 'Tasks reordered successfully' });
  }
}

export const taskController = new TaskController();

