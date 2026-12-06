"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.queueService = exports.QueueService = exports.notificationQueue = exports.analyticsQueue = exports.emailQueue = void 0;
exports.startWorkers = startWorkers;
exports.stopWorkers = stopWorkers;
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const logger_1 = require("../utils/logger");
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new ioredis_1.default(REDIS_URL, { maxRetriesPerRequest: null });
// ============================================
// QUEUES
// ============================================
exports.emailQueue = new bullmq_1.Queue('email', { connection });
exports.analyticsQueue = new bullmq_1.Queue('analytics', { connection });
exports.notificationQueue = new bullmq_1.Queue('notification', { connection });
// ============================================
// WORKER MANAGEMENT
// ============================================
let emailWorker = null;
let analyticsWorker = null;
let notificationWorker = null;
function startWorkers() {
    if (emailWorker || analyticsWorker || notificationWorker) {
        logger_1.logger.warn('Workers already started');
        return;
    }
    emailWorker = new bullmq_1.Worker('email', async (job) => {
        const { to, subject, template, data } = job.data;
        logger_1.logger.info('Processing email job', { to, subject });
        logger_1.logger.info('Email sent successfully', { to });
    }, { connection });
    emailWorker.on('completed', (job) => {
        logger_1.logger.info('Email job completed', { jobId: job.id });
    });
    emailWorker.on('failed', (job, err) => {
        logger_1.logger.error('Email job failed', { jobId: job?.id, error: err.message });
    });
    analyticsWorker = new bullmq_1.Worker('analytics', async (job) => {
        const { type, data } = job.data;
        logger_1.logger.info('Processing analytics job', { type });
        switch (type) {
            case 'task-completed':
                await updateDailyStats('task');
                break;
            case 'session-completed':
                await updateDailyStats('session', data.duration);
                break;
            case 'update-streak':
                await calculateStreak();
                break;
        }
        logger_1.logger.info('Analytics job completed', { type });
    }, { connection });
    analyticsWorker.on('failed', (job, err) => {
        logger_1.logger.error('Analytics job failed', { jobId: job?.id, error: err.message });
    });
    notificationWorker = new bullmq_1.Worker('notification', async (job) => {
        const { type, data } = job.data;
        logger_1.logger.info('Processing notification job', { type });
        logger_1.logger.info('Notification sent', { type });
    }, { connection });
    logger_1.logger.info('All workers started');
}
async function stopWorkers() {
    const toClose = [emailWorker, analyticsWorker, notificationWorker].filter(Boolean);
    await Promise.all(toClose.map((w) => w.close()));
    emailWorker = null;
    analyticsWorker = null;
    notificationWorker = null;
    logger_1.logger.info('All workers stopped');
}
// ============================================
// HELPER FUNCTIONS
// ============================================
async function updateDailyStats(type, duration) {
    const { prisma } = await Promise.resolve().then(() => __importStar(require('../database/prisma')));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    await prisma.dailyStat.upsert({
        where: {
            date: today,
        },
        update: {
            tasksCompleted: type === 'task' ? { increment: 1 } : undefined,
            focusSessions: type === 'session' ? { increment: 1 } : undefined,
            focusMinutes: type === 'session' && duration
                ? { increment: Math.floor(duration / 60) }
                : undefined,
        },
        create: {
            date: today,
            tasksCompleted: type === 'task' ? 1 : 0,
            focusSessions: type === 'session' ? 1 : 0,
            focusMinutes: type === 'session' && duration ? Math.floor(duration / 60) : 0,
            streakCount: 0,
        },
    });
    const { redis } = await Promise.resolve().then(() => __importStar(require('../database/redis')));
    const dateStr = new Date().toISOString().split('T')[0];
    await redis.del(`stats:${dateStr}`);
    await redis.del('stats:streak');
    await redis.del('stats:weekly');
}
async function calculateStreak() {
    const { prisma } = await Promise.resolve().then(() => __importStar(require('../database/prisma')));
    const stats = await prisma.dailyStat.findMany({
        orderBy: { date: 'desc' },
        take: 365,
    });
    if (stats.length === 0)
        return;
    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < stats.length; i++) {
        const statDate = new Date(stats[i].date);
        statDate.setHours(0, 0, 0, 0);
        const expectedDate = new Date(today);
        expectedDate.setDate(today.getDate() - i);
        expectedDate.setHours(0, 0, 0, 0);
        if (statDate.getTime() !== expectedDate.getTime()) {
            break;
        }
        if (stats[i].tasksCompleted > 0) {
            currentStreak++;
        }
        else {
            break;
        }
    }
    const todayStat = stats[0];
    if (todayStat && new Date(todayStat.date).getTime() === today.getTime()) {
        await prisma.dailyStat.update({
            where: { id: todayStat.id },
            data: { streakCount: currentStreak },
        });
    }
}
// ============================================
// QUEUE SERVICE
// ============================================
class QueueService {
    async addEmailJob(data) {
        await exports.emailQueue.add('send-email', data, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 1000,
            },
        });
    }
    async addAnalyticsJob(data) {
        await exports.analyticsQueue.add('analytics-event', data, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
        });
    }
    async addNotificationJob(data) {
        await exports.notificationQueue.add('send-notification', data, {
            attempts: 2,
            backoff: {
                type: 'fixed',
                delay: 5000,
            },
        });
    }
}
exports.QueueService = QueueService;
exports.queueService = new QueueService();
//# sourceMappingURL=queue.service.js.map