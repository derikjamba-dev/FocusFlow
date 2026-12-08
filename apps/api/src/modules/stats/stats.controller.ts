import { Request, Response, NextFunction } from 'express';
import { StatsService } from './stats.service';

const statsService = new StatsService();

export class StatsController {
  async getDailyStats(req: Request, res: Response, next: NextFunction) {
    try {
      const { date } = req.query;

      const stats = await statsService.getDailyStats(
        date as string | undefined
      );

      res.json(stats);
    } catch (error) {
      next(error);
    }
  }

  async getStreak(req: Request, res: Response, next: NextFunction) {
    try {
      const streak = await statsService.getStreak();

      res.json(streak);
    } catch (error) {
      next(error);
    }
  }

  async getWeeklySummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await statsService.getWeeklySummary();

      res.json(summary);
    } catch (error) {
      next(error);
    }
  }

  async getMonthlySummary(req: Request, res: Response, next: NextFunction) {
    try {
      const { year, month } = req.query;

      const summary = await statsService.getMonthlySummary(
        year ? Number(year) : undefined,
        month ? Number(month) : undefined
      );

      res.json(summary);
    } catch (error) {
      next(error);
    }
  }

  async getInsights(_req: Request, res: Response, next: NextFunction) {
    try {
      const insights = await statsService.getInsights();
      res.json(insights);
    } catch (error) {
      next(error);
    }
  }

  async exportCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const { from, to } = req.query;
      const csv = await statsService.exportSessionsCsv(
        from as string | undefined,
        to as string | undefined,
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="focusflow-sessions-${new Date().toISOString().slice(0, 10)}.csv"`,
      );
      res.send(csv);
    } catch (error) {
      next(error);
    }
  }
}
