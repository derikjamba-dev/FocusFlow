import type { QueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import {
  backoffRemaining,
  isOnline,
  markAttempt,
  readQueue,
  removeQueued,
} from './queue';

interface SyncResult {
  synced: number;
  dropped: number;
  pending: number;
}

let running: Promise<SyncResult> | null = null;

function isPermanentFailure(error: any): boolean {
  const status = error?.response?.status as number | undefined;
  if (!status) return false;
  // Transient: timeouts, rate limits, expired session (keep the queue for the
  // next login) and our own "already in progress".
  if (status === 401 || status === 408 || status === 429) return false;
  if (status === 409) {
    return error?.response?.data?.code !== 'IDEMPOTENCY_IN_PROGRESS';
  }
  return status >= 400 && status < 500;
}

async function run(queryClient: QueryClient, force: boolean): Promise<SyncResult> {
  if (!isOnline()) {
    return { synced: 0, dropped: 0, pending: readQueue().length };
  }

  const queued = readQueue();
  const head = queued[0];
  if (!force && head && backoffRemaining(head) > 0) {
    return { synced: 0, dropped: 0, pending: queued.length };
  }

  let synced = 0;
  let dropped = 0;

  for (const entry of queued) {
    if (!force && entry !== head && backoffRemaining(entry) > 0) {
      break;
    }

    try {
      await apiClient.request({
        method: entry.method,
        url: entry.url,
        data: entry.data,
        headers: { 'Idempotency-Key': entry.id },
      });
      removeQueued(entry.id);
      synced += 1;
    } catch (error: any) {
      if (isPermanentFailure(error)) {
        removeQueued(entry.id);
        dropped += 1;
        continue;
      }

      markAttempt(entry.id);
      // Network failure, server error or "in progress": stop and retry on the
      // next online event/interval, preserving queue order.
      break;
    }
  }

  if (synced > 0) {
    await queryClient.invalidateQueries();
  }

  return { synced, dropped, pending: readQueue().length };
}

/** Serialised so two tabs/timers cannot replay the same queue twice. */
export function flushQueue(
  queryClient: QueryClient,
  options?: { force?: boolean },
): Promise<SyncResult> {
  if (!running) {
    running = run(queryClient, options?.force ?? false).finally(() => {
      running = null;
    });
  }
  return running;
}
