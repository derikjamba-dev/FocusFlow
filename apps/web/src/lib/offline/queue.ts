/**
 * Persistent queue for mutations performed while the browser is offline (or
 * when the network drops mid-request). Every entry has a stable UUID that is
 * also sent as `Idempotency-Key`, so a replay can never be applied twice.
 */

export type QueuedMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface QueuedRequest {
  id: string;
  method: QueuedMethod;
  url: string;
  data?: unknown;
  label: string;
  createdAt: number;
  attempts: number;
  lastAttemptAt?: number;
}

export interface QueueSeed {
  method: QueuedMethod;
  url: string;
  data?: unknown;
  label: string;
}

import { getOfflineUserId } from './identity';

const STORAGE_KEY = 'focusflow-offline-queue:v2';
const CHANGE_EVENT = 'focusflow:offline-queue-changed';

/** Queues are per user so switching accounts never replays someone else's data. */
export function offlineQueueStorageKey(): string {
  const userId = getOfflineUserId();
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  // RFC4122 v4 fallback for browsers without crypto.randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function isOnline(): boolean {
  // Node 20+ exposes a `navigator` global without `onLine`, which would make a
  // server render think the app is offline and mismatch the hydrated client.
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

export function readQueue(): QueuedRequest[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(offlineQueueStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedRequest[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedRequest[]) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(offlineQueueStorageKey(), JSON.stringify(queue));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: queue }));
}

export function enqueue(seed: QueueSeed): QueuedRequest {
  const entry: QueuedRequest = {
    ...seed,
    id: newId(),
    createdAt: Date.now(),
    attempts: 0,
  };
  writeQueue([...readQueue(), entry]);
  return entry;
}

export function removeQueued(id: string) {
  writeQueue(readQueue().filter((entry) => entry.id !== id));
}

export function clearQueue() {
  writeQueue([]);
}

/**
 * Moves mutations queued before authentication existed (or while signed out)
 * into the current user's queue, so a first login after the upgrade does not
 * silently drop offline edits.
 */
export function adoptAnonymousQueue() {
  if (!canUseStorage() || !getOfflineUserId()) return;
  const targetKey = offlineQueueStorageKey();
  const target = readQueue();
  const legacyKeys = ['focusflow-offline-queue:v1', STORAGE_KEY];

  for (const key of legacyKeys) {
    if (key === targetKey) continue;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        window.localStorage.removeItem(key);
        continue;
      }
      const known = new Set(target.map((entry) => entry.id));
      const moved = (parsed as QueuedRequest[]).filter((entry) => !known.has(entry.id));
      target.push(...moved);
      window.localStorage.removeItem(key);
    } catch {
      // Ignore corrupt legacy queues.
    }
  }

  writeQueue(target);
}

export function markAttempt(id: string) {
  writeQueue(
    readQueue().map((entry) =>
      entry.id === id
        ? { ...entry, attempts: entry.attempts + 1, lastAttemptAt: Date.now() }
        : entry,
    ),
  );
}

/** Exponential backoff (30s → 10min) for the head of the queue. */
export function backoffRemaining(entry: QueuedRequest, now = Date.now()): number {
  if (!entry.lastAttemptAt) return 0;
  const delay = Math.min(30_000 * 2 ** entry.attempts, 10 * 60_000);
  return Math.max(0, delay - (now - entry.lastAttemptAt));
}

export function subscribeQueue(listener: (queue: QueuedRequest[]) => void) {
  if (typeof window === 'undefined') return () => undefined;

  const onCustom = () => listener(readQueue());
  const onStorage = (event: StorageEvent) => {
    if (event.key === offlineQueueStorageKey()) listener(readQueue());
  };

  window.addEventListener(CHANGE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

