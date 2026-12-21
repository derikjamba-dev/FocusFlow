"use client";
import { useEffect, useMemo, useState } from 'react';
import {
  useTasks,
  useCreateTask,
  useCompleteTask,
  useDeleteTask,
  useRestoreTask,
  useBulkTasks,
  useReorderTasks,
  useProjects,
} from '../../../lib/hooks/use-tasks';
import { TaskRow } from '../../../components/features/tasks/TaskRow';
import { TaskModal } from '../../../components/features/tasks/TaskModal';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { EmptyState } from '../../../components/ui/EmptyState';
import { cn } from '../../../lib/utils';
import { useTranslation } from '../../../lib/i18n';

const FILTERS = [
  { key: 'tasks.filter.all',      status: undefined },
  { key: 'tasks.filter.active',   status: 'ACTIVE' },
  { key: 'tasks.filter.done',     status: 'COMPLETED' },
  { key: 'tasks.filter.high',     status: undefined, priority: 'HIGH' },
];

const LIMIT = 25;

export default function TasksPage() {
  const { t } = useTranslation();
  const [filterIdx, setFilterIdx] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [lastDeleted, setLastDeleted] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Debounce the search box so typing does not fire a request per keystroke.
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const filter = FILTERS[filterIdx];
  const canReorder = filterIdx === 1 && !search && !projectId && page === 1;
  const { data, isLoading } = useTasks({
    status: filter.status,
    priority: (filter as any).priority,
    projectId: projectId || undefined,
    search: search || undefined,
    page,
    limit: LIMIT,
    sortBy: canReorder ? 'sortOrder' : 'createdAt',
  });

  const completeTask = useCompleteTask();
  const createTask = useCreateTask();
  const deleteTask = useDeleteTask();
  const restoreTask = useRestoreTask();
  const bulkTasks = useBulkTasks();
  const reorderTasks = useReorderTasks();
  const { data: projects = [] } = useProjects();

  const tasks = data?.tasks ?? [];
  const pageIds = useMemo(() => tasks.map((task) => task.id), [tasks]);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const canReorderList = canReorder && tasks.length > 1 && !reorderTasks.isPending;

  const toggleSelect = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleSelectAll = () => {
    setSelected((current) =>
      allSelected
        ? current.filter((id) => !pageIds.includes(id))
        : Array.from(new Set([...current, ...pageIds])),
    );
  };

  const handleDelete = (id: string) => {
    setLastDeleted(id);
    setSelected((current) => current.filter((item) => item !== id));
    deleteTask.mutate(id);
  };

  const handleBulk = (action: 'COMPLETE' | 'DELETE') => {
    if (selected.length === 0) return;
    bulkTasks.mutate(
      { ids: selected, action },
      { onSuccess: () => setSelected([]) },
    );
  };

  const moveTask = (taskId: string, direction: -1 | 1) => {
    if (!canReorderList) return;
    const ids = tasks.map((task) => task.id);
    const from = ids.indexOf(taskId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorderTasks.mutate({ ids: next });
  };

  const handleDrop = (targetId: string) => {
    if (!canReorderList || !dragId || dragId === targetId) {
      setDragId(null);
      setDragOverId(null);
      return;
    }
    const ids = tasks.map((task) => task.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) {
      setDragId(null);
      setDragOverId(null);
      return;
    }
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    reorderTasks.mutate({ ids: next });
    setDragId(null);
    setDragOverId(null);
  };

  return (
    <div className="p-5 lg:p-7 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-text">{t('tasks.title')}</h1>
          <p className="text-sm text-muted mt-0.5">{t('common.total', { count: data?.total ?? 0 })}</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>{t('tasks.newTask')}</Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t('tasks.search')}
          aria-label={t('tasks.search')}
          className="flex-1 bg-card border border-border rounded-lg px-3.5 py-2.5 text-sm text-text placeholder-muted outline-none focus:border-accent/50 transition-colors"
        />
        <select
          value={projectId}
          onChange={(e) => { setProjectId(e.target.value); setPage(1); }}
          aria-label={t('tasks.filterProject')}
          className="bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-text outline-none focus:border-accent/60 transition-colors"
        >
          <option value="">{t('tasks.allProjects')}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.name}</option>
          ))}
        </select>
        <div className="flex gap-1.5">
          {FILTERS.map((f, i) => (
            <button
              key={f.key}
              onClick={() => { setFilterIdx(i); setPage(1); }}
              className={cn(
                'px-3.5 py-2 rounded-lg text-xs font-medium border transition-all',
                i === filterIdx
                  ? 'bg-accent/10 border-accent/30 text-accent'
                  : 'bg-transparent border-border text-muted hover:border-border2 hover:text-text',
              )}
            >
              {t(f.key)}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk action bar */}
      {tasks.length > 0 && (
        <div className="mb-2 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              className="h-4 w-4 rounded border-border2 bg-card accent-accent"
            />
            {t('tasks.selectPage')}
          </label>
          <div className="flex items-center gap-2">
            {selected.length > 0 && (
              <>
                <span className="text-xs text-muted">{t('tasks.selected', { count: selected.length })}</span>
                <Button size="sm" onClick={() => handleBulk('COMPLETE')} loading={bulkTasks.isPending}>
                  {t('tasks.complete')}
                </Button>
                <Button size="sm" variant="danger" onClick={() => handleBulk('DELETE')} loading={bulkTasks.isPending}>
                  {t('tasks.delete')}
                </Button>
              </>
            )}
            {canReorder && !reorderTasks.isPending && tasks.length > 1 && (
              <span className="text-[11px] text-muted">{t('tasks.dragHint')}</span>
            )}
            {reorderTasks.isPending && <span className="text-[11px] text-muted">{t('tasks.savingOrder')}</span>}
            {canReorder && tasks.length <= 1 && (
              <span className="text-[11px] text-muted">{t('tasks.addAnotherToReorder')}</span>
            )}
          </div>
        </div>
      )}

      {/* List */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : tasks.length === 0 ? (
          <EmptyState
            icon="◫"
            title={search ? t('tasks.noMatching') : t('tasks.noTasks')}
            description={search ? t('tasks.tryDifferentSearch') : t('tasks.createFirst')}
            action={!search ? { label: t('tasks.newTask'), onClick: () => setModalOpen(true) } : undefined}
          />
        ) : (
          <div className="px-5 py-1">
            {tasks.map((task, index) => (
              <div
                key={task.id}
                draggable={canReorderList}
                onDragStart={() => { if (canReorderList) setDragId(task.id); }}
                onDragOver={(event) => {
                  if (!canReorderList) return;
                  event.preventDefault();
                  setDragOverId(task.id);
                }}
                onDragEnd={() => { setDragId(null); setDragOverId(null); }}
                onDrop={() => handleDrop(task.id)}
                className={cn(
                  'flex items-start gap-2',
                  canReorderList && 'cursor-grab active:cursor-grabbing',
                  dragId === task.id && 'opacity-50',
                  dragOverId === task.id && dragId !== task.id && 'border-l-2 border-accent/50 pl-1',
                )}
              >
                {canReorder && (
                  <div className="mt-3 flex flex-col items-center gap-0.5 text-muted">
                    <button
                      type="button"
                      aria-label={t('tasks.moveUp', { title: task.title })}
                      disabled={!canReorderList || index === 0}
                      onClick={() => moveTask(task.id, -1)}
                      className="rounded px-1 text-[10px] leading-none hover:text-text disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ▲
                    </button>
                    <span aria-hidden="true" className="text-[10px] leading-none">⋮⋮</span>
                    <button
                      type="button"
                      aria-label={t('tasks.moveDown', { title: task.title })}
                      disabled={!canReorderList || index === tasks.length - 1}
                      onClick={() => moveTask(task.id, 1)}
                      className="rounded px-1 text-[10px] leading-none hover:text-text disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ▼
                    </button>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <TaskRow
                    task={task}
                    selectable
                    selected={selected.includes(task.id)}
                    onToggleSelect={toggleSelect}
                    onComplete={(id) => completeTask.mutate(id)}
                    onDelete={handleDelete}
                    onAddSubtask={(parentId, title) =>
                      createTask.mutate({ title, parentId })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {(data?.total ?? 0) > LIMIT && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-muted">{t('common.pageOf', { page, total: Math.ceil((data?.total ?? 1) / LIMIT) })}</span>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>{t('common.prev')}</Button>
            <Button size="sm" onClick={() => setPage((p) => p + 1)} disabled={!data?.hasMore}>{t('common.next')}</Button>
          </div>
        </div>
      )}

      {/* Undo delete toast */}
      {lastDeleted && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-text shadow-xl"
        >
          {t('tasks.deleted')}
          <button
            onClick={() => {
              restoreTask.mutate(lastDeleted);
              setLastDeleted(null);
            }}
            className="font-semibold text-accent hover:underline"
          >
            {t('common.undo')}
          </button>
          <button onClick={() => setLastDeleted(null)} aria-label={t('offline.dismiss')} className="text-muted hover:text-text">
            ✕
          </button>
        </div>
      )}

      <TaskModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
