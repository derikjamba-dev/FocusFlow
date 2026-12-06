import { Request, Response, NextFunction } from 'express';
export declare class StatsController {
    getDailyStats(req: Request, res: Response, next: NextFunction): Promise<void>;
    getStreak(req: Request, res: Response, next: NextFunction): Promise<void>;
    getWeeklySummary(req: Request, res: Response, next: NextFunction): Promise<void>;
    getMonthlySummary(req: Request, res: Response, next: NextFunction): Promise<void>;
}
//# sourceMappingURL=stats.controller.d.ts.map