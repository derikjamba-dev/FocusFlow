jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    user: {
      count: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { hashSync } from 'bcryptjs';
import { prisma } from '@/shared/database/prisma';
import { AuthService, LEGACY_USER_ID } from './auth.service';

const db = prisma as any;
const service = new AuthService();

function user(overrides: Record<string, any> = {}) {
  return {
    id: 'user-1',
    email: 'owner@example.com',
    name: 'Owner',
    passwordHash: hashSync('correct-password', 4),
    tokenVersion: 0,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  };
}

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret-at-least-16-chars';
  process.env.AUTH_BOOTSTRAP_TOKEN = 'boot-code';
  process.env.AUTH_INVITE_CODE = 'invite-code';
  process.env.NODE_ENV = 'test';
});

beforeEach(() => {
  jest.clearAllMocks();
  db.$transaction.mockImplementation(async (callback: any) => callback(db));
  db.user.findFirst.mockResolvedValue(null);
});

describe('AuthService.register', () => {
  it('claims the legacy workspace with the bootstrap token', async () => {
    db.user.count.mockResolvedValue(2);
    db.user.findUnique.mockResolvedValue(
      user({ id: LEGACY_USER_ID, passwordHash: '!', email: 'legacy@focusflow.invalid' }),
    );
    db.user.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    db.user.findUniqueOrThrow.mockResolvedValue(user());

    const result = await service.register({
      email: 'owner@example.com',
      password: 'new-password',
      accessCode: 'boot-code',
    });

    expect(result.user.email).toBe('owner@example.com');
    expect(result.token).toEqual(expect.any(String));
    expect(result.expiresAt).toEqual(expect.any(String));
    expect(db.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: LEGACY_USER_ID, passwordHash: '!' },
        data: expect.objectContaining({ email: 'owner@example.com' }),
      }),
    );
  });

  it('rejects a wrong bootstrap token', async () => {
    db.user.count.mockResolvedValue(2);
    db.user.findUnique.mockResolvedValue(
      user({ id: LEGACY_USER_ID, passwordHash: '!' }),
    );

    await expect(
      service.register({
        email: 'attacker@example.com',
        password: 'new-password',
        accessCode: 'wrong',
      }),
    ).rejects.toThrow('Invalid access code');
  });

  it('requires the invite code after the workspace is claimed', async () => {
    const claimed = user({ id: 'someone', passwordHash: 'hash' });
    db.user.count.mockResolvedValue(1);
    db.user.findUnique.mockImplementation(({ where }: any) =>
      where.id === LEGACY_USER_ID ? Promise.resolve(claimed) : Promise.resolve(null),
    );

    await expect(
      service.register({
        email: 'guest@example.com',
        password: 'new-password',
        accessCode: 'wrong',
      }),
    ).rejects.toThrow('Invalid access code');

    db.user.create.mockResolvedValue(user({ id: 'guest', email: 'guest@example.com' }));

    const result = await service.register({
      email: 'guest@example.com',
      password: 'new-password',
      accessCode: 'invite-code',
    });

    expect(result.user.id).toBe('guest');
  });
});

describe('AuthService.login', () => {
  it('returns a token for valid credentials', async () => {
    db.user.findUnique.mockResolvedValue(user());

    const result = await service.login({
      email: 'owner@example.com',
      password: 'correct-password',
    });

    expect(result.user.id).toBe('user-1');
    expect(result.token).toEqual(expect.any(String));
  });

  it('rejects a wrong password', async () => {
    db.user.findUnique.mockResolvedValue(user());

    await expect(
      service.login({ email: 'owner@example.com', password: 'wrong-password' }),
    ).rejects.toThrow('Invalid email or password');
  });

  it('never lets the disabled legacy account log in', async () => {
    db.user.findUnique.mockResolvedValue(user({ passwordHash: '!' }));

    await expect(
      service.login({ email: 'legacy@focusflow.invalid', password: '!' }),
    ).rejects.toThrow('Invalid email or password');
  });
});

describe('AuthService.updateProfile', () => {
  it('updates the display name and returns the account', async () => {
    db.user.findUnique.mockResolvedValue(user());
    db.user.update.mockResolvedValue(user({ name: 'Jane Doe' }));

    const result = await service.updateProfile('user-1', { name: 'Jane Doe' });

    expect(result.name).toBe('Jane Doe');
    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1' },
        data: { name: 'Jane Doe' },
      }),
    );
  });

  it('rejects an unknown account', async () => {
    db.user.findUnique.mockResolvedValue(null);

    await expect(
      service.updateProfile('missing', { name: 'Jane Doe' }),
    ).rejects.toThrow('Account not found');
  });
});

describe('AuthService.changePassword', () => {
  it('bumps the token version and returns a fresh token', async () => {
    db.user.findUnique.mockResolvedValue(user());
    db.user.update.mockResolvedValue(user({ tokenVersion: 1 }));

    const result = await service.changePassword('user-1', {
      currentPassword: 'correct-password',
      newPassword: 'another-password',
    });

    expect(db.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1' },
        data: expect.objectContaining({ tokenVersion: { increment: 1 } }),
      }),
    );
    expect(result.token).toEqual(expect.any(String));
  });

  it('rejects a wrong current password', async () => {
    db.user.findUnique.mockResolvedValue(user());

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'wrong-password',
        newPassword: 'another-password',
      }),
    ).rejects.toThrow('Current password is incorrect');
  });
});
