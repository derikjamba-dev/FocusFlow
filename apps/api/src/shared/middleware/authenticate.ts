import { NextFunction, Request, Response } from 'express';
import { prisma } from '@/shared/database/prisma';
import { UnauthorizedError } from '@/shared/utils/errors';
import { verifyAuthToken } from '@/shared/auth/jwt';

function bearerToken(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

/**
 * Verifies the Bearer JWT and confirms the user still exists and that its
 * token version was not revoked (password changes bump the version).
 * The authenticated id is exposed as `res.locals.userId`.
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = bearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new UnauthorizedError('Invalid or expired session');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, tokenVersion: true },
    });

    if (!user || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedError('Session is no longer valid');
    }

    res.locals.userId = user.id;
    next();
  } catch (error) {
    next(error);
  }
}

/** Reads the authenticated user id set by `authenticate`. */
export function currentUserId(res: Response): string {
  const userId = res.locals.userId as string | undefined;
  if (!userId) {
    throw new UnauthorizedError('Authentication required');
  }
  return userId;
}
