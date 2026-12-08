import { prisma } from '@/shared/database/prisma';
import { cacheService } from '@/shared/services/cache.service';
import { statsService } from '@/modules/stats/stats.service';
import { NotFoundError, BadRequestError, ConflictError } from '@/shared/utils/errors';

interface GetSessionsOptions {
  page: number;
  limit: number;
  taskId?: string;
}

interface SessionLike {
  id: string;
  taskId: string | null;
  startedAt: Date;
  endedAt: Date | null;
  pausedAt: Date | null;
  lastResumedAt: Date | null;
  accumulatedSeconds: number;
}

const TASK_SELECT = {
  task: {
    select: {
      id: true,
      title: true,
      priority: true,
    },
  },
} as const;

/** Maximum time a running (or paused) session may stay open before it is auto-closed. */
const MAX_SESSION_HOURS = Number(process.env.SESSION_MAX_HOURS || 6);

export class SessionService {
  private elapsedSeconds(session: SessionLike, at = Date.now()): number {
    const from = session.lastResumedAt ?? session.startedAt;
    return Math.max(0, Math.floor((at - new Date(from).getTime()) / 1000));
  }

  /** Total focused seconds for a session, excluding paused time. */
  private focusedSeconds(session: SessionLike, at = Date.now()): number {
    if (session.pausedAt || session.endedAt) {
      return Math.max(0, session.accumulatedSeconds);
    }
    return session.accumulatedSeconds + this.elapsedSeconds(session, at);
  }

  /**
   * A crashed browser/tab leaves an open session forever, which used to block
   * every future session. Auto-close anything older than MAX_SESSION_HOURS.
   */
  private async expireIfStale(session: SessionLike): Promise<boolean> {
    const reference =
      session.pausedAt ?? session.lastResumedAt ?? session.startedAt;
    const ageHours =
      (Date.now() - new Date(reference).getTime()) / (1000 * 60 * 60);

    if (ageHours < MAX_SESSION_HOURS) {
      return false;
    }

    await prisma.focusSession.update({
      where: { id: session.id },
      data: {
        endedAt: new Date(),
        duration: this.focusedSeconds(session),
        completed: false,
        pausedAt: null,
      },
    });

    await this.invalidateSessionsCache();

    return true;
  }

  async startSession(
    taskId?: string,
    options?: { id?: string; startedAt?: Date },
  ) {
    // Offline-started session replay: the client generated the ID, so an
    // already-created session is simply returned.
    if (options?.id) {
      const existing = await prisma.focusSession.findUnique({
        where: { id: options.id },
        include: TASK_SELECT,
      });
      if (existing) {
        return existing;
      }
    }

    if (taskId) {
      const task = await prisma.task.findFirst({
        where: { id: taskId },
      });

      if (!task) {
        throw new NotFoundError('Task not found');
      }

      if (task.status !== 'ACTIVE') {
        throw new BadRequestError('Cannot start session on completed task');
      }
    }

    const activeSession = await prisma.focusSession.findFirst({
      where: { endedAt: null },
      orderBy: { startedAt: 'desc' },
    });

    if (activeSession) {
      const expired = await this.expireIfStale(activeSession);
      if (!expired) {
        throw new ConflictError('An active session already exists');
      }
    }

    const now = options?.startedAt ?? new Date();
    const session = await prisma.focusSession.create({
      data: {
        id: options?.id,
        taskId,
        startedAt: now,
        lastResumedAt: now,
        duration: 0,
      },
      include: TASK_SELECT,
    });

    await this.invalidateSessionsCache();

    return session;
  }

  async getActiveSession() {
    const activeSession = await prisma.focusSession.findFirst({
      where: { endedAt: null },
      orderBy: { startedAt: 'desc' },
      include: TASK_SELECT,
    });

    if (!activeSession) {
      return null;
    }

    if (await this.expireIfStale(activeSession)) {
      return null;
    }

    // Never expose a running timer as if it were paused.
    return activeSession;
  }

  async pauseSession(sessionId: string, pausedAt?: Date) {
    const session = await prisma.focusSession.findFirst({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.endedAt) {
      throw new BadRequestError('Session already completed');
    }

    if (session.pausedAt) {
      return this.getSessionById(sessionId);
    }

    const pauseTime = pausedAt ?? new Date();
    const accumulatedSeconds = this.focusedSeconds(session, pauseTime.getTime());

    // Conditional update: if a concurrent pause/complete already happened the
    // count is 0 and we must not overwrite the stored accumulated time with a
    // stale value.
    await prisma.focusSession.updateMany({
      where: { id: sessionId, endedAt: null, pausedAt: null },
      data: {
        accumulatedSeconds,
        duration: accumulatedSeconds,
        pausedAt: pauseTime,
      },
    });

    await this.invalidateSessionsCache();

    return this.getSessionById(sessionId);
  }

  async resumeSession(sessionId: string, resumedAt?: Date) {
    const session = await prisma.focusSession.findFirst({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.endedAt) {
      throw new BadRequestError('Session already completed');
    }

    if (!session.pausedAt) {
      return this.getSessionById(sessionId);
    }

    await prisma.focusSession.updateMany({
      where: { id: sessionId, endedAt: null, pausedAt: { not: null } },
      data: {
        pausedAt: null,
        lastResumedAt: resumedAt ?? new Date(),
      },
    });

    await this.invalidateSessionsCache();

    return this.getSessionById(sessionId);
  }

  async completeSession(
    sessionId: string,
    completed = true,
    note?: string,
    endedAtInput?: Date,
  ) {
    const session = await prisma.focusSession.findFirst({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    if (session.endedAt) {
      throw new BadRequestError('Session already completed');
    }

    const endedAt = endedAtInput ?? new Date();
    const duration = this.focusedSeconds(session, endedAt.getTime());

    // One transaction: close the session only if it is still open, bump the
    // task counter and record the daily statistics. Two concurrent completes
    // therefore cannot both count the same session.
    const updatedSession = await prisma.$transaction(async (tx) => {
      const { count } = await tx.focusSession.updateMany({
        where: { id: sessionId, endedAt: null },
        data: {
          endedAt,
          duration,
          completed,
          pausedAt: null,
          ...(note !== undefined ? { note } : {}),
        },
      });

      if (count === 0) {
        return null;
      }

      if (session.taskId) {
        await tx.task.update({
          where: { id: session.taskId },
          data: {
            focusSessionsCount: { increment: 1 },
          },
        });
      }

      return tx.focusSession.findUnique({
        where: { id: sessionId },
        include: TASK_SELECT,
      });
    });

    if (!updatedSession) {
      throw new BadRequestError('Session already completed');
    }

    await this.invalidateSessionsCache();
    await statsService.invalidateCache();

    return updatedSession;
  }

  async updateSessionNote(sessionId: string, note: string | null) {
    const session = await prisma.focusSession.findFirst({
      where: { id: sessionId },
      select: { id: true },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    await prisma.focusSession.update({
      where: { id: sessionId },
      data: { note: note?.trim() ? note.trim() : null },
    });

    await this.invalidateSessionsCache();

    return this.getSessionById(sessionId);
  }

  async getSessions(options: GetSessionsOptions) {
    const { page, limit, taskId } = options;
    const skip = (page - 1) * limit;

    const cacheKey = `sessions:${JSON.stringify(options)}`;
    const cached = await cacheService.get<any>(cacheKey);
    if (cached) {
      return cached;
    }

    const where = {
      // Only finished sessions belong in the history list.
      endedAt: { not: null },
      ...(taskId && { taskId }),
    };

    const [sessions, total] = await Promise.all([
      prisma.focusSession.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: TASK_SELECT,
      }),
      prisma.focusSession.count({ where }),
    ]);

    const result = {
      data: sessions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasMore: total > skip + limit,
      },
    };

    await cacheService.set(cacheKey, result, 60);

    return result;
  }

  async getSessionById(sessionId: string) {
    const session = await prisma.focusSession.findFirst({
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
      throw new NotFoundError('Session not found');
    }

    return session;
  }

  private async invalidateSessionsCache() {
    await cacheService.invalidatePattern('sessions:*');
  }
}
