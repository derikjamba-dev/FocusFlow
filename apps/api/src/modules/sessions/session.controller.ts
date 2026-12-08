import { Request, Response, NextFunction } from 'express';
import { SessionService } from './session.service';
import { currentUserId } from '@/shared/middleware/authenticate';
import { focusSessionStarted, focusSessionCompleted } from '@/shared/utils/metrics';

const sessionService = new SessionService();

export class SessionController {
  async startSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { taskId, id, startedAt } = req.body;

      const session = await sessionService.startSession(currentUserId(res), taskId, {
        id,
        startedAt: startedAt ? new Date(startedAt) : undefined,
      });

      focusSessionStarted.inc();

      res.status(201).json(session);
    } catch (error) {
      next(error);
    }
  }

  async getActiveSession(req: Request, res: Response, next: NextFunction) {
    try {
      const session = await sessionService.getActiveSession(currentUserId(res));

      res.json({ data: session });
    } catch (error) {
      next(error);
    }
  }

  async pauseSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const pausedAt = req.body?.pausedAt ? new Date(req.body.pausedAt) : undefined;

      const session = await sessionService.pauseSession(currentUserId(res), id, pausedAt);

      res.json(session);
    } catch (error) {
      next(error);
    }
  }

  async resumeSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const resumedAt = req.body?.resumedAt ? new Date(req.body.resumedAt) : undefined;

      const session = await sessionService.resumeSession(currentUserId(res), id, resumedAt);

      res.json(session);
    } catch (error) {
      next(error);
    }
  }

  async completeSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const completed = req.body?.completed !== false;
      const note = req.body?.note as string | undefined;
      const endedAt = req.body?.endedAt ? new Date(req.body.endedAt) : undefined;

      const session = await sessionService.completeSession(currentUserId(res), id, completed, note, endedAt);

      focusSessionCompleted.inc();

      res.json(session);
    } catch (error) {
      next(error);
    }
  }

  async updateSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { note } = req.body;
      const session = await sessionService.updateSessionNote(currentUserId(res), id, note);
      res.json(session);
    } catch (error) {
      next(error);
    }
  }

  async getSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const { page = 1, limit = 20, taskId } = req.query;

      const result = await sessionService.getSessions({
        userId: currentUserId(res),
        page: Number(page),
        limit: Math.min(Number(limit), 100),
        taskId: taskId as string | undefined,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getSessionById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const session = await sessionService.getSessionById(currentUserId(res), id);

      res.json(session);
    } catch (error) {
      next(error);
    }
  }
}

