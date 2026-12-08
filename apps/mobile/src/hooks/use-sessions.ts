import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  completeSession,
  getActiveSession,
  getSessions,
  pauseSession,
  resumeSession,
  startSession,
  updateSession,
} from '../api/sessions';
import type {
  CompleteSessionInput,
  SessionListParams,
} from '../api/sessions';
import { useAppStore } from '../store/app-store';

export const ACTIVE_SESSION_KEY = ['sessions', 'active'] as const;

export function useSessions(params?: SessionListParams) {
  return useQuery({
    queryKey: ['sessions', params],
    queryFn: () => getSessions(params),
  });
}

export function useStartSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (taskId?: string) => startSession(taskId),
    onSuccess: (session) => {
      setActiveSession(session);
      qc.setQueryData(ACTIVE_SESSION_KEY, session);
      qc.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}

export function usePauseSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (id: string) => pauseSession(id),
    onSuccess: (session) => {
      setActiveSession(session);
      qc.setQueryData(ACTIVE_SESSION_KEY, session);
    },
  });
}

export function useResumeSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: (id: string) => resumeSession(id),
    onSuccess: (session) => {
      setActiveSession(session);
      qc.setQueryData(ACTIVE_SESSION_KEY, session);
    },
  });
}

export function useCompleteSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & CompleteSessionInput) =>
      completeSession(id, input),
    onSuccess: () => {
      setActiveSession(null);
      qc.setQueryData(ACTIVE_SESSION_KEY, null);
      qc.invalidateQueries({ queryKey: ['sessions'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      updateSession(id, { note }),
    onSuccess: (session) => {
      setActiveSession(session);
      qc.setQueryData(ACTIVE_SESSION_KEY, session);
      qc.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}

/** Restores an in-progress session after the app was killed/reloaded. */
export function useActiveSession() {
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useQuery({
    queryKey: ACTIVE_SESSION_KEY,
    queryFn: async () => {
      const session = await getActiveSession();
      setActiveSession(session);
      return session;
    },
    staleTime: 15000,
  });
}
