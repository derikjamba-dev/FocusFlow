/**
 * Minimal browser environment for the offline queue (localStorage + events),
 * so the persistence/replay logic can be tested without jsdom.
 */

class MemoryStorage {
  private store = new Map<string, string>();

  getItem(key: string) {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  setItem(key: string, value: string) {
    this.store.set(key, value);
  }

  removeItem(key: string) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  key(index: number) {
    return Array.from(this.store.keys())[index] ?? null;
  }

  get length() {
    return this.store.size;
  }
}

export const storage = new MemoryStorage();

export function installBrowser(online = true) {
  storage.clear();

  const events = new EventTarget();

  (globalThis as any).window = {
    localStorage: storage,
    dispatchEvent: (event: Event) => events.dispatchEvent(event),
    addEventListener: (type: string, listener: EventListener) =>
      events.addEventListener(type, listener),
    removeEventListener: (type: string, listener: EventListener) =>
      events.removeEventListener(type, listener),
  };

  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: online },
    configurable: true,
    writable: true,
  });

  (globalThis as any).CustomEvent = class CustomEvent extends Event {
    detail: unknown;

    constructor(type: string, init?: { detail?: unknown }) {
      super(type);
      this.detail = init?.detail;
    }
  };
}

export function setOnline(online: boolean) {
  (globalThis as any).navigator.onLine = online;
}
