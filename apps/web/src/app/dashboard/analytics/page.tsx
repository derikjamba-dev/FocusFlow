'use client';
import { useStreak, useWeeklyStats, useMonthlyStats, useInsights } from '../../../lib/hooks/use-stats';
import { useTasks } from '../../../lib/hooks/use-tasks';
import { statsApi } from '../../../lib/api/stats';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { useTranslation } from '../../../lib/i18n';

function StatCard({ label, value, sub, color = 'text-text' }: { label: string; value: React.ReactNode; sub?: string; color?: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 hover:border-border2 transition-colors">
      <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{label}</p>
      <p className={`font-mono text-2xl font-semibold leading-none mb-1.5 ${color}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

function BarChart({ data, valueKey, labelKey, color = '#7c6af7', height = 120, emptyLabel }: {
  data: any[];
  valueKey: string;
  labelKey: string;
  color?: string;
  height?: number;
  emptyLabel: string;
}) {
  if (!data?.length) return <div className="text-center text-sm text-muted py-8">{emptyLabel}</div>;
  const max = Math.max(...data.map((d) => d[valueKey] ?? 0), 1);
  return (
    <div className="flex items-end gap-1" style={{ height }}>
      {data.map((d, i) => {
        const pct = Math.max(((d[valueKey] ?? 0) / max) * 100, 2);
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
            <div
              title={`${d[valueKey]}`}
              className="w-full rounded-t-sm hover:opacity-80 transition-opacity cursor-pointer"
              style={{ height: `${pct}%`, background: color }}
            />
            {data.length <= 14 && (
              <span className="text-[8px] text-muted font-mono truncate w-full text-center">
                {d[labelKey]}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function HeatMap({ days, locale }: { days: any[]; locale: string }) {
  if (!days?.length) return null;
  const max = Math.max(...days.map((d) => d.focusMinutes ?? 0), 1);
  const dateLocale = locale === 'pt' ? 'pt-PT' : 'en-US';
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(14px, 1fr))' }}>
      {days.slice(-84).map((d, i) => {
        const intensity = (d.focusMinutes ?? 0) / max;
        const opacity = intensity < 0.1 ? 0.1 : intensity < 0.3 ? 0.3 : intensity < 0.6 ? 0.6 : 1;
        const date = typeof d.date === 'string' && /^d{4}-d{2}-d{2}$/.test(d.date)
          ? new Date(`${d.date}T12:00:00`)
          : new Date(d.date);
        return (
          <div
            key={i}
            title={`${date.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' })}: ${Math.round((d.focusMinutes ?? 0) / 60 * 10) / 10}h`}
            className="aspect-square rounded-sm cursor-pointer transition-opacity hover:opacity-80"
            style={{ background: `rgba(110, 231, 183, ${opacity})` }}
          />
        );
      })}
    </div>
  );
}

export default function AnalyticsPage() {
  const { t, locale } = useTranslation();
  const { data: streak } = useStreak();
  const { data: weekly } = useWeeklyStats();
  const { data: monthly } = useMonthlyStats();
  const { data: insights } = useInsights();
  const { data: activeTasks } = useTasks({ status: 'ACTIVE', limit: 1 });
  const { data: doneTasks } = useTasks({ status: 'COMPLETED', limit: 1 });

  const totalTasks = (activeTasks?.total ?? 0) + (doneTasks?.total ?? 0);
  const completionRate = totalTasks > 0 ? Math.round(((doneTasks?.total ?? 0) / totalTasks) * 100) : 0;
  const avgDaily = monthly?.days?.length
    ? Math.round(monthly.days.reduce((s: number, d: any) => s + (d.focusMinutes ?? 0), 0) / monthly.days.length)
    : 0;

  const parseDayDate = (value: string) =>
    typeof value === 'string' && /^d{4}-d{2}-d{2}$/.test(value)
      ? new Date(`${value}T12:00:00`)
      : new Date(value);

  const dateLocale = locale === 'pt' ? 'pt-PT' : 'en-US';
  const weekDays = (weekly?.days ?? []).map((d: any) => ({
    ...d,
    label: parseDayDate(d.date).toLocaleDateString(dateLocale, { weekday: 'short' }).slice(0, 1),
  }));

  const monthDays = (monthly?.days ?? []).map((d: any) => ({
    ...d,
    label: String(parseDayDate(d.date).getDate()),
  }));
  const monthDaysData = monthly?.days ?? [];

  const percentChange = (current: number, previous: number) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 100);
  };
  const focusDelta = insights
    ? percentChange(insights.thisWeek.focusMinutes, insights.previousWeek.focusMinutes)
    : 0;
  const taskDelta = insights
    ? percentChange(insights.thisWeek.tasksCompleted, insights.previousWeek.tasksCompleted)
    : 0;
  const hourData = (insights?.productiveHours ?? []).map((bucket) => ({
    ...bucket,
    label: String(bucket.hour).padStart(2, '0'),
  }));
  const maxGroupMinutes = Math.max(
    ...(insights?.focusByTask ?? []).map((group) => group.focusMinutes),
    1,
  );

  const priorityLabel = (p: string) => {
    if (p === 'HIGH') return t('analytics.priority.high');
    if (p === 'MEDIUM') return t('analytics.priority.medium');
    return t('analytics.priority.low');
  };

  return (
    <div className="p-5 lg:p-7 max-w-5xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-text">{t('analytics.title')}</h1>
          <p className="text-sm text-muted mt-0.5">{t('analytics.subtitle')}</p>
        </div>
        <Button size="sm" onClick={() => window.open(statsApi.exportUrl(), '_blank')}>
          {t('analytics.exportCsv')}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label={t('analytics.avgDailyFocus')} value={`${Math.round(avgDaily / 60 * 10) / 10}h`} sub={t('common.thisMonth')} color="text-purple2" />
        <StatCard label={t('analytics.completionRate')} value={`${completionRate}%`} sub={t('common.allTime')} color="text-accent" />
        <StatCard label={t('analytics.bestStreak')} value={`${streak?.bestStreak ?? streak?.streak ?? 0}`} sub={t('dashboard.days')} color="text-amber" />
        <StatCard label={t('analytics.tasksDone')} value={doneTasks?.total ?? 0} sub={t('common.allTime')} color="text-blue" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <Card header={<span className="text-sm font-semibold text-text">{t('analytics.thisWeekFocus')}</span>}>
          <div className="px-5 pb-5 pt-2">
            <BarChart data={weekDays} valueKey="focusMinutes" labelKey="label" color="#7c6af7" height={110} emptyLabel={t('analytics.noData')} />
          </div>
        </Card>

        <Card header={<span className="text-sm font-semibold text-text">{t('analytics.thisMonthTasks')}</span>}>
          <div className="px-5 pb-5 pt-2">
            <BarChart data={monthDays} valueKey="tasksCompleted" labelKey="label" color="#6ee7b7" height={110} emptyLabel={t('analytics.noData')} />
          </div>
        </Card>
      </div>

      {/* Priority breakdown */}
      {monthly?.priorityBreakdown && (
        <Card header={<span className="text-sm font-semibold text-text">{t('analytics.tasksByPriority')}</span>}>
          <div className="px-5 py-4 space-y-3">
            {Object.entries(monthly.priorityBreakdown).map(([p, count]: [string, any]) => {
              const total = Object.values(monthly.priorityBreakdown as Record<string, number>).reduce((a: number, b: number) => a + b, 0);
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              const color = p === 'HIGH' ? '#f87171' : p === 'MEDIUM' ? '#fbbf24' : '#60a5fa';
              return (
                <div key={p} className="flex items-center gap-3">
                  <span className="text-xs text-muted w-16">{priorityLabel(p)}</span>
                  <div className="flex-1 h-1.5 bg-border rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
                  </div>
                  <span className="text-xs font-mono text-muted w-8 text-right">{pct}%</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Week over week */}
      {insights && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{t('analytics.focusVsLastWeek')}</p>
            <p className={`font-mono text-2xl font-semibold leading-none mb-1.5 ${focusDelta >= 0 ? 'text-accent' : 'text-red'}`}>
              {focusDelta >= 0 ? '+' : ''}{focusDelta}%
            </p>
            <p className="text-[11px] text-muted">
              {t('common.vsLastWeek', { current: `${insights.thisWeek.focusMinutes}m`, previous: `${insights.previousWeek.focusMinutes}m` })}
            </p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{t('analytics.tasksVsLastWeek')}</p>
            <p className={`font-mono text-2xl font-semibold leading-none mb-1.5 ${taskDelta >= 0 ? 'text-accent' : 'text-red'}`}>
              {taskDelta >= 0 ? '+' : ''}{taskDelta}%
            </p>
            <p className="text-[11px] text-muted">
              {t('common.vsLastWeek', { current: insights.thisWeek.tasksCompleted, previous: insights.previousWeek.tasksCompleted })}
            </p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{t('analytics.sessionsThisWeek')}</p>
            <p className="font-mono text-2xl font-semibold leading-none mb-1.5 text-blue">{insights.thisWeek.focusSessions}</p>
            <p className="text-[11px] text-muted">{t('common.lastWeek', { count: insights.previousWeek.focusSessions })}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">{t('analytics.bestFocusHour')}</p>
            <p className="font-mono text-2xl font-semibold leading-none mb-1.5 text-amber">
              {String(
                [...hourData].sort((a, b) => b.focusMinutes - a.focusMinutes)[0]?.hour ?? 0,
              ).padStart(2, '0')}:00
            </p>
            <p className="text-[11px] text-muted">{t('common.thisWeek')}</p>
          </div>
        </div>
      )}

      {/* Focus split */}
      {insights && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
          <Card header={<span className="text-sm font-semibold text-text">{t('analytics.focusByTask')}</span>}>
            <div className="px-5 py-4 space-y-3">
              {insights.focusByTask.length === 0 && (
                <p className="text-xs text-muted">{t('analytics.noSessionsThisWeek')}</p>
              )}
              {insights.focusByTask.map((group) => (
                <div key={group.id ?? 'none'} className="flex items-center gap-3">
                  <span className="w-32 truncate text-xs text-muted">{group.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-purple"
                      style={{ width: `${Math.round((group.focusMinutes / maxGroupMinutes) * 100)}%` }}
                    />
                  </div>
                  <span className="w-14 text-right text-xs font-mono text-muted">{group.focusMinutes}m</span>
                </div>
              ))}
            </div>
          </Card>

          <Card header={<span className="text-sm font-semibold text-text">{t('analytics.focusByProject')}</span>}>
            <div className="px-5 py-4 space-y-3">
              {insights.focusByProject.length === 0 && (
                <p className="text-xs text-muted">{t('analytics.noSessionsThisWeek')}</p>
              )}
              {insights.focusByProject.map((group) => {
                const max = Math.max(...insights.focusByProject.map((item) => item.focusMinutes), 1);
                return (
                  <div key={group.id ?? 'none'} className="flex items-center gap-3">
                    <span className="w-32 truncate text-xs text-muted">{group.label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round((group.focusMinutes / max) * 100)}%`,
                          background: group.color ?? '#7c6af7',
                        }}
                      />
                    </div>
                    <span className="w-14 text-right text-xs font-mono text-muted">{group.focusMinutes}m</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* Productive hours */}
      {insights && (
        <Card header={<span className="text-sm font-semibold text-text">{t('analytics.productiveHours')}</span>}>
          <div className="px-5 pb-5 pt-2">
            <BarChart data={hourData} valueKey="focusMinutes" labelKey="label" color="#60a5fa" height={110} emptyLabel={t('analytics.noData')} />
          </div>
        </Card>
      )}

      {/* Heatmap */}
      {monthDaysData.length > 0 && (
        <Card header={
          <div className="flex items-center justify-between w-full">
            <span className="text-sm font-semibold text-text">{t('analytics.activityHeatmap')}</span>
            <div className="flex items-center gap-1.5 text-[10px] text-muted">
              <span>{t('analytics.less')}</span>
              {[0.1, 0.3, 0.6, 1].map((o) => (
                <div key={o} className="w-3 h-3 rounded-sm" style={{ background: `rgba(110,231,183,${o})` }} />
              ))}
              <span>{t('analytics.more')}</span>
            </div>
          </div>
        }>
          <div className="px-5 py-4">
            <HeatMap days={monthDaysData} locale={locale} />
          </div>
        </Card>
      )}
    </div>
  );
}
