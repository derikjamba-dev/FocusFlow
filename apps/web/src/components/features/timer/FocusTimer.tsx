'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../../../store/app-store';
import {
  useActiveSession,
  useStartSession,
  usePauseSession,
  useResumeSession,
  useCompleteSession,
} from '../../../lib/hooks/use-sessions';
import { useTasks } from '../../../lib/hooks/use-tasks';
import { cn } from '../../../lib/utils';

const PRESETS = [
  { label: '25m', seconds: 25 * 60 },
  { label: '50m', seconds: 50 * 60 },
  { label: '90m', seconds: 90 * 60 },
  { label: 'Custom', seconds: null },
];

const CIRC = 2 * Math.PI * 54;

function playAlarm() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    const playTone = (start: number, freq: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.3, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.5;
      playTone(t, 800 + i * 100, 0.4);
    }

    setTimeout(() => ctx.close(), 3000);
  } catch {
    // Audio not supported
  }
}

function requestNotificationPermission() {
  try {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  } catch {
    // Notifications not supported
  }
}

function notifySessionFinished() {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }
    new Notification('Focus session complete', {
      body: 'Nice work — time for a break.',
    });
  } catch {
    // Notifications not supported
  }
}

export function FocusTimer() {
  const [modeIdx, setModeIdx] = useState(0);
  const [customMinutes, setCustomMinutes] = useState(25);
  const [error, setError] = useState('');
  const finishingRef = useRef(false);
  const alarmPlayedRef = useRef(false);

  const {
    activeSession,
    timer,
    startTimer,
    setTimerRemaining,
    pauseTimer,
    resetTimer,
    setTimerPreset,
  } = useAppStore();

  const startSession = useStartSession();
  const pauseSession = usePauseSession();
  const resumeSession = useResumeSession();
  const completeSession = useCompleteSession();
  const { data: tasksData } = useTasks({ status: 'ACTIVE', limit: 20 });
  // Hydrate the active session after a reload / new tab.
  useActiveSession();

  const isCustom = modeIdx === PRESETS.length - 1;
  const presetTotal = isCustom ? customMinutes * 60 : PRESETS[modeIdx].seconds!;
  const total = timer.total || presetTotal;
  const progress = total > 0 ? timer.remaining / total : 0;
  const offset = CIRC * (1 - Math.min(Math.max(progress, 0), 1));
  const minutes = String(Math.floor(timer.remaining / 60)).padStart(2, '0');
  const secs = String(timer.remaining % 60).padStart(2, '0');
  const running = timer.running;
  const timerDone = timer.remaining === 0 && !running;

  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const finishSession = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;

    if (!alarmPlayedRef.current) {
      alarmPlayedRef.current = true;
      playAlarm();
      notifySessionFinished();
    }

    pauseTimer(0);

    const session = useAppStore.getState().activeSession;
    if (session) {
      completeSession.mutate({ id: session.id, completed: true });
    }
  }, [completeSession, pauseTimer]);

  // Timestamp-based countdown: never drifts when the tab is backgrounded.
  useEffect(() => {
    if (!running || !timer.endsAt) return;

    const tick = () => {
      const left = Math.max(0, Math.round((timer.endsAt! - Date.now()) / 1000));
      setTimerRemaining(left);
      if (left <= 0) {
        finishSession();
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [running, timer.endsAt, setTimerRemaining, finishSession]);

  const handleToggle = async () => {
    setError('');

    try {
      if (running) {
        // Pause on the server too, so paused time is not counted as focus.
        const session = activeSession;
        if (session) {
          await pauseSession.mutateAsync(session.id);
        }
        const left = Math.max(0, Math.round(((timer.endsAt ?? Date.now()) - Date.now()) / 1000));
        pauseTimer(left);
        return;
      }

      let session = activeSession;
      if (!session) {
        session = await startSession.mutateAsync({});
        alarmPlayedRef.current = false;
        finishingRef.current = false;
      } else if (session.pausedAt) {
        session = await resumeSession.mutateAsync(session.id);
      }

      const remaining = timer.remaining > 0 ? timer.remaining : presetTotal;
      startTimer(Date.now() + remaining * 1000, timer.total || presetTotal);
      requestNotificationPermission();
    } catch (err: any) {
      const message =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Could not start the focus session.';
      setError(message);
    }
  };

  const handleStop = async () => {
    setError('');
    try {
      if (activeSession) {
        await completeSession.mutateAsync({ id: activeSession.id, completed: false });
      }
    } catch {
      // Best effort: still reset the local timer.
    } finally {
      resetTimer();
      finishingRef.current = false;
      alarmPlayedRef.current = false;
    }
  };

  const handleReset = () => {
    resetTimer();
    finishingRef.current = false;
    alarmPlayedRef.current = false;
  };

  const handleMode = (i: number) => {
    if (running || timer.endsAt) return;
    setModeIdx(i);
    const seconds = i < PRESETS.length - 1 ? PRESETS[i].seconds! : customMinutes * 60;
    setTimerPreset(seconds);
  };

  const handleCustomChange = (val: string) => {
    const m = Math.max(1, Math.min(999, Number(val) || 1));
    setCustomMinutes(m);
    if (isCustom && !running) {
      setTimerPreset(m * 60);
    }
  };

  const busy = startSession.isPending || pauseSession.isPending || resumeSession.isPending;

  return (
    <div className="flex flex-col items-center py-5 px-4">
      {timerDone && (
        <div className="text-[10px] font-medium text-accent mb-2 animate-pulse">
          Time&apos;s up!
        </div>
      )}

      <div className="relative w-[130px] h-[130px] mb-5">
        <svg width="130" height="130" viewBox="0 0 130 130" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="65" cy="65" r="54" fill="none" stroke="#1e2130" strokeWidth="7"/>
          <circle
            cx="65" cy="65" r="54" fill="none"
            stroke={running ? '#6ee7b7' : timerDone ? '#f59e0b' : '#7c6af7'}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={offset}
            style={reduceMotion ? undefined : { transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-semibold text-text tabular-nums" aria-live="polite">
            {minutes}:{secs}
          </span>
          <span className="text-[10px] text-muted mt-0.5">
            {timerDone ? 'Done' : running ? 'Focusing' : activeSession ? 'Paused' : 'Ready'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={handleReset}
          disabled={busy}
          aria-label="Reset timer"
          title="Reset timer"
          className="w-9 h-9 rounded-full bg-card border border-border text-muted hover:text-text hover:border-border2 transition-all text-sm flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50"
        >
          ↺
        </button>
        <button
          onClick={handleToggle}
          disabled={busy}
          aria-label={running ? 'Pause focus timer' : 'Start or resume focus timer'}
          title={running ? 'Pause' : activeSession ? 'Resume' : 'Start'}
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center text-bg font-semibold text-base transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60',
            running ? 'bg-amber hover:bg-amber/80' : 'bg-accent hover:bg-accent2',
          )}
        >
          {running ? '⏸' : '▶'}
        </button>
        {activeSession && (
          <button
            onClick={handleStop}
            disabled={busy}
            aria-label="Stop and discard focus session"
            title="Stop session"
            className="w-9 h-9 rounded-full bg-red/10 border border-red/20 text-red hover:bg-red/20 transition-all text-sm flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red/50 disabled:opacity-50"
          >
            ■
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 max-w-[240px] text-center text-[11px] text-red">
          {error}
        </p>
      )}

      <div className="flex gap-2 flex-wrap justify-center">
        {PRESETS.map((m, i) => (
          <button
            key={m.label}
            onClick={() => handleMode(i)}
            disabled={running || Boolean(timer.endsAt)}
            aria-pressed={i === modeIdx}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-mono border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-40',
              i === modeIdx
                ? 'bg-accent/10 border-accent/30 text-accent'
                : 'bg-transparent border-border text-muted hover:border-border2 hover:text-text',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {isCustom && (
        <div className="mt-3 flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={999}
            value={customMinutes}
            disabled={running || Boolean(timer.endsAt)}
            onChange={(e) => handleCustomChange(e.target.value)}
            aria-label="Custom session minutes"
            className="w-20 px-2 py-1 text-xs font-mono text-center bg-card border border-border rounded-lg text-text focus:outline-none focus:border-accent disabled:opacity-50"
          />
          <span className="text-[10px] text-muted font-mono">minutes</span>
        </div>
      )}

      {/* Keep the query mounted so the task selector can be added here later. */}
      <span className="sr-only">{tasksData?.total ?? 0} active tasks</span>
    </div>
  );
}
