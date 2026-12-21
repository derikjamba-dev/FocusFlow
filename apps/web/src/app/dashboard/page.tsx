"use client";
import { useState } from 'react';
import { useDailyStats, useStreak, useWeeklyStats } from '../../lib/hooks/use-stats';
import { useTasks, useCompleteTask } from '../../lib/hooks/use-tasks';
import { useSessions, useCompleteSession, useActiveSession } from '../../lib/hooks/use-sessions';
import { useAppStore } from '../../store/app-store';
import { FocusTimer } from '../../components/features/timer/FocusTimer';
import { TaskRow } from '../../components/features/tasks/TaskRow';
import { TaskModal } from '../../components/features/tasks/TaskModal';
import { OnboardingCard } from '../../components/features/onboarding/OnboardingCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { formatDuration, formatRelative } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

function StatCard({ label, value, sub, color = 'text-text' }: { label: string; value: React.ReactNode; sub?: string; color?: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 hover:border-border2 transition-colors">
      <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{label}</p>
      <p className={`font-mono text-2xl font-semibold leading-none mb-1.5 ${color}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

function WeekChart({ data }: { data: any[] }) {
  if (!data?.length) return null;
  const max = Math.max(...data.map((d: any) => d.focusMinutes ?? 0), 1);
  const dayLabels = ['S','M','T','W','T','F','S'];
  return (
    <div className="flex items-end gap-1.5 h-16 mt-2">
      {data.slice(-7).map((d: any, i: number) => {
        const pct = Math.max(((d.focusMinutes ?? 0) / max) * 100, 4);
        const date = typeof d.date === 'string' && d.date.length === 10
          ? new Date(`${d.date}T12:00:00`)
          : new Date(d.date);
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div
              title={`${Math.round((d.focusMinutes ?? 0) / 60 * 10) / 10}h`}
              className="w-full bg-purple/60 hover:bg-purple rounded-t transition-colors cursor-pointer"
              style={{ height: `${pct}%` }}
            />
            <span className="text-[9px] text-muted font-mono">{dayLabels[date.getDay()]}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function DashboardPage() {
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const { activeSession } = useAppStore();
  const completeSession = useCompleteSession();
  const { t, locale } = useTranslation();
  // Hydrate the persisted timer/banner from the server after a reload.
  useActiveSession();

  const { data: daily, isLoading: dailyLoading } = useDailyStats();
  const { data: streakData } = useStreak();
  const { data: weekly } = useWeeklyStats();
  const { data: tasksData } = useTasks({ status: 'ACTIVE', limit: 5, sortBy: 'createdAt' });
  const { data: sessionsData } = useSessions({ limit: 5 });
  const completeTask = useCompleteTask();

  const focusHours = daily ? (daily.focusMinutes / 60).toFixed(1) : '—';
  const streak = streakData?.streak ?? 0;
  const weekBreakdown = weekly?.dailyBreakdown ?? [];
  const dateLocale = locale === 'pt' ? 'pt-PT' : 'en-US';

  return (
    <div className="p-5 lg:p-7 max-w-[1400px] mx-auto">

      <OnboardingCard />

      {/* Active session banner */}
      {activeSession && (
        <div className="flex items-center gap-3 bg-accent/10 border border-accent/20 rounded-xl px-4 py-3 mb-6">
          <span className="w-2 h-2 rounded-full bg-accent animate-pulse-slow flex-shrink-0" />
          <span className="text-sm text-accent font-medium">{t('dashboard.focusSessionActive')}</span>
          <span className="text-sm text-muted ml-1">— {activeSession.task?.title ?? t('common.noTask')}</span>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto text-muted hover:text-red"
            onClick={() => completeSession.mutate({ id: activeSession.id, completed: false })}
          >
            {t('dashboard.endSession')}
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-text">{t('dashboard.title')}</h1>
          <p className="text-sm text-muted mt-0.5">{new Date().toLocaleDateString(dateLocale, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setTaskModalOpen(true)}>
          {t('dashboard.newTask')}
        </Button>
      </div>

      {/* Stats */}
      {dailyLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard label={t('dashboard.tasksDone')} value={`${daily?.tasksCompleted ?? 0}`} sub={t('common.today')} color="text-accent" />
          <StatCard label={t('dashboard.focusTime')} value={`${focusHours}h`} sub={t('common.today')} color="text-purple2" />
          <StatCard label={t('dashboard.sessions')} value={`${daily?.focusSessions ?? 0}`} sub={t('common.today')} color="text-blue" />
          <StatCard label={t('dashboard.streak')} value={`${streak}`} sub={streak === 1 ? t('dashboard.day') : t('dashboard.days')} color="text-amber" />
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">

        {/* Left column */}
        <div className="space-y-5">

          {/* Weekly chart */}
          {weekBreakdown.length > 0 && (
            <Card header={<span className="text-sm font-semibold text-text">{t('dashboard.weeklyFocus')}</span>}>
              <div className="px-5 pb-4">
                <WeekChart data={weekBreakdown} />
              </div>
            </Card>
          )}

          {/* Today's tasks */}
          <Card
            header={
              <>
                <span className="text-sm font-semibold text-text">{t('dashboard.activeTasks')}</span>
                <Button variant="ghost" size="sm" onClick={() => setTaskModalOpen(true)}>{t('dashboard.add')}</Button>
              </>
            }
          >
            <div className="px-5 py-1">
              {tasksData?.tasks?.length === 0 && (
                <p className="text-sm text-muted text-center py-6">{t('dashboard.noActiveTasks')}</p>
              )}
              {(tasksData?.tasks ?? []).map((task: any) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onComplete={(id) => completeTask.mutate(id)}
                  compact={false}
                />
              ))}
            </div>
          </Card>

          {/* Recent sessions */}
          <Card header={<span className="text-sm font-semibold text-text">{t('dashboard.recentSessions')}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-5 py-2.5 text-[11px] text-muted font-medium uppercase tracking-wide">{t('dashboard.task')}</th>
                    <th className="text-left px-3 py-2.5 text-[11px] text-muted font-medium uppercase tracking-wide">{t('dashboard.duration')}</th>
                    <th className="text-left px-3 py-2.5 text-[11px] text-muted font-medium uppercase tracking-wide">{t('dashboard.when')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(sessionsData?.data ?? []).slice(0, 5).map((s: any) => (
                    <tr key={s.id} className="border-b border-border last:border-0 hover:bg-surface/50 transition-colors">
                      <td className="px-5 py-3 text-xs text-text truncate max-w-[160px]">{s.task?.title ?? <span className="text-muted italic">{t('common.noTask')}</span>}</td>
                      <td className="px-3 py-3 text-xs font-mono text-muted">{formatDuration(s.duration)}</td>
                      <td className="px-3 py-3 text-xs text-muted">{formatRelative(s.startedAt, dateLocale)}</td>
                    </tr>
                  ))}
                  {!sessionsData?.data?.length && (
                    <tr><td colSpan={3} className="px-5 py-6 text-center text-sm text-muted">{t('dashboard.noSessionsYet')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right column — Timer */}
        <div>
          <Card header={<span className="text-sm font-semibold text-text">{t('dashboard.focusTimer')}</span>}>
            <FocusTimer />
          </Card>
        </div>
      </div>

      <TaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} />
    </div>
  );
}
