import { Queue } from 'bullmq';
export declare const emailQueue: Queue<any, any, string, any, any, string>;
export declare const analyticsQueue: Queue<any, any, string, any, any, string>;
export declare const notificationQueue: Queue<any, any, string, any, any, string>;
export declare function startWorkers(): void;
export declare function stopWorkers(): Promise<void>;
export declare class QueueService {
    addEmailJob(data: {
        to: string;
        subject: string;
        template: string;
        data: any;
    }): Promise<void>;
    addAnalyticsJob(data: {
        type: string;
        data?: any;
    }): Promise<void>;
    addNotificationJob(data: {
        type: string;
        data: any;
    }): Promise<void>;
}
export declare const queueService: QueueService;
//# sourceMappingURL=queue.service.d.ts.map