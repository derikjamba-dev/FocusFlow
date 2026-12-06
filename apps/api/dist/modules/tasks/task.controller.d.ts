import { Request, Response } from 'express';
export declare class TaskController {
    getTasks(req: Request, res: Response): Promise<void>;
    getNextTask(req: Request, res: Response): Promise<void>;
    getCompletedToday(req: Request, res: Response): Promise<void>;
    getOverdue(req: Request, res: Response): Promise<void>;
    getTask(req: Request, res: Response): Promise<void>;
    createTask(req: Request, res: Response): Promise<void>;
    updateTask(req: Request, res: Response): Promise<void>;
    deleteTask(req: Request, res: Response): Promise<void>;
    completeTask(req: Request, res: Response): Promise<void>;
}
export declare const taskController: TaskController;
//# sourceMappingURL=task.controller.d.ts.map