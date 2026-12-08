import { Router } from 'express';
import { validateRequest } from '@/shared/middleware/validate';
import { apiRateLimit } from '@/shared/middleware/rate-limit';
import { SessionController } from './session.controller';
import {
  startSessionSchema,
  completeSessionSchema,
  updateSessionSchema,
  pauseSessionSchema,
  resumeSessionSchema,
  sessionIdSchema,
  sessionQuerySchema,
} from './session.validators';

const router: Router = Router();
const controller = new SessionController();

router.post(
  '/',
  apiRateLimit,
  validateRequest(startSessionSchema),
  controller.startSession.bind(controller)
);

// Must be registered before `/:id` so "active" is not parsed as an id.
router.get(
  '/active',
  apiRateLimit,
  controller.getActiveSession.bind(controller)
);

router.post(
  '/:id/pause',
  apiRateLimit,
  validateRequest(pauseSessionSchema),
  controller.pauseSession.bind(controller)
);

router.post(
  '/:id/resume',
  apiRateLimit,
  validateRequest(resumeSessionSchema),
  controller.resumeSession.bind(controller)
);

router.post(
  '/:id/complete',
  apiRateLimit,
  validateRequest(completeSessionSchema),
  controller.completeSession.bind(controller)
);

router.patch(
  '/:id',
  apiRateLimit,
  validateRequest(updateSessionSchema),
  controller.updateSession.bind(controller)
);

router.get(
  '/',
  apiRateLimit,
  validateRequest(sessionQuerySchema),
  controller.getSessions.bind(controller)
);

router.get(
  '/:id',
  apiRateLimit,
  validateRequest(sessionIdSchema),
  controller.getSessionById.bind(controller)
);

export default router;
