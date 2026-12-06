import { GetTasksOptions } from './task.repository';
import { Priority } from '@prisma/client';
export declare class TaskService {
    getTasks(options: GetTasksOptions): Promise<{}>;
    getNextTask(): Promise<any>;
    getTaskById(id: string): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    }>;
    createTask(data: {
        title: string;
        dueDate?: string;
        priority?: Priority;
    }): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    }>;
    updateTask(id: string, data: any): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    }>;
    deleteTask(id: string): Promise<void>;
    completeTask(id: string): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    }>;
    getCompletedToday(): Promise<{}>;
    getOverdueTasks(): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    }[]>;
    private invalidateCaches;
}
export declare const taskService: TaskService;
//# sourceMappingURL=task.service.d.ts.map