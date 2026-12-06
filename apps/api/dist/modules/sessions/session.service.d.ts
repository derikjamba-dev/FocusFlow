interface GetSessionsOptions {
    page: number;
    limit: number;
    taskId?: string;
}
export declare class SessionService {
    startSession(taskId?: string): Promise<{
        task: {
            priority: import(".prisma/client").$Enums.Priority;
            id: string;
            title: string;
        } | null;
    } & {
        id: string;
        completed: boolean;
        taskId: string | null;
        startedAt: Date;
        endedAt: Date | null;
        duration: number;
    }>;
    completeSession(sessionId: string): Promise<{
        task: {
            priority: import(".prisma/client").$Enums.Priority;
            id: string;
            title: string;
        } | null;
    } & {
        id: string;
        completed: boolean;
        taskId: string | null;
        startedAt: Date;
        endedAt: Date | null;
        duration: number;
    }>;
    getSessions(options: GetSessionsOptions): Promise<any>;
    getSessionById(sessionId: string): Promise<{
        task: {
            priority: import(".prisma/client").$Enums.Priority;
            id: string;
            title: string;
            dueDate: Date | null;
        } | null;
    } & {
        id: string;
        completed: boolean;
        taskId: string | null;
        startedAt: Date;
        endedAt: Date | null;
        duration: number;
    }>;
}
export {};
//# sourceMappingURL=session.service.d.ts.map