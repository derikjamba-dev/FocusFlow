import {
  backoffRemaining,
  clearQueue,
  enqueue,
  isOnline,
  markAttempt,
  newId,
  offlineQueueStorageKey,
  readQueue,
  removeQueued,
} from './queue';
import { installBrowser, setOnline, storage } from './test-browser';

describe('offline queue', () => {
  beforeEach(() => installBrowser(true));

  it('creates unique, idempotency-safe ids', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()));
    expect(ids.size).toBe(50);
  });

  it('persists entries in insertion order', () => {
    enqueue({ method: 'POST', url: '/tasks', data: { title: 'a' }, label: 'a' });
    enqueue({ method: 'PATCH', url: '/tasks/1', data: { title: 'b' }, label: 'b' });
    enqueue({ method: 'DELETE', url: '/tasks/2', label: 'c' });

    const queue = readQueue();
    expect(queue.map((entry) => entry.url)).toEqual(['/tasks', '/tasks/1', '/tasks/2']);
    expect(queue.every((entry) => entry.attempts === 0)).toBe(true);
  });

  it('removes a single entry without disturbing the rest', () => {
    const first = enqueue({ method: 'POST', url: '/tasks', label: 'a' });
    const second = enqueue({ method: 'POST', url: '/tasks', label: 'b' });

    removeQueued(first.id);

    expect(readQueue().map((entry) => entry.id)).toEqual([second.id]);
  });

  it('ignores corrupt storage instead of crashing', () => {
    storage.setItem(offlineQueueStorageKey(), '{not json');
    expect(readQueue()).toEqual([]);
  });

  it('clearQueue empties the queue', () => {
    enqueue({ method: 'POST', url: '/tasks', label: 'a' });
    clearQueue();
    expect(readQueue()).toEqual([]);
  });

  it('applies exponential backoff after a failed attempt', () => {
    const entry = enqueue({ method: 'POST', url: '/tasks', label: 'a' });

    expect(backoffRemaining(entry)).toBe(0);

    markAttempt(entry.id);
    const [afterFirst] = readQueue();
    expect(afterFirst.attempts).toBe(1);
    expect(backoffRemaining(afterFirst)).toBeGreaterThan(0);

    markAttempt(entry.id);
    const [afterSecond] = readQueue();
    expect(backoffRemaining(afterSecond)).toBeGreaterThan(backoffRemaining(afterFirst));
  });

  it('reports connectivity from navigator.onLine', () => {
    expect(isOnline()).toBe(true);
    setOnline(false);
    expect(isOnline()).toBe(false);
  });

  it('treats a navigator without onLine (server runtime) as online', () => {
    Object.defineProperty(navigator, 'onLine', { value: undefined, configurable: true });
    try {
      expect(isOnline()).toBe(true);
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    }
  });
});

