'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { useState } from 'react';
import { ThemeSync } from '../components/ThemeSync';
import { ServiceWorkerRegister } from '../components/ServiceWorkerRegister';
import { OfflineSyncIndicator } from '../components/OfflineSyncIndicator';
import { useAuthStore } from '../store/auth-store';

const CACHE_KEY = 'focusflow-query-cache:v2';
const DAY_MS = 24 * 60 * 60 * 1000;

/** One persisted cache per account, so accounts never see each other's data. */
export function queryCacheKey(userId?: string | null): string {
  return `${CACHE_KEY}:${userId ?? 'anonymous'}`;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((state) => state.user?.id ?? null);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
            // Keep restored queries long enough to be useful offline.
            gcTime: DAY_MS,
          },
          mutations: {
            // Our offline queue lives inside mutationFn, so it must run even
            // when React Query detects that the browser is offline.
            networkMode: 'always',
          },
        },
      })
  );

  const [persister] = useState(() =>
    typeof window === 'undefined'
      ? null
      : createSyncStoragePersister({
          storage: window.localStorage,
          key: queryCacheKey(userId),
        })
  );

  const content = (
    <>
      <ThemeSync />
      <ServiceWorkerRegister />
      <OfflineSyncIndicator />
      {children}
    </>
  );

  if (!persister) {
    return <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>;
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: DAY_MS,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) => query.state.status === 'success',
        },
      }}
    >
      {content}
    </PersistQueryClientProvider>
  );
}
