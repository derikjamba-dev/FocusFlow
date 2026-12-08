import axios from 'axios';
import { enqueue, isOnline, QueueSeed } from './queue';

/**
 * Network failures (no response) and server-side failures are queueable: the
 * mutation may not have been applied, and replaying it is safe because every
 * queued entry carries an idempotency key (and client-generated IDs for
 * creates).
 */
export function isQueueableFailure(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return true;
  return error.response.status >= 500;
}

/**
 * Runs a mutation online, or records it in the durable queue and returns the
 * optimistic result when offline (or when the request fails before the server
 * can confirm it).
 */
export async function mutateWithOffline<T>(
  seed: QueueSeed,
  online: () => Promise<T>,
  offline: () => T | Promise<T>,
): Promise<T> {
  if (!isOnline()) {
    enqueue(seed);
    return offline();
  }

  try {
    return await online();
  } catch (error) {
    if (isQueueableFailure(error)) {
      enqueue(seed);
      return offline();
    }
    throw error;
  }
}
