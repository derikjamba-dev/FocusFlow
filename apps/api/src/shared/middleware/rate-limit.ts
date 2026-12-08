import { rateLimit } from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redis } from '../database/redis';

export const createRateLimiter = (options: {
  max: number;
  windowMs: number;
  keyPrefix?: string;
  message?: string;
}) => {
  const sendCommand = (...args: string[]): Promise<any> =>
    (redis.call as any)(...args);

  return rateLimit({
    store: new RedisStore({
      sendCommand,
      prefix: options.keyPrefix || 'rl:',
    }),
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: options.message || 'Too many requests, please try again later.' },
    skipSuccessfulRequests: false,
  });
};

export const apiRateLimit = createRateLimiter({
  max: 100,
  windowMs: 60 * 1000, // 1 minute
  keyPrefix: 'rl:api:',
});

export const premiumRateLimit = createRateLimiter({
  max: 500,
  windowMs: 60 * 1000, // 1 minute
  keyPrefix: 'rl:premium:',
});

export const authRateLimit = createRateLimiter({
  max: 15,
  windowMs: 15 * 60 * 1000,
  keyPrefix: 'rl:auth:',
  message: 'Too many authentication attempts, please try again later.',
});

export const taskCreationLimit = createRateLimiter({
  max: 30,
  windowMs: 60 * 1000, // 1 minute
  keyPrefix: 'rl:task:create:',
  message: 'Too many tasks created, please slow down.',
});
