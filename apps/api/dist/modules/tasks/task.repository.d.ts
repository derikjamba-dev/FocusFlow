import { Priority, TaskStatus } from '@prisma/client';
export interface GetTasksOptions {
    page: number;
    limit: number;
    status?: TaskStatus;
    priority?: Priority;
    sortBy?: string;
}
export declare class TaskRepository {
    findNextTask(): Promise<any>;
    findMany(options: GetTasksOptions): Promise<{
        tasks: {
            status: import(".prisma/client").$Enums.TaskStatus;
            priority: import(".prisma/client").$Enums.Priority;
            createdAt: Date;
            id: string;
            title: string;
            dueDate: Date | null;
            updatedAt: Date;
            completedAt: Date | null;
            focusSessionsCount: number;
        }[];
        total: number;
        hasMore: boolean;
    }>;
    findById(id: string): Promise<{
        status: import(".prisma/client").$Enums.TaskStatus;
        priority: import(".prisma/client").$Enums.Priority;
        createdAt: Date;
        id: string;
        title: string;
        dueDate: Date | null;
        updatedAt: Date;
        completedAt: Date | null;
        focusSessionsCount: number;
    } | null>;
    create(data: {
        title: string;
        dueDate?: Date;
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
    update(id: string, data: any): Promise<import(".prisma/client").Prisma.BatchPayload>;
    delete(id: string): Promise<import(".prisma/client").Prisma.BatchPayload>;
    complete(id: string): Promise<import(".prisma/client").Prisma.BatchPayload>;
    incrementSessionCount(id: string): Promise<{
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
    getCompletedToday(): Promise<{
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
    getOverdue(): Promise<{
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
}
export declare const taskRepository: TaskRepository;
//# sourceMappingURL=task.repository.d.ts.map