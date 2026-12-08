import { Router } from 'express';
import { validateRequest } from '@/shared/middleware/validate';
import { authenticate } from '@/shared/middleware/authenticate';
import { authRateLimit } from '@/shared/middleware/rate-limit';
import { authController } from './auth.controller';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from './auth.validators';

const router: Router = Router();

router.post(
  '/register',
  authRateLimit,
  validateRequest(registerSchema),
  authController.register.bind(authController),
);

router.post(
  '/login',
  authRateLimit,
  validateRequest(loginSchema),
  authController.login.bind(authController),
);

router.get('/me', authenticate, authController.me.bind(authController));

router.post(
  '/change-password',
  authenticate,
  authRateLimit,
  validateRequest(changePasswordSchema),
  authController.changePassword.bind(authController),
);

export default router;
