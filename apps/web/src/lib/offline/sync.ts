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

function isPermanentFailure(status: number): boolean {
  // 408/409/429 are transient or mean "already in progress"; keep the item.
  return status >= 400 && status < 500 && ![408, 409, 429].includes(status);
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
      const status = error?.response?.status as number | undefined;

      if (status && isPermanentFailure(status)) {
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
