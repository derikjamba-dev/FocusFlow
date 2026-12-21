"use client";
import { useState } from 'react';
import { Badge } from '../../ui/Badge';
import { priorityLabel, formatRelative } from '../../../lib/utils';
import type { Task } from '../../../lib/api/tasks';
import { useTranslation } from '../../../lib/i18n';

interface TaskRowProps {
  task: Task;
  onComplete: (id: string) => void;
  onDelete?: (id: string) => void;
  onAddSubtask?: (parentId: string, title: string) => void;
  compact?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export function TaskRow({
  task,
  onComplete,
  onDelete,
  onAddSubtask,
  compact,
  selectable,
  selected,
  onToggleSelect,
}: TaskRowProps) {
  const [subtaskOpen, setSubtaskOpen] = useState(false);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const { t, locale } = useTranslation();
  const dateLocale = locale === 'pt' ? 'pt-PT' : 'en-US';
  const done = task.status === 'COMPLETED';
  const overdue = !done && task.dueDate && new Date(task.dueDate) < new Date();

  const priorityVariant = task.priority === 'HIGH' ? 'danger' : task.priority === 'MEDIUM' ? 'warning' : 'info';
  const subtasks = task.subtasks ?? [];
  const doneSubtasks = subtasks.filter((subtask) => subtask.status === 'COMPLETED').length;

  return (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0 group">
      {selectable && (
        <input
          type="checkbox"
          checked={Boolean(selected)}
          onChange={() => onToggleSelect?.(task.id)}
          aria-label={t('taskRow.select', { title: task.title })}
          className="mt-1 h-4 w-4 flex-shrink-0 rounded border-border2 bg-card accent-accent"
        />
      )}

      {/* Checkbox */}
      <button
        onClick={() => !done && onComplete(task.id)}
        aria-label={done ? t('taskRow.completed', { title: task.title }) : t('taskRow.complete', { title: task.title })}
        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all ${
          done ? 'bg-accent border-accent' : 'border-border2 hover:border-accent'
        }`}
      >
        {done && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2 5l2.5 2.5L8 3" stroke="#07080d" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </button>

      {/* Title + metadata */}
      <div className="min-w-0 flex-1">
        <span className={`block truncate text-sm ${done ? 'line-through text-muted' : 'text-text'}`}>
          {task.title}
        </span>
        {task.description && (
          <p className="mt-0.5 truncate text-[11px] text-muted">{task.description}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {task.project && (
            <span className="inline-flex items-center gap-1 text-[10px] text-muted">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: task.project.color }}
              />
              {task.project.name}
            </span>
          )}
          {(task.tags ?? []).map((tag) => (
            <span key={tag} className="rounded bg-border/40 px-1.5 py-0.5 text-[10px] text-muted">
              #{tag}
            </span>
          ))}
          {subtasks.length > 0 && (
            <span className="text-[10px] font-mono text-muted">
              {doneSubtasks}/{subtasks.length} {t('taskRow.subtasks')}
            </span>
          )}
          {task.recurrence && task.recurrence !== 'NONE' && (
            <span className="text-[10px] text-muted">↻ {task.recurrence.toLowerCase()}</span>
          )}
        </div>

        {subtasks.length > 0 && (
          <ul className="mt-1.5 space-y-0.5">
            {subtasks.map((subtask) => (
              <li key={subtask.id} className="flex items-center gap-1.5 text-[11px]">
                <span className={subtask.status === 'COMPLETED' ? 'text-accent' : 'text-muted'}>
                  {subtask.status === 'COMPLETED' ? '✓' : '○'}
                </span>
                <span className={subtask.status === 'COMPLETED' ? 'text-muted line-through' : 'text-muted'}>
                  {subtask.title}
                </span>
              </li>
            ))}
          </ul>
        )}

        {onAddSubtask && !done && (
          subtaskOpen ? (
            <form
              className="mt-1.5 flex items-center gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                const title = subtaskTitle.trim();
                if (!title) return;
                onAddSubtask(task.id, title);
                setSubtaskTitle('');
                setSubtaskOpen(false);
              }}
            >
              <input
                autoFocus
                value={subtaskTitle}
                onChange={(event) => setSubtaskTitle(event.target.value)}
                onBlur={() => { if (!subtaskTitle.trim()) setSubtaskOpen(false); }}
                maxLength={200}
                placeholder={t('taskRow.subtaskTitle')}
                className="flex-1 rounded border border-border bg-bg px-2 py-1 text-[11px] text-text outline-none focus:border-accent/60"
              />
              <button type="submit" className="text-[11px] font-medium text-accent hover:underline">
                {t('common.save')}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setSubtaskOpen(true)}
              className="mt-1 text-[10px] text-muted hover:text-accent"
            >
              {t('taskRow.addSubtask')}
            </button>
          )
        )}
      </div>

      {/* Meta */}
      {!compact && (
        <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
          <Badge variant={priorityVariant} size="sm">{priorityLabel(task.priority, dateLocale)}</Badge>
          {task.dueDate && (
            <span className={`text-[11px] font-mono ${overdue ? 'text-red' : 'text-muted'}`}>
              {formatRelative(task.dueDate, dateLocale)}
            </span>
          )}
          {task.focusSessionsCount > 0 && (
            <span className="text-[11px] text-muted font-mono">{task.focusSessionsCount}◉</span>
          )}
        </div>
      )}

      {onDelete && (
        <button
          onClick={() => onDelete(task.id)}
          aria-label={t('taskRow.delete', { title: task.title })}
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-muted hover:text-red transition-all p-1"
        >
          <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
          </svg>
        </button>
      )}
    </div>
  );
}
