import morgan from 'morgan';
import { logger, logStream } from '../utils/logger';
import { redactForLog } from '../utils/safe-log';
import { Request, Response, NextFunction } from 'express';

// Custom tokens. The authenticated id lives in res.locals, not req.user.
morgan.token('user-id', (_tokens, _req, res) => {
  return ((res as Response | undefined)?.locals?.userId as string | undefined) || 'anonymous';
});
morgan.token('path', (req) => (req as Request).path);

export const requestLogger = morgan(
  ':method :path :status :response-time ms - :user-id',
  {
    stream: logStream,
    skip: (req) => req.url === '/health' || req.url === '/metrics',
  }
);

// Detailed error logging middleware. Kept for callers that use it directly.
export function errorLogger(err: Error, req: Request, res: Response, next: NextFunction) {
  logger.error('Request error', {
    error: err.message,
    stack: err.stack,
    method: req.method,
    url: req.path,
    body: redactForLog(req.body),
    userId: (res.locals.userId as string | undefined) ?? undefined,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  next(err);
}
