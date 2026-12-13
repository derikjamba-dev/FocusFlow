import { Prisma } from '@prisma/client';
import { compare, hash, hashSync } from 'bcryptjs';
import { timingSafeEqual } from 'crypto';
import { prisma } from '@/shared/database/prisma';
import { signAuthToken } from '@/shared/auth/jwt';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '@/shared/utils/errors';
import type {
  AuthResponse,
  AuthUser,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '@focusflow/types';

/** Account that owns every row created before multiuser auth existed. */
export const LEGACY_USER_ID = 'legacyuser000000000000001';
const LEGACY_PASSWORD_HASH = '!';

const BCRYPT_ROUNDS = Math.min(
  Math.max(Number(process.env.BCRYPT_ROUNDS || 12), 10),
  14,
);

// Keep failed logins for unknown emails as slow as real ones.
const DUMMY_HASH = hashSync('focusflow-dummy-password', BCRYPT_ROUNDS);

function codesMatch(input: string, expected: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function assertCode(input: string, expected: string | undefined, label: string) {
  if (!expected) {
    // Local development without configured codes stays usable; production
    // fails closed so nobody can claim an account by accident.
    if (process.env.NODE_ENV !== 'production') return;
    throw new AppError(`${label} is not configured`, 503);
  }
  if (!codesMatch(input, expected)) {
    throw new ForbiddenError('Invalid access code');
  }
}

function toAuthUser(user: {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

export class AuthService {
  private buildResponse(user: {
    id: string;
    email: string;
    name: string | null;
    createdAt: Date;
    tokenVersion: number;
  }): AuthResponse {
    const { token, expiresAt } = signAuthToken(user.id, user.tokenVersion);
    return { user: toAuthUser(user), token, expiresAt };
  }

  async register(input: RegisterInput): Promise<AuthResponse> {
    const email = input.email.toLowerCase();

    if (email.endsWith('@focusflow.invalid')) {
      throw new ConflictError('This email address is reserved');
    }

    const passwordHash = await hash(input.password, BCRYPT_ROUNDS);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const user = await prisma.$transaction(
          async (tx) => {
            const userCount = await tx.user.count();
            const legacy =
              userCount > 0
                ? await tx.user.findUnique({ where: { id: LEGACY_USER_ID } })
                : null;
            const claimingLegacy = Boolean(
              legacy && legacy.passwordHash === LEGACY_PASSWORD_HASH,
            );

            if (claimingLegacy) {
              assertCode(
                input.accessCode,
                process.env.AUTH_BOOTSTRAP_TOKEN,
                'Bootstrap token',
              );

              const existing = await tx.user.findFirst({ where: { email } });
              if (existing && existing.id !== LEGACY_USER_ID) {
                throw new ConflictError('An account with this email already exists');
              }

              if (legacy) {
                const claimed = await tx.user.updateMany({
                  where: { id: LEGACY_USER_ID, passwordHash: LEGACY_PASSWORD_HASH },
                  data: {
                    email,
                    passwordHash,
                    name: input.name ?? legacy.name ?? 'Owner',
                  },
                });

                if (claimed.count === 0) {
                  throw new ConflictError('The workspace has already been claimed');
                }

                return tx.user.findUniqueOrThrow({ where: { id: LEGACY_USER_ID } });
              }

              return tx.user.create({
                data: { email, passwordHash, name: input.name ?? 'Owner' },
              });
            }

            assertCode(
              input.accessCode,
              process.env.AUTH_INVITE_CODE,
              'Invite code',
            );

            const existing = await tx.user.findUnique({ where: { email } });
            if (existing) {
              throw new ConflictError('An account with this email already exists');
            }

            return tx.user.create({
              data: { email, passwordHash, name: input.name },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return this.buildResponse(user);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictError('An account with this email already exists');
        }

        // Serialization failure under concurrent registrations: retry.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034' &&
          attempt < 2
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new ConflictError('Could not create the account, please try again');
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    const passwordHash = user?.passwordHash ?? DUMMY_HASH;
    const valid =
      passwordHash !== LEGACY_PASSWORD_HASH &&
      (await compare(input.password, passwordHash).catch(() => false));

    if (!user || !valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildResponse(user);
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('Account not found');
    }
    return toAuthUser(user);
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<AuthUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('Account not found');
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { name: input.name.trim() },
    });

    return toAuthUser(updated);
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('Account not found');
    }

    const valid = await compare(input.currentPassword, user.passwordHash).catch(
      () => false,
    );
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const passwordHash = await hash(input.newPassword, BCRYPT_ROUNDS);
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });

    return this.buildResponse(updated);
  }
}

export const authService = new AuthService();
