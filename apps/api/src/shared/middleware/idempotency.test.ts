import { EventEmitter } from 'events';

jest.mock('@/shared/database/prisma', () => ({
  prisma: {
    idempotencyKey: {
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  },
}));

import { prisma } from '@/shared/database/prisma';
import { idempotency } from './idempotency';

const keyMock = prisma.idempotencyKey as unknown as {
  findUnique: jest.Mock;
  create: jest.Mock;
  delete: jest.Mock;
};

function makeReq(overrides: Record<string, unknown> = {}) {
  return {
    method: 'POST',
    originalUrl: '/api/v1/tasks?x=1',
    header: (name: string) =>
      name === 'idempotency-key' ? 'offline-key-1234' : undefined,
    ...overrides,
  } as any;
}

function makeRes() {
  const res: any = new EventEmitter();
  res.locals = { userId: 'user-1' };
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (name: string, value: string) => {
    res.headers[name] = value;
  };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.type = () => res;
  res.send = (body: unknown) => {
    res.body = body;
    return res;
  };
  res.json = (body: unknown) => {
    res.body = body;
    res.emit('finish');
    return res;
  };
  return res;
}

describe('idempotency middleware', () => {
  beforeEach(() => {
    keyMock.findUnique.mockReset();
    keyMock.create.mockClear();
  });

  it('ignores requests without an Idempotency-Key', async () => {
    const next = jest.fn();
    const req = makeReq({ header: () => undefined });

    await idempotency(req, makeRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(keyMock.findUnique).not.toHaveBeenCalled();
  });

  it('rejects malformed keys', async () => {
    const res = makeRes();

    await idempotency(makeReq({ header: () => 'bad key!' }), res, jest.fn());

    expect(res.statusCode).toBe(422);
    expect(res.body.code).toBe('INVALID_IDEMPOTENCY_KEY');
  });

  it('replays a stored response without running the handler again', async () => {
    keyMock.findUnique.mockResolvedValue({
      key: 'offline-key-1234',
      userId: 'user-1',
      method: 'POST',
      path: '/api/v1/tasks',
      statusCode: 201,
      response: JSON.stringify({ id: 'task-1' }),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const next = jest.fn();
    const res = makeRes();

    await idempotency(makeReq(), res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(201);
    expect(res.headers['Idempotency-Replayed']).toBe('true');
    expect(res.body).toBe(JSON.stringify({ id: 'task-1' }));
  });

  it('persists the response of the first successful mutation', async () => {
    keyMock.findUnique.mockResolvedValue(null);

    const next = jest.fn();
    const res = makeRes();

    await idempotency(makeReq(), res, next);
    expect(next).toHaveBeenCalledTimes(1);

    res.json({ id: 'task-2' });
    await new Promise((resolve) => setImmediate(resolve));

    expect(keyMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          key: 'offline-key-1234',
          method: 'POST',
          statusCode: 200,
        }),
      }),
    );
  });

  it('refuses to reuse a key for a different request', async () => {
    keyMock.findUnique.mockResolvedValue({
      key: 'offline-key-1234',
      userId: 'user-1',
      method: 'POST',
      path: '/api/v1/tasks/other',
      statusCode: 201,
      response: '{}',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const res = makeRes();

    await idempotency(makeReq(), res, jest.fn());

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });
});

