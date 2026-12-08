import { Router } from 'express';
import {
  createProjectRequestSchema,
  idRequestSchema,
  updateProjectRequestSchema,
} from '@focusflow/types';
import { validateRequest } from '@/shared/middleware/validate';
import { apiRateLimit } from '@/shared/middleware/rate-limit';
import { projectController } from './project.controller';

const router: Router = Router();

router.get('/', apiRateLimit, projectController.list.bind(projectController));

router.post(
  '/',
  apiRateLimit,
  validateRequest(createProjectRequestSchema),
  projectController.create.bind(projectController)
);

router.patch(
  '/:id',
  apiRateLimit,
  validateRequest(updateProjectRequestSchema),
  projectController.update.bind(projectController)
);

router.delete(
  '/:id',
  apiRateLimit,
  validateRequest(idRequestSchema),
  projectController.delete.bind(projectController)
);

export default router;
