import { Router } from 'express';
import { validateRequest } from '@/shared/middleware/validate';
import { authenticate } from '@/shared/middleware/authenticate';
import { apiRateLimit, authRateLimit } from '@/shared/middleware/rate-limit';
import { authController } from './auth.controller';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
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

router.patch(
  '/me',
  authenticate,
  apiRateLimit,
  validateRequest(updateProfileSchema),
  authController.updateProfile.bind(authController),
);

router.post(
  '/change-password',
  authenticate,
  authRateLimit,
  validateRequest(changePasswordSchema),
  authController.changePassword.bind(authController),
);

export default router;
