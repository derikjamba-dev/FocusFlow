'use client';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../../store/app-store';
import { useActiveSession, useCompleteSession } from '../../../lib/hooks/use-sessions';
import { notifySessionFinished, playAlarm } from '../../../lib/timer/helpers';

/**
 * Mounted once in the dashboard layout. It owns the timestamp-based countdown
 * so the timer keeps running while the user navigates between pages, and it
 * finishes the server session even if the full timer widget is not mounted.
 */
export function TimerEngine() {
  const { timer, setTimerRemaining, pauseTimer, notificationsEnabled } = useAppStore();
  const completeSession = useCompleteSession();
  const finishingRef = useRef(false);
  const completeRef = useRef(completeSession.mutate);

  completeRef.current = completeSession.mutate;

  // Restore an open session after a reload / new tab.
  useActiveSession();

  // A new run should be able to finish again.
  useEffect(() => {
    if (timer.running) {
      finishingRef.current = false;
    }
  }, [timer.running, timer.endsAt]);

  useEffect(() => {
    if (!timer.running || !timer.endsAt) return;

    const tick = () => {
      const left = Math.max(0, Math.round((timer.endsAt! - Date.now()) / 1000));
      setTimerRemaining(left);

      if (left <= 0 && !finishingRef.current) {
        finishingRef.current = true;
        playAlarm();
        if (notificationsEnabled) {
          notifySessionFinished();
        }
        pauseTimer(0);

        const session = useAppStore.getState().activeSession;
        if (session) {
          completeRef.current({ id: session.id, completed: true });
        }
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [timer.running, timer.endsAt, setTimerRemaining, pauseTimer, notificationsEnabled]);

  return null;
}
