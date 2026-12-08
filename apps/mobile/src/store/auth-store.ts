import { create } from 'zustand';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '@focusflow/types';

const STORAGE_KEY = 'focusflow-auth';

interface AuthStore {
  token: string | null;
  user: AuthUser | null;
  expiresAt: string | null;
  hydrated: boolean;
  setAuth: (auth: { token: string; user: AuthUser; expiresAt: string }) => void;
  setUser: (user: AuthUser) => void;
  clear: () => void;
  hydrate: () => Promise<void>;
}

async function readStored(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  }
  return SecureStore.getItemAsync(STORAGE_KEY);
}

async function writeStored(value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(STORAGE_KEY);
  else await SecureStore.setItemAsync(STORAGE_KEY, value);
}

function persist(state: Pick<AuthStore, 'token' | 'user' | 'expiresAt'>) {
  if (!state.token || !state.user) {
    void writeStored(null);
    return;
  }
  void writeStored(
    JSON.stringify({ token: state.token, user: state.user, expiresAt: state.expiresAt }),
  );
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  token: null,
  user: null,
  expiresAt: null,
  hydrated: false,
  setAuth: ({ token, user, expiresAt }) => {
    persist({ token, user, expiresAt });
    set({ token, user, expiresAt });
  },
  setUser: (user) => {
    persist({ token: get().token, user, expiresAt: get().expiresAt });
    set({ user });
  },
  clear: () => {
    void writeStored(null);
    set({ token: null, user: null, expiresAt: null });
  },
  hydrate: async () => {
    try {
      const raw = await readStored();
      if (raw) {
        const parsed = JSON.parse(raw) as {
          token?: string;
          user?: AuthUser;
          expiresAt?: string | null;
        };
        if (parsed.token && parsed.user) {
          set({
            token: parsed.token,
            user: parsed.user,
            expiresAt: parsed.expiresAt ?? null,
            hydrated: true,
          });
          return;
        }
      }
    } catch {
      // Corrupt storage: start signed out.
    }
    set({ hydrated: true });
  },
}));
