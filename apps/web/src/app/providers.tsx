'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { useState } from 'react';
import { ThemeSync } from '../components/ThemeSync';
import { ServiceWorkerRegister } from '../components/ServiceWorkerRegister';
import { OfflineSyncIndicator } from '../components/OfflineSyncIndicator';
import { queryCacheKey } from '../lib/offline/cache-key';
import { useAuthStore } from '../store/auth-store';

export { queryCacheKey } from '../lib/offline/cache-key';

const DAY_MS = 24 * 60 * 60 * 1000;

interface ProvidersForUserProps {
  children: React.ReactNode;
  userId: string | null;
}

/**
 * The persister key must be fixed for the lifetime of a session. Keying this
 * component by user id creates a fresh QueryClient/persister on login/logout,
 * so no cached data can leak into another account.
 */
function ProvidersForUser({ children, userId }: ProvidersForUserProps) {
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

export function Providers({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((state) => state.user?.id ?? null);

  return (
    <ProvidersForUser key={userId ?? 'anonymous'} userId={userId}>
      {children}
    </ProvidersForUser>
  );
}
