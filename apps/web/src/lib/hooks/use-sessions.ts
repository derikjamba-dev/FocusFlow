'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionsApi } from '../api/sessions';
import { useAppStore } from '../../store/app-store';

export const SESSIONS_KEY = 'sessions';
export const ACTIVE_SESSION_KEY = ['sessions', 'active'] as const;

export function useSessions(params?: { page?: number; limit?: number; taskId?: string }) {
  return useQuery({
    queryKey: [SESSIONS_KEY, params],
    queryFn: () => sessionsApi.list(params),
  });
}

export function useStartSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (data?: { taskId?: string }) => sessionsApi.start(data),
    onSuccess: (res) => {
      setActiveSession(res);
      qc.setQueryData(ACTIVE_SESSION_KEY, res);
      qc.invalidateQueries({ queryKey: [SESSIONS_KEY] });
    },
  });
}

export function usePauseSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (id: string) => sessionsApi.pause(id),
    onSuccess: (res) => {
      setActiveSession(res);
      qc.setQueryData(ACTIVE_SESSION_KEY, res);
    },
  });
}

export function useResumeSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (id: string) => sessionsApi.resume(id),
    onSuccess: (res) => {
      setActiveSession(res);
      qc.setQueryData(ACTIVE_SESSION_KEY, res);
    },
  });
}

export function useCompleteSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: ({ id, completed = true }: { id: string; completed?: boolean }) =>
      sessionsApi.complete(id, completed),
    onSuccess: () => {
      setActiveSession(null);
      qc.setQueryData(ACTIVE_SESSION_KEY, null);
      qc.invalidateQueries({ queryKey: [SESSIONS_KEY] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      sessionsApi.update(id, { note }),
    onSuccess: (res) => {
      setActiveSession(res);
      qc.setQueryData(ACTIVE_SESSION_KEY, res);
      qc.invalidateQueries({ queryKey: [SESSIONS_KEY] });
    },
  });
}

/**
 * Loads the server-side active session on startup. This is what makes the
 * timer survive a page reload / new browser tab instead of leaving an orphan
 * session that blocks every future start.
 */
export function useActiveSession() {
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useQuery({
    queryKey: ACTIVE_SESSION_KEY,
    queryFn: async () => {
      const session = await sessionsApi.getActive();
      setActiveSession(session);
      return session;
    },
    staleTime: 15000,
  });
}
