'use client';
import Link from 'next/link';
import { useAppStore } from '../../../store/app-store';
import { useTimerControls } from '../../../lib/hooks/use-timer-controls';
import { cn } from '../../../lib/utils';
import { useTranslation } from '../../../lib/i18n';

/**
 * Compact timer that lives in the sidebar, so the session stays visible and
 * controllable from every dashboard page.
 */
export function TimerMiniPlayer() {
  const { timer, activeSession, selectedTask } = useAppStore();
  const { toggle, discard, busy, error } = useTimerControls(
    timer.total || 25 * 60,
    selectedTask?.id,
  );
  const { t } = useTranslation();

  const done = timer.remaining === 0;
  const visible = Boolean(activeSession) || timer.running || done;
  if (!visible) return null;

  const total = timer.total || 25 * 60;
  const progress = total > 0 ? Math.min(Math.max(timer.remaining / total, 0), 1) : 0;
  const minutes = String(Math.floor(timer.remaining / 60)).padStart(2, '0');
  const seconds = String(timer.remaining % 60).padStart(2, '0');
  const status = done ? t('timer.done') : timer.running ? t('timer.focusing') : t('timer.paused');

  return (
    <div className="mx-3 mt-3 rounded-xl border border-border bg-card/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="min-w-0 flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          aria-label={t('dashboard.focusTimer')}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 flex-shrink-0 rounded-full',
              done ? 'bg-amber' : timer.running ? 'bg-accent animate-pulse' : 'bg-muted',
            )}
          />
          <span className="truncate text-[11px] text-muted">{status}</span>
        </Link>
        <span className="font-mono text-sm font-semibold tabular-nums text-text">
          {minutes}:{seconds}
        </span>
      </div>

      <div className="mt-2 h-1 overflow-hidden rounded-full bg-border">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            done ? 'bg-amber' : timer.running ? 'bg-accent' : 'bg-accent/50',
          )}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-label={timer.running ? t('timer.pauseTimer') : t('timer.startOrResume')}
          className={cn(
            'h-7 flex-1 rounded-md text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50',
            timer.running
              ? 'bg-amber/15 text-amber hover:bg-amber/25'
              : 'bg-accent/15 text-accent hover:bg-accent/25',
          )}
        >
          {timer.running ? t('timer.pause') : done ? t('timer.startAgain') : t('timer.resume')}
        </button>
        {activeSession && (
          <button
            type="button"
            onClick={discard}
            disabled={busy}
            aria-label={t('timer.stopDiscard')}
            className="h-7 rounded-md bg-red/10 px-2 text-[11px] text-red transition-colors hover:bg-red/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red/50 disabled:opacity-50"
          >
            {t('timer.stop')}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-[10px] text-red">
          {error}
        </p>
      )}
    </div>
  );
}
