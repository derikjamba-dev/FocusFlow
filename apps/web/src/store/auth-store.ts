import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthUser } from '@focusflow/types';
import { removeQueryCache } from '../lib/offline/cache-key';
import { setOfflineUserId } from '../lib/offline/identity';
import { adoptAnonymousQueue } from '../lib/offline/queue';

interface AuthStore {
  token: string | null;
  user: AuthUser | null;
  expiresAt: string | null;
  setAuth: (auth: { token: string; user: AuthUser; expiresAt: string }) => void;
  setUser: (user: AuthUser) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      expiresAt: null,
      setAuth: ({ token, user, expiresAt }) => {
        const previousUserId = get().user?.id ?? null;
        // The pre-login cache is never valid for an authenticated account.
        removeQueryCache(null);
        if (previousUserId && previousUserId !== user.id) {
          removeQueryCache(previousUserId);
        }
        setOfflineUserId(user.id);
        adoptAnonymousQueue();
        set({ token, user, expiresAt });
      },
      setUser: (user) => set({ user }),
      clear: () => {
        const previousUserId = get().user?.id ?? null;
        removeQueryCache(previousUserId);
        removeQueryCache(null);
        setOfflineUserId(null);
        set({ token: null, user: null, expiresAt: null });
      },
    }),
    {
      name: 'focusflow-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        expiresAt: state.expiresAt,
      }),
      onRehydrateStorage: () => (state) => {
        setOfflineUserId(state?.user?.id ?? null);
        if (state?.user?.id) {
          removeQueryCache(null);
          adoptAnonymousQueue();
        }
      },
    },
  ),
);
