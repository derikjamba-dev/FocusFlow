'use client';
import { useState } from 'react';
import { useAppStore } from '../../store/app-store';
import {
  useCompleteSession,
  usePauseSession,
  useResumeSession,
  useStartSession,
} from './use-sessions';
import { requestNotificationPermission } from '../timer/helpers';

/**
 * Shared start/pause/stop logic for the full timer and the sidebar mini
 * player. Keeping it here guarantees both surfaces talk to the API the same
 * way (pause on the server, resume the same session, discard intentionally).
 */
export function useTimerControls(fallbackSeconds = 25 * 60, taskId?: string) {
  const [error, setError] = useState('');
  const { activeSession, timer, startTimer, pauseTimer, resetTimer } = useAppStore();

  const startSession = useStartSession();
  const pauseSession = usePauseSession();
  const resumeSession = useResumeSession();
  const completeSession = useCompleteSession();

  const toggle = async () => {
    setError('');

    try {
      if (timer.running) {
        if (activeSession) {
          await pauseSession.mutateAsync(activeSession.id);
        }
        const left = Math.max(
          0,
          Math.round(((timer.endsAt ?? Date.now()) - Date.now()) / 1000),
        );
        pauseTimer(left);
        return;
      }

      const session = activeSession;
      if (!session) {
        await startSession.mutateAsync(taskId ? { taskId } : {});
      } else if (session.pausedAt) {
        await resumeSession.mutateAsync(session.id);
      }

      const remaining =
        timer.remaining > 0
          ? timer.remaining
          : timer.total || fallbackSeconds;
      startTimer(Date.now() + remaining * 1000, timer.total || fallbackSeconds);
      if (useAppStore.getState().notificationsEnabled) {
        void requestNotificationPermission();
      }
    } catch (err: any) {
      const message =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not update the focus session.';
      setError(message);
    }
  };

  const discard = async () => {
    setError('');
    try {
      if (activeSession) {
        await completeSession.mutateAsync({
          id: activeSession.id,
          completed: false,
        });
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not stop the focus session.',
      );
    } finally {
      resetTimer();
    }
  };

  const reset = async () => {
    if (activeSession) {
      await discard();
      return;
    }
    resetTimer();
  };

  return {
    toggle,
    discard,
    reset,
    error,
    busy:
      startSession.isPending ||
      pauseSession.isPending ||
      resumeSession.isPending ||
      completeSession.isPending,
  };
}
