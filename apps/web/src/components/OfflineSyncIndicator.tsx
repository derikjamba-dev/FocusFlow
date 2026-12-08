'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from '../lib/i18n';
import { isOnline, readQueue, subscribeQueue } from '../lib/offline/queue';
import type { QueuedRequest } from '../lib/offline/queue';
import { flushQueue } from '../lib/offline/sync';

export function OfflineSyncIndicator() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const [queue, setQueue] = useState<QueuedRequest[]>(() => readQueue());
  const [online, setOnline] = useState(() => isOnline());
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(false);
  const [failed, setFailed] = useState(0);
  const syncingRef = useRef(false);

  const sync = useCallback(
    async (force = false) => {
      if (syncingRef.current || !isOnline() || readQueue().length === 0) return;
      syncingRef.current = true;
      setSyncing(true);
      try {
        const result = await flushQueue(queryClient, { force });
        setQueue(readQueue());
        if (result.synced > 0) {
          setJustSynced(true);
        }
        if (result.dropped > 0) {
          setFailed((count) => count + result.dropped);
        }
      } finally {
        syncingRef.current = false;
        setSyncing(false);
      }
    },
    [queryClient],
  );

  useEffect(() => subscribeQueue(setQueue), []);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      void sync(true);
    };
    const goOffline = () => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [sync]);

  useEffect(() => {
    if (online) void sync();
    const id = setInterval(() => {
      if (isOnline()) void sync();
    }, 30000);
    return () => clearInterval(id);
  }, [online, sync]);

  useEffect(() => {
    if (!justSynced) return;
    const id = setTimeout(() => setJustSynced(false), 4000);
    return () => clearTimeout(id);
  }, [justSynced]);

  const pending = queue.length;
  const visible = !online || pending > 0 || syncing || justSynced || failed > 0;
  if (!visible) return null;

  const message = !online
    ? t('offline.offline')
    : syncing
      ? t('offline.syncing').replace('{count}', String(pending))
      : failed > 0
        ? t('offline.failed').replace('{count}', String(failed))
        : pending > 0
          ? t('offline.pending').replace('{count}', String(pending))
          : t('offline.synced');

  const tone = !online
    ? 'border-amber/40 bg-amber/10 text-amber'
    : syncing
      ? 'border-blue/40 bg-blue/10 text-blue'
      : failed > 0
        ? 'border-red-400/40 bg-red-400/10 text-red-400'
        : pending > 0
          ? 'border-amber/40 bg-amber/10 text-amber'
          : 'border-accent/40 bg-accent/10 text-accent';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-xs font-medium shadow-xl ${tone}`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 flex-shrink-0 rounded-full ${syncing ? 'animate-pulse bg-blue' : 'bg-current'}`}
      />
      <span>{message}</span>
      {online && pending > 0 && !syncing && (
        <button
          type="button"
          onClick={() => void sync(true)}
          className="rounded-full border border-current/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-current/10"
        >
          {t('offline.syncNow')}
        </button>
      )}
      {failed > 0 && !syncing && (
        <button
          type="button"
          onClick={() => setFailed(0)}
          className="rounded-full border border-current/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-current/10"
        >
          {t('offline.dismiss')}
        </button>
      )}
    </div>
  );
}
