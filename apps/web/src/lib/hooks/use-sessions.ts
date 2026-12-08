'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionsApi } from '../api/sessions';
import { useAppStore } from '../../store/app-store';
import { mutateWithOffline } from '../offline/mutations';
import { newId, readQueue } from '../offline/queue';
import { findSession, updateSessionLists } from '../offline/cache';
import type { FocusSession } from '@focusflow/types';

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
    mutationFn: async (data?: { taskId?: string }) => {
      const id = newId();
      const startedAt = new Date().toISOString();
      const payload = { ...data, id, startedAt };
      const optimistic: FocusSession = {
        id,
        taskId: data?.taskId ?? null,
        startedAt,
        endedAt: null,
        duration: 0,
        completed: false,
        note: null,
        pausedAt: null,
        lastResumedAt: startedAt,
        accumulatedSeconds: 0,
        task: null,
      };

      return mutateWithOffline<{ queued: boolean; session: FocusSession }>(
        { method: 'POST', url: '/sessions', data: payload, label: 'Start session' },
        async () => ({ queued: false, session: await sessionsApi.start(payload) }),
        () => ({ queued: true, session: optimistic }),
      );
    },
    onSuccess: (result) => {
      setActiveSession(result.session);
      qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
      if (!result.queued) {
        qc.invalidateQueries({ queryKey: [SESSIONS_KEY] });
      }
    },
  });
}

export function usePauseSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: async (id: string) => {
      const pausedAt = new Date().toISOString();
      const existing =
        findSession(qc, id) ?? useAppStore.getState().activeSession ?? undefined;
      const optimistic: FocusSession | undefined = existing
        ? { ...existing, pausedAt }
        : undefined;

      return mutateWithOffline(
        {
          method: 'POST',
          url: `/sessions/${id}/pause`,
          data: { pausedAt },
          label: 'Pause session',
        },
        async () => ({ queued: false, session: await sessionsApi.pause(id, pausedAt) }),
        () => ({ queued: true, session: optimistic }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        if (result.session) {
          setActiveSession(result.session);
          qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
        }
        return;
      }
      if (result.session) {
        setActiveSession(result.session);
        qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
      }
    },
  });
}

export function useResumeSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: async (id: string) => {
      const resumedAt = new Date().toISOString();
      const existing =
        findSession(qc, id) ?? useAppStore.getState().activeSession ?? undefined;
      const optimistic: FocusSession | undefined = existing
        ? {
            ...existing,
            pausedAt: null,
            lastResumedAt: resumedAt,
          }
        : undefined;

      return mutateWithOffline(
        {
          method: 'POST',
          url: `/sessions/${id}/resume`,
          data: { resumedAt },
          label: 'Resume session',
        },
        async () => ({ queued: false, session: await sessionsApi.resume(id, resumedAt) }),
        () => ({ queued: true, session: optimistic }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        if (result.session) {
          setActiveSession(result.session);
          qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
        }
        return;
      }
      if (result.session) {
        setActiveSession(result.session);
        qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
      }
    },
  });
}

export function useCompleteSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: async ({
      id,
      completed = true,
    }: {
      id: string;
      completed?: boolean;
    }) => {
      const endedAt = new Date().toISOString();
      const existing =
        findSession(qc, id) ?? useAppStore.getState().activeSession ?? undefined;
      const optimistic: FocusSession | undefined = existing
        ? {
            ...existing,
            completed,
            endedAt,
            pausedAt: null,
          }
        : undefined;

      return mutateWithOffline(
        {
          method: 'POST',
          url: `/sessions/${id}/complete`,
          data: { completed, endedAt },
          label: completed ? 'Complete session' : 'Stop session',
        },
        async () => ({
          queued: false,
          session: await sessionsApi.complete(id, completed, endedAt),
        }),
        () => ({ queued: true, session: optimistic }),
      );
    },
    onSuccess: (result, { id }) => {
      setActiveSession(null);
      qc.setQueryData(ACTIVE_SESSION_KEY, null);

      if (result.queued) {
        if (result.session) {
          updateSessionLists(qc, (sessions) =>
            sessions.map((session) => (session.id === id ? (result.session as FocusSession) : session)),
          );
        }
        return;
      }

      qc.invalidateQueries({ queryKey: [SESSIONS_KEY] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateSession() {
  const qc = useQueryClient();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string | null }) => {
      const existing =
        findSession(qc, id) ?? useAppStore.getState().activeSession ?? undefined;
      const optimistic: FocusSession | undefined = existing
        ? { ...existing, note }
        : undefined;

      return mutateWithOffline(
        { method: 'PATCH', url: `/sessions/${id}`, data: { note }, label: 'Save note' },
        async () => ({ queued: false, session: await sessionsApi.update(id, { note }) }),
        () => ({ queued: true, session: optimistic }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        if (result.session) {
          setActiveSession(result.session);
          qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
          updateSessionLists(qc, (sessions) =>
            sessions.map((session) =>
              session.id === result.session?.id ? (result.session as FocusSession) : session,
            ),
          );
        }
        return;
      }
      if (result.session) {
        setActiveSession(result.session);
        qc.setQueryData(ACTIVE_SESSION_KEY, result.session);
      }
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
      if (session) {
        setActiveSession(session);
        return session;
      }

      // The server does not know about a session that was started offline yet.
      const local = useAppStore.getState().activeSession;
      const pendingStart = readQueue().some(
        (entry) => entry.method === 'POST' && entry.url === '/sessions',
      );
      if (pendingStart && local) {
        return local;
      }

      setActiveSession(null);
      return null;
    },
    staleTime: 15000,
  });
}
