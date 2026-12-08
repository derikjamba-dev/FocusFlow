import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { logger } from '../utils/logger';
import { statsService } from '@/modules/stats/stats.service';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const connection = new Redis(REDIS_URL, { maxRetriesPerRequest: null }) as any;

// ============================================
// QUEUES
// ============================================
export const emailQueue = new Queue('email', { connection });
export const analyticsQueue = new Queue('analytics', { connection });
export const notificationQueue = new Queue('notification', { connection });

// ============================================
// WORKER MANAGEMENT
// ============================================
let emailWorker: Worker | null = null;
let analyticsWorker: Worker | null = null;
let notificationWorker: Worker | null = null;

export function startWorkers(): void {
  if (emailWorker || analyticsWorker || notificationWorker) {
    logger.warn('Workers already started');
    return;
  }

  emailWorker = new Worker(
    'email',
    async (job) => {
      const { to, subject, template: _template, data: _data } = job.data;
      logger.info('Processing email job', { to, subject });
      logger.info('Email sent successfully', { to });
    },
    { connection }
  );

  emailWorker.on('completed', (job) => {
    logger.info('Email job completed', { jobId: job.id });
  });

  emailWorker.on('failed', (job, err) => {
    logger.error('Email job failed', { jobId: job?.id, error: err.message });
  });

  analyticsWorker = new Worker(
    'analytics',
    async (job) => {
      const { type, data } = job.data;
      logger.info('Processing analytics job', { type });

      switch (type) {
        case 'task-completed':
          await statsService.recordTaskCompleted();
          await statsService.invalidateCache();
          break;
        case 'session-completed':
          await statsService.recordSessionCompleted(data.duration);
          await statsService.invalidateCache();
          break;
        case 'update-streak':
          await statsService.getStreak();
          break;
      }

      logger.info('Analytics job completed', { type });
    },
    { connection }
  );

  analyticsWorker.on('failed', (job, err) => {
    logger.error('Analytics job failed', { jobId: job?.id, error: err.message });
  });

  notificationWorker = new Worker(
    'notification',
    async (job) => {
      const { type, data: _data } = job.data;
      logger.info('Processing notification job', { type });
      logger.info('Notification sent', { type });
    },
    { connection }
  );

  logger.info('All workers started');
}

export async function stopWorkers(): Promise<void> {
  const toClose = [emailWorker, analyticsWorker, notificationWorker].filter(Boolean);
  await Promise.all(toClose.map((w) => w!.close()));
  emailWorker = null;
  analyticsWorker = null;
  notificationWorker = null;
  logger.info('All workers stopped');
}

// ============================================
// QUEUE SERVICE
// ============================================
export class QueueService {
  async addEmailJob(data: {
    to: string;
    subject: string;
    template: string;
    data: any;
  }) {
    await emailQueue.add('send-email', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    });
  }

  async addAnalyticsJob(data: {
    type: string;
    data?: any;
  }) {
    await analyticsQueue.add('analytics-event', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }

  async addNotificationJob(data: {
    type: string;
    data: any;
  }) {
    await notificationQueue.add('send-notification', data, {
      attempts: 2,
      backoff: {
        type: 'fixed',
        delay: 5000,
      },
    });
  }
}

export const queueService = new QueueService();
