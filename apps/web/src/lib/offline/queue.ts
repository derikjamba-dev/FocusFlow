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

const STORAGE_KEY = 'focusflow-offline-queue:v1';
const CHANGE_EVENT = 'focusflow:offline-queue-changed';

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
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

export function readQueue(): QueuedRequest[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedRequest[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedRequest[]) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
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
    if (event.key === STORAGE_KEY) listener(readQueue());
  };

  window.addEventListener(CHANGE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}
