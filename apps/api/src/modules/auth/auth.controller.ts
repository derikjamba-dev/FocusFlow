import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { currentUserId } from '@/shared/middleware/authenticate';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(req.body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async me(_req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.me(currentUserId(res));
      res.json({ data: user });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.updateProfile(
        currentUserId(res),
        req.body,
      );
      res.json({ data: user });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.changePassword(
        currentUserId(res),
        req.body,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
