jest.mock('../api/client', () => ({
  apiClient: { request: jest.fn() },
}));

import { apiClient } from '../api/client';
import { enqueue, markAttempt, readQueue } from './queue';
import { flushQueue } from './sync';
import { installBrowser } from './test-browser';

const request = apiClient.request as jest.Mock;
const queryClient = { invalidateQueries: jest.fn() } as any;

describe('offline sync', () => {
  beforeEach(() => {
    installBrowser(true);
    request.mockReset();
    queryClient.invalidateQueries.mockReset();
  });

  it('replays mutations in order with an idempotency key per entry', async () => {
    const first = enqueue({ method: 'POST', url: '/tasks', data: { title: 'a' }, label: 'a' });
    const second = enqueue({ method: 'PATCH', url: '/tasks/1', data: { title: 'b' }, label: 'b' });

    request.mockResolvedValue({ data: {} });

    const result = await flushQueue(queryClient);

    expect(result).toEqual({ synced: 2, dropped: 0, pending: 0 });
    expect(request.mock.calls.map(([config]) => config.url)).toEqual(['/tasks', '/tasks/1']);
    expect(request.mock.calls[0][0].headers).toEqual({ 'Idempotency-Key': first.id });
    expect(request.mock.calls[1][0].headers).toEqual({ 'Idempotency-Key': second.id });
    expect(readQueue()).toEqual([]);
    expect(queryClient.invalidateQueries).toHaveBeenCalledTimes(1);
  });

  it('stops at the first network failure and keeps the remaining order', async () => {
    enqueue({ method: 'POST', url: '/tasks', label: 'a' });
    enqueue({ method: 'POST', url: '/tasks', label: 'b' });

    request.mockRejectedValueOnce(new Error('network down'));

    const result = await flushQueue(queryClient);

    expect(result.synced).toBe(0);
    expect(result.pending).toBe(2);
    expect(readQueue()[0].attempts).toBe(1);
    // The second entry was never attempted, so the queue keeps its order.
    expect(readQueue()[1].attempts).toBe(0);
  });

  it('drops permanently rejected mutations but keeps replaying the rest', async () => {
    enqueue({ method: 'POST', url: '/tasks', label: 'bad' });
    enqueue({ method: 'POST', url: '/tasks', label: 'good' });

    request
      .mockRejectedValueOnce({ response: { status: 422 } })
      .mockResolvedValueOnce({ data: {} });

    const result = await flushQueue(queryClient);

    expect(result).toEqual({ synced: 1, dropped: 1, pending: 0 });
  });

  it('treats an idempotency in-progress 409 as transient', async () => {
    enqueue({ method: 'POST', url: '/tasks', label: 'in-flight' });

    request.mockRejectedValueOnce({
      response: { status: 409, data: { code: 'IDEMPOTENCY_IN_PROGRESS' } },
    });

    const result = await flushQueue(queryClient, { force: true });

    expect(result.synced).toBe(0);
    expect(result.pending).toBe(1);
    expect(readQueue()[0].attempts).toBe(1);
  });

  it('drops a domain conflict (409) instead of blocking the queue forever', async () => {
    enqueue({ method: 'POST', url: '/sessions', label: 'conflict' });

    request.mockRejectedValueOnce({
      response: { status: 409, data: { error: 'An active session already exists' } },
    });

    const result = await flushQueue(queryClient, { force: true });

    expect(result).toEqual({ synced: 0, dropped: 1, pending: 0 });
  });

  it('respects backoff for automatic retries but allows a forced retry', async () => {
    const entry = enqueue({ method: 'POST', url: '/tasks', label: 'a' });
    markAttempt(entry.id);

    request.mockResolvedValue({ data: {} });

    const skipped = await flushQueue(queryClient);
    expect(skipped.synced).toBe(0);
    expect(request).not.toHaveBeenCalled();

    const forced = await flushQueue(queryClient, { force: true });
    expect(forced.synced).toBe(1);
  });

  it('does nothing while offline', async () => {
    installBrowser(false);
    enqueue({ method: 'POST', url: '/tasks', label: 'a' });

    const result = await flushQueue(queryClient);

    expect(result.pending).toBe(1);
    expect(request).not.toHaveBeenCalled();
  });
});
