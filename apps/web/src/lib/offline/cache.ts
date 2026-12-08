import type { QueryClient } from '@tanstack/react-query';
import type { FocusSession, Project, Task } from '@focusflow/types';

export interface TaskListCache {
  tasks: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

export interface SessionListCache {
  data: FocusSession[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

const recentlyDeleted = new Map<string, Task>();

export function rememberDeletedTask(task: Task) {
  recentlyDeleted.set(task.id, task);
}

export function takeDeletedTask(id: string): Task | undefined {
  return recentlyDeleted.get(id);
}

export function updateTaskLists(
  queryClient: QueryClient,
  update: (tasks: Task[]) => Task[],
) {
  queryClient.setQueriesData<TaskListCache>({ queryKey: ['tasks'] }, (old) => {
    if (!old || !Array.isArray(old.tasks)) return old;
    const tasks = update(old.tasks);
    return {
      ...old,
      tasks,
      total: Math.max(0, old.total + (tasks.length - old.tasks.length)),
      hasMore: Boolean(old.hasMore),
    };
  });
}

export function addTaskToList(queryClient: QueryClient, task: Task) {
  updateTaskLists(queryClient, (tasks) =>
    tasks.some((item) => item.id === task.id) ? tasks : [task, ...tasks],
  );
}

export function findTask(queryClient: QueryClient, id: string): Task | undefined {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: ['tasks'] })) {
    const data = query.state.data as TaskListCache | Task | null | undefined;
    if (!data) continue;
    if (Array.isArray((data as TaskListCache).tasks)) {
      const found = (data as TaskListCache).tasks.find((task) => task.id === id);
      if (found) return found;
    } else if ((data as Task).id === id) {
      return data as Task;
    }
  }
  return undefined;
}

export function findProject(queryClient: QueryClient, id: string): Project | undefined {
  const projects = queryClient.getQueryData<Project[]>(['projects']);
  return projects?.find((project) => project.id === id);
}

export function updateSessionLists(
  queryClient: QueryClient,
  update: (sessions: FocusSession[]) => FocusSession[],
) {
  queryClient.setQueriesData<SessionListCache>({ queryKey: ['sessions'] }, (old) => {
    if (!old || !Array.isArray(old.data)) return old;
    return { ...old, data: update(old.data) };
  });
}

export function findSession(
  queryClient: QueryClient,
  id: string,
): FocusSession | undefined {
  const active = queryClient.getQueryData<FocusSession | null>(['sessions', 'active']);
  if (active?.id === id) return active;

  for (const query of queryClient.getQueryCache().findAll({ queryKey: ['sessions'] })) {
    const data = query.state.data as SessionListCache | FocusSession | null | undefined;
    if (!data) continue;
    if (Array.isArray((data as SessionListCache).data)) {
      const found = (data as SessionListCache).data.find((session) => session.id === id);
      if (found) return found;
    } else if ((data as FocusSession).id === id) {
      return data as FocusSession;
    }
  }
  return undefined;
}

export function makeOptimisticTask(input: {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: Task['priority'];
  tags?: string[];
  projectId?: string | null;
  parentId?: string | null;
  recurrence?: Task['recurrence'];
}, project?: Project): Task {
  const now = new Date().toISOString();
  return {
    id: input.id,
    title: input.title,
    description: input.description ?? null,
    dueDate: input.dueDate ?? null,
    priority: input.priority ?? 'MEDIUM',
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    focusSessionsCount: 0,
    tags: input.tags ?? [],
    sortOrder: 0,
    recurrence: input.recurrence ?? 'NONE',
    projectId: input.projectId ?? null,
    parentId: input.parentId ?? null,
    project: project
      ? { id: project.id, name: project.name, color: project.color }
      : null,
    subtasks: [],
  };
}
