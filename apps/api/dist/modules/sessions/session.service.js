"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionService = void 0;
const prisma_1 = require("../../shared/database/prisma");
const redis_1 = require("../../shared/database/redis");
const errors_1 = require("../../shared/utils/errors");
class SessionService {
    async startSession(taskId) {
        if (taskId) {
            const task = await prisma_1.prisma.task.findFirst({
                where: { id: taskId },
            });
            if (!task) {
                throw new errors_1.NotFoundError('Task not found');
            }
            if (task.status !== 'ACTIVE') {
                throw new errors_1.BadRequestError('Cannot start session on completed task');
            }
        }
        const activeSession = await prisma_1.prisma.focusSession.findFirst({
            where: {
                endedAt: null,
            },
        });
        if (activeSession) {
            throw new errors_1.BadRequestError('An active session already exists');
        }
        const session = await prisma_1.prisma.focusSession.create({
            data: {
                taskId,
                startedAt: new Date(),
                duration: 0,
            },
            include: {
                task: {
                    select: {
                        id: true,
                        title: true,
                        priority: true,
                    },
                },
            },
        });
        await redis_1.redis.del('sessions');
        return session;
    }
    async completeSession(sessionId) {
        const session = await prisma_1.prisma.focusSession.findFirst({
            where: { id: sessionId },
        });
        if (!session) {
            throw new errors_1.NotFoundError('Session not found');
        }
        if (session.endedAt) {
            throw new errors_1.BadRequestError('Session already completed');
        }
        const now = new Date();
        const duration = Math.floor((now.getTime() - session.startedAt.getTime()) / 1000);
        const updatedSession = await prisma_1.prisma.focusSession.update({
            where: { id: sessionId },
            data: {
                endedAt: now,
                duration,
                completed: true,
            },
            include: {
                task: {
                    select: {
                        id: true,
                        title: true,
                        priority: true,
                    },
                },
            },
        });
        if (session.taskId) {
            await prisma_1.prisma.task.update({
                where: { id: session.taskId },
                data: {
                    focusSessionsCount: { increment: 1 },
                },
            });
        }
        const today = new Date().toISOString().split('T')[0];
        await prisma_1.prisma.dailyStat.upsert({
            where: {
                date: new Date(today),
            },
            update: {
                focusSessions: { increment: 1 },
                focusMinutes: { increment: Math.floor(duration / 60) },
            },
            create: {
                date: new Date(today),
                focusSessions: 1,
                focusMinutes: Math.floor(duration / 60),
                tasksCompleted: 0,
                streakCount: 0,
            },
        });
        await redis_1.redis.del('sessions');
        await redis_1.redis.del(`stats:${today}`);
        return updatedSession;
    }
    async getSessions(options) {
        const { page, limit, taskId } = options;
        const skip = (page - 1) * limit;
        const cacheKey = `sessions:${JSON.stringify(options)}`;
        const cached = await redis_1.redis.get(cacheKey);
        if (cached) {
            return JSON.parse(cached);
        }
        const [sessions, total] = await Promise.all([
            prisma_1.prisma.focusSession.findMany({
                where: {
                    ...(taskId && { taskId }),
                },
                skip,
                take: limit,
                orderBy: { startedAt: 'desc' },
                include: {
                    task: {
                        select: {
                            id: true,
                            title: true,
                            priority: true,
                        },
                    },
                },
            }),
            prisma_1.prisma.focusSession.count({
                where: {
                    ...(taskId && { taskId }),
                },
            }),
        ]);
        const result = {
            data: sessions,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
        await redis_1.redis.setex(cacheKey, 60, JSON.stringify(result));
        return result;
    }
    async getSessionById(sessionId) {
        const session = await prisma_1.prisma.focusSession.findFirst({
            where: { id: sessionId },
            include: {
                task: {
                    select: {
                        id: true,
                        title: true,
                        priority: true,
                        dueDate: true,
                    },
                },
            },
        });
        if (!session) {
            throw new errors_1.NotFoundError('Session not found');
        }
        return session;
    }
}
exports.SessionService = SessionService;
//# sourceMappingURL=session.service.js.map