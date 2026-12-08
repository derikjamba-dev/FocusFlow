import { Router } from 'express';
import { StatsController } from './stats.controller';
import { validateRequest } from '@/shared/middleware/validate';
import { apiRateLimit } from '@/shared/middleware/rate-limit';
import { dailyStatsQuerySchema, exportStatsQuerySchema, monthlyStatsQuerySchema } from './stats.validators';

const router: Router = Router();
const controller = new StatsController();

router.get(
  '/daily',
  apiRateLimit,
  validateRequest(dailyStatsQuerySchema),
  controller.getDailyStats.bind(controller)
);

router.get('/streak', apiRateLimit, controller.getStreak.bind(controller));

router.get('/weekly', apiRateLimit, controller.getWeeklySummary.bind(controller));

router.get(
  '/monthly',
  apiRateLimit,
  validateRequest(monthlyStatsQuerySchema),
  controller.getMonthlySummary.bind(controller)
);

router.get('/insights', apiRateLimit, controller.getInsights.bind(controller));

router.get(
  '/export',
  apiRateLimit,
  validateRequest(exportStatsQuerySchema),
  controller.exportCsv.bind(controller)
);

export default router;
