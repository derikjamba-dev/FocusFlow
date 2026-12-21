'use client';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store/app-store';
import { useTimerControls } from '../../../lib/hooks/use-timer-controls';
import { useUpdateSession } from '../../../lib/hooks/use-sessions';
import { useTasks } from '../../../lib/hooks/use-tasks';
import { cn } from '../../../lib/utils';
import { useTranslation } from '../../../lib/i18n';

const PRESETS = [
  { label: '25m', seconds: 25 * 60 },
  { label: '50m', seconds: 50 * 60 },
  { label: '90m', seconds: 90 * 60 },
  { label: 'custom', seconds: null },
];

const CIRC = 2 * Math.PI * 54;

export function FocusTimer() {
  const [modeIdx, setModeIdx] = useState(0);
  const [customMinutes, setCustomMinutes] = useState(25);

  const { activeSession, timer, setTimerPreset, selectedTask, setSelectedTask, defaultDuration } =
    useAppStore();
  const [note, setNote] = useState(activeSession?.note ?? '');
  const { t, locale } = useTranslation();

  const isCustom = modeIdx === PRESETS.length - 1;
  const presetTotal = isCustom ? customMinutes * 60 : PRESETS[modeIdx].seconds!;
  const { toggle, discard, reset, error, busy } = useTimerControls(
    presetTotal,
    selectedTask?.id,
  );

  const updateSession = useUpdateSession();
  const { data: tasksData } = useTasks({ status: 'ACTIVE', limit: 20 });

  useEffect(() => {
    setNote(activeSession?.note ?? '');
  }, [activeSession?.id, activeSession?.note]);

  // Apply the default duration from settings when no session is in progress.
  useEffect(() => {
    if (!timer.running && !timer.endsAt && !activeSession) {
      setTimerPreset(defaultDuration);
    }
    // Only react to the setting itself; user preset picks must not be undone.
  }, [defaultDuration]);

  const saveNote = () => {
    if (!activeSession) return;
    const current = activeSession.note ?? '';
    if (note === current) return;
    updateSession.mutate({
      id: activeSession.id,
      note: note.trim() ? note.trim() : null,
    });
  };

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

  return (
    <div className="flex flex-col items-center py-5 px-4">
      {timerDone && (
        <div className="text-[10px] font-medium text-accent mb-2 animate-pulse">
          {t('timer.timesUp')}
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
            {timerDone ? t('timer.done') : running ? t('timer.focusing') : activeSession ? t('timer.paused') : t('timer.ready')}
          </span>
        </div>
      </div>

      <div className="w-full max-w-[240px] mb-4">
        <label htmlFor="focus-task" className="sr-only">{t('timer.taskForSession')}</label>
        <select
          id="focus-task"
          value={selectedTask?.id ?? ''}
          onChange={(event) => {
            const id = event.target.value;
            const task = (tasksData?.tasks ?? []).find((item) => item.id === id);
            setSelectedTask(task ?? null);
          }}
          disabled={running || Boolean(activeSession)}
          className="w-full px-3 py-2 text-xs bg-card border border-border rounded-lg text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50"
        >
          <option value="">{t('timer.noTask')}</option>
          {(tasksData?.tasks ?? []).map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
          {selectedTask && !(tasksData?.tasks ?? []).some((t) => t.id === selectedTask.id) && (
            <option value={selectedTask.id}>{selectedTask.title}</option>
          )}
        </select>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={reset}
          disabled={busy}
          aria-label={t('timer.reset')}
          title={t('timer.reset')}
          className="w-9 h-9 rounded-full bg-card border border-border text-muted hover:text-text hover:border-border2 transition-all text-sm flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50"
        >
          ↺
        </button>
        <button
          onClick={toggle}
          disabled={busy}
          aria-label={running ? t('timer.pauseTimer') : t('timer.startOrResume')}
          title={running ? t('timer.pause') : activeSession ? t('timer.resume') : t('timer.startAgain')}
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center text-bg font-semibold text-base transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60',
            running ? 'bg-amber hover:bg-amber/80' : 'bg-accent hover:bg-accent2',
          )}
        >
          {running ? '⏸' : '▶'}
        </button>
        {activeSession && (
          <button
            onClick={discard}
            disabled={busy}
            aria-label={t('timer.stopDiscard')}
            title={t('timer.stop')}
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
            {m.label === 'custom' ? (locale === 'pt' ? 'Personalizado' : 'Custom') : m.label}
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
            aria-label={t('timer.customMinutes')}
            className="w-20 px-2 py-1 text-xs font-mono text-center bg-card border border-border rounded-lg text-text focus:outline-none focus:border-accent disabled:opacity-50"
          />
          <span className="text-[10px] text-muted font-mono">{t('settings.minutes')}</span>
        </div>
      )}

      {activeSession && (
        <div className="mt-4 w-full max-w-[260px]">
          <label htmlFor="session-note" className="sr-only">
            {t('timer.sessionNote')}
          </label>
          <textarea
            id="session-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onBlur={saveNote}
            maxLength={2000}
            rows={2}
            placeholder={t('timer.sessionNote')}
            className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-xs text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          />
          {updateSession.isPending && (
            <span className="text-[10px] text-muted">{t('timer.saving')}</span>
          )}
        </div>
      )}

      {/* Keep the query mounted so the task selector stays warm. */}
      <span className="sr-only">{t('timer.activeTasks', { count: tasksData?.total ?? 0 })}</span>
    </div>
  );
}
