"use client";
import { useMemo } from 'react';
import { useTasks, useCompleteTask } from '../../../lib/hooks/use-tasks';
import { TaskRow } from '../../../components/features/tasks/TaskRow';
import { Spinner } from '../../../components/ui/Spinner';
import { EmptyState } from '../../../components/ui/EmptyState';
import { formatRelative, localDateKey } from '../../../lib/utils';
import { useTranslation } from '../../../lib/i18n';

function dateKey(value: string | null) {
  if (!value) return 'none';
  return localDateKey(value);
}

export default function AgendaPage() {
  const { t, locale } = useTranslation();
  const { data, isLoading } = useTasks({
    status: 'ACTIVE',
    limit: 100,
    sortBy: 'dueDate',
  });
  const completeTask = useCompleteTask();
  const dateLocale = locale === 'pt' ? 'pt-PT' : 'en-US';

  const bucketLabel = (key: string) => {
    if (key === 'none') return t('agenda.noDueDate');
    const today = localDateKey();
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = localDateKey(tomorrowDate);
    if (key < today) return t('agenda.overdue');
    if (key === today) return t('agenda.today');
    if (key === tomorrow) return t('agenda.tomorrow');
    return new Date(`${key}T12:00:00`).toLocaleDateString(dateLocale, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  };

  const groups = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const task of data?.tasks ?? []) {
      const key = dateKey(task.dueDate);
      map.set(key, [...(map.get(key) ?? []), task]);
    }
    const keys = [...map.keys()].filter((key) => key !== 'none').sort();
    if (map.has('none')) keys.push('none');
    return keys.map((key) => ({ key, label: bucketLabel(key), tasks: map.get(key) ?? [] }));
  }, [data?.tasks, locale]);

  return (
    <div className="p-5 lg:p-7 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-bold text-text">{t('agenda.title')}</h1>
        <p className="text-sm text-muted mt-0.5">{t('agenda.subtitle')}</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : groups.length === 0 ? (
        <div className="bg-card border border-border rounded-xl">
          <EmptyState
            icon="◷"
            title={t('agenda.nothingScheduled')}
            description={t('agenda.addDueDate')}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.key} className="bg-card border border-border rounded-xl overflow-hidden">
              <header className="flex items-center justify-between border-b border-border px-5 py-3">
                <h2 className={`text-xs font-semibold uppercase tracking-wider ${group.key !== 'none' && group.key < localDateKey() ? 'text-red' : 'text-text'}`}>
                  {group.label}
                </h2>
                <span className="text-[11px] text-muted">{t('agenda.tasksCount', { count: group.tasks.length })}</span>
              </header>
              <div className="px-5 py-1">
                {group.tasks.map((task) => (
                  <div key={task.id}>
                    <TaskRow
                      task={task}
                      onComplete={(id) => completeTask.mutate(id)}
                    />
                    {task.dueDate && (
                      <p className="pb-1 pl-8 text-[10px] text-muted">
                        {formatRelative(task.dueDate, dateLocale)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
