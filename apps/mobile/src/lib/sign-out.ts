import { useAuthStore } from '../store/auth-store';
import { useAppStore } from '../store/app-store';
import { queryClient } from '../providers/query-provider';

/** Drops the session and every cached response so the next account starts clean. */
export function signOut() {
  useAuthStore.getState().clear();
  const app = useAppStore.getState();
  app.setActiveSession(null);
  app.setSelectedTask(null);
  queryClient.clear();
}
