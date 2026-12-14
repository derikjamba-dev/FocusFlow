import { NextFunction, Request, Response } from 'express';
import { prisma } from '@/shared/database/prisma';
import { logger } from '@/shared/utils/logger';

const HEADER = 'idempotency-key';
const KEY_PATTERN = /^[A-Za-z0-9._~-]{8,200}$/;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// A single API instance handles normal traffic; this also guards against a
// duplicate replay arriving before the first response is persisted.
const inFlight = new Set<string>();

function fingerprint(req: Request) {
  // Include the query string so the same path with different filters cannot
  // replay a stale response meant for another request.
  return `${req.method} ${req.originalUrl}`;
}

/**
 * Makes mutating requests replay-safe. When a request carries an
 * `Idempotency-Key`, the response is stored and replayed for later requests
 * with the same key. Offline sync uses a fresh UUID per queued action, so a
 * reconnection retry can never create or complete something twice.
 */
export async function idempotency(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!MUTATING.has(req.method)) {
    return next();
  }

  const key = req.header(HEADER);
  if (!key) {
    return next();
  }

  if (!KEY_PATTERN.test(key)) {
    return res.status(422).json({
      error: 'Invalid Idempotency-Key header',
      code: 'INVALID_IDEMPOTENCY_KEY',
    });
  }

  const requestFingerprint = fingerprint(req);
  const userId = res.locals.userId as string | undefined;

  if (!userId) {
    return res.status(401).json({
      error: 'Authentication required',
      code: 'UNAUTHORIZED',
    });
  }

  try {
    const existing = await prisma.idempotencyKey.findUnique({ where: { key } });

    if (existing && existing.expiresAt > new Date()) {
      const storedFingerprint = `${existing.method} ${existing.path}`;
      const legacyFingerprint = `${existing.method} ${req.originalUrl.split('?')[0]}`;
      const fingerprintMatches =
        storedFingerprint === requestFingerprint ||
        // Backward compat: older rows stored the path without query params.
        (!existing.path.includes('?') && storedFingerprint === legacyFingerprint);

      if (existing.userId !== userId || !fingerprintMatches) {
        return res.status(409).json({
          error: 'Idempotency-Key was reused for a different request',
          code: 'IDEMPOTENCY_KEY_REUSED',
        });
      }

      res.setHeader('Idempotency-Replayed', 'true');
      res.status(existing.statusCode).type('application/json').send(existing.response);
      return;
    }

    if (existing) {
      await prisma.idempotencyKey.delete({ where: { key } }).catch(() => undefined);
    }
  } catch (error) {
    return next(error);
  }

  if (inFlight.has(key)) {
    return res.status(409).json({
      error: 'A request with this Idempotency-Key is already in progress',
      code: 'IDEMPOTENCY_IN_PROGRESS',
    });
  }

  inFlight.add(key);

  let captured: unknown;
  const originalJson = res.json.bind(res);

  res.json = (body: unknown) => {
    captured = body;
    return originalJson(body);
  };

  const cleanup = () => inFlight.delete(key);
  res.once('close', () => {
    if (!captured) cleanup();
  });

  res.once('finish', () => {
    if (!captured || res.statusCode >= 500) {
      cleanup();
      return;
    }

    void prisma.idempotencyKey
      .create({
        data: {
          key,
          userId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          response: JSON.stringify(captured),
          expiresAt: new Date(Date.now() + TTL_MS),
        },
      })
      .then(() => {
        if (Math.random() < 0.05) {
          return prisma.idempotencyKey.deleteMany({
            where: { expiresAt: { lt: new Date() } },
          });
        }
        return undefined;
      })
      .catch((error) => {
        logger.warn('Could not persist idempotency key', {
          error: (error as Error).message,
        });
      })
      .finally(cleanup);
  });

  return next();
}
