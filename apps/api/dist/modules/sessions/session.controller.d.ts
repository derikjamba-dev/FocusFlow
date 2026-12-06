import { Request, Response, NextFunction } from 'express';
export declare class SessionController {
    startSession(req: Request, res: Response, next: NextFunction): Promise<void>;
    completeSession(req: Request, res: Response, next: NextFunction): Promise<void>;
    getSessions(req: Request, res: Response, next: NextFunction): Promise<void>;
    getSessionById(req: Request, res: Response, next: NextFunction): Promise<void>;
}
//# sourceMappingURL=session.controller.d.ts.map