import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskApi, TaskListMeta, TaskListResponse, Task } from '../api/tasks';
import { projectApi } from '../api/projects';
import type {
  BulkTaskInput,
  CreateProjectInput,
  CreateTaskInput,
  Project,
  ReorderTasksInput,
  TaskPriority,
  UpdateTaskInput,
} from '@focusflow/types';
import { mutateWithOffline } from '../offline/mutations';
import { newId } from '../offline/queue';
import {
  addTaskToList,
  findProject,
  findTask,
  makeOptimisticTask,
  rememberDeletedTask,
  takeDeletedTask,
  updateTaskLists,
} from '../offline/cache';

export interface NormalizedTaskList {
  tasks: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

/**
 * Normalizes the API envelope (`{ data, meta }`) into the shape used by the
 * pages. Previously the pages read `data.tasks`, but the hook returned the
 * raw envelope, so every list rendered empty.
 */
export function useTasks(params?: any) {
  return useQuery<NormalizedTaskList>({
    queryKey: ['tasks', params],
    queryFn: async () => {
      const response: TaskListResponse = await taskApi.getTasks(params);
      const meta: TaskListMeta = response.meta ?? {
        total: response.data?.length ?? 0,
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        totalPages: 1,
        hasMore: false,
      };

      return {
        tasks: response.data ?? [],
        total: meta.total,
        page: meta.page,
        limit: meta.limit,
        totalPages: meta.totalPages,
        hasMore: Boolean(meta.hasMore),
      };
    },
    staleTime: 30000,
  });
}

export function useNextTask() {
  return useQuery({
    queryKey: ['tasks', 'next'],
    queryFn: async () => {
      const { data } = await taskApi.getNextTask();
      return data.data;
    },
    staleTime: 60000,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateTaskInput) => {
      const id = data.id ?? newId();
      const payload = { ...data, id };
      const project = data.projectId ? findProject(queryClient, data.projectId) : undefined;
      const optimistic = makeOptimisticTask(
        {
          id,
          title: data.title,
          description: data.description,
          dueDate: data.dueDate,
          priority: data.priority as TaskPriority | undefined,
          tags: data.tags,
          projectId: data.projectId,
          parentId: data.parentId,
          recurrence: data.recurrence as Task['recurrence'],
        },
        project,
      );

      return mutateWithOffline(
        { method: 'POST', url: '/tasks', data: payload, label: 'Create task' },
        async () => {
          const response = await taskApi.createTask(payload);
          return { queued: false, task: response.data.data };
        },
        () => ({ queued: true, task: optimistic }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        addTaskToList(queryClient, result.task);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const existing = findTask(queryClient, id);
      if (existing) rememberDeletedTask(existing);

      return mutateWithOffline(
        { method: 'DELETE', url: `/tasks/${id}`, label: 'Delete task' },
        async () => {
          await taskApi.deleteTask(id);
          return { queued: false };
        },
        () => ({ queued: true }),
      );
    },
    onSuccess: (result, id) => {
      if (result.queued) {
        updateTaskLists(queryClient, (tasks) => tasks.filter((task) => task.id !== id));
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useRestoreTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const existing = takeDeletedTask(id);

      return mutateWithOffline(
        { method: 'POST', url: `/tasks/${id}/restore`, label: 'Restore task' },
        async () => {
          const response = await taskApi.restoreTask(id);
          return { queued: false, task: response.data.data };
        },
        () => ({ queued: true, task: existing }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        if (result.task) addTaskToList(queryClient, result.task);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTaskInput }) => {
      const existing = findTask(queryClient, id);
      const project =
        data.projectId !== undefined && data.projectId !== null
          ? findProject(queryClient, data.projectId)
          : undefined;
      const optimistic = existing
        ? {
            ...existing,
            ...data,
            dueDate: data.dueDate !== undefined ? data.dueDate : existing.dueDate,
            updatedAt: new Date().toISOString(),
            project:
              data.projectId !== undefined
                ? project
                  ? { id: project.id, name: project.name, color: project.color }
                  : null
                : existing.project,
          }
        : undefined;

      return mutateWithOffline<{ queued: boolean; task?: Task }>(
        { method: 'PATCH', url: `/tasks/${id}`, data, label: 'Update task' },
        async () => {
          const response = await taskApi.updateTask(id, data);
          return { queued: false, task: response.data.data };
        },
        () => ({ queued: true, task: optimistic }),
      );
    },
    onSuccess: (result, { id }) => {
      if (result.queued) {
        if (result.task) {
          updateTaskLists(queryClient, (tasks) =>
            tasks.map((task) => (task.id === id ? (result.task as Task) : task)),
          );
        }
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useBulkTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: BulkTaskInput) => {
      if (data.action === 'DELETE') {
        for (const id of data.ids) {
          const task = findTask(queryClient, id);
          if (task) rememberDeletedTask(task);
        }
      }

      return mutateWithOffline(
        { method: 'POST', url: '/tasks/bulk', data, label: 'Update tasks' },
        async () => {
          const response = await taskApi.bulkTasks(data);
          return { queued: false, count: response.data.count };
        },
        () => ({ queued: true, count: data.ids.length }),
      );
    },
    onSuccess: (result, data) => {
      if (result.queued) {
        if (data.action === 'DELETE') {
          updateTaskLists(queryClient, (tasks) =>
            tasks.filter((task) => !data.ids.includes(task.id)),
          );
        } else if (data.action === 'COMPLETE') {
          updateTaskLists(queryClient, (tasks) =>
            tasks.map((task) =>
              data.ids.includes(task.id)
                ? { ...task, status: 'COMPLETED', completedAt: new Date().toISOString() }
                : task,
            ),
          );
        } else {
          updateTaskLists(queryClient, (tasks) => {
            const restored = data.ids
              .map((id) => takeDeletedTask(id))
              .filter((task): task is Task => Boolean(task));
            return [...restored, ...tasks.filter((task) => !data.ids.includes(task.id))];
          });
        }
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useReorderTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ReorderTasksInput) =>
      mutateWithOffline(
        { method: 'POST', url: '/tasks/reorder', data, label: 'Reorder tasks' },
        async () => {
          await taskApi.reorderTasks(data);
          return { queued: false };
        },
        () => ({ queued: true }),
      ),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const previous = queryClient.getQueriesData<NormalizedTaskList | Task[]>({
        queryKey: ['tasks'],
      });
      const position = new Map(data.ids.map((id, index) => [id, index]));

      queryClient.setQueriesData<NormalizedTaskList | Task[]>(
        { queryKey: ['tasks'] },
        (old) => {
          if (!old) return old;

          if (Array.isArray((old as NormalizedTaskList).tasks)) {
            const list = old as NormalizedTaskList;
            const idsInList = new Set(list.tasks.map((task) => task.id));
            const relevant = data.ids.filter((id) => idsInList.has(id));
            if (relevant.length === 0) return old;

            const reordered = [...list.tasks].sort((a, b) => {
              const aPos = position.get(a.id);
              const bPos = position.get(b.id);
              if (aPos === undefined && bPos === undefined) return 0;
              if (aPos === undefined) return 1;
              if (bPos === undefined) return -1;
              return aPos - bPos;
            });

            return {
              ...list,
              tasks: reordered.map((task) =>
                position.has(task.id) ? { ...task, sortOrder: position.get(task.id) } : task,
              ),
            };
          }

          if (Array.isArray(old)) {
            const idsInList = new Set(old.map((task) => task.id));
            const relevant = data.ids.filter((id) => idsInList.has(id));
            if (relevant.length === 0) return old;
            return [...old].sort((a, b) => {
              const aPos = position.get(a.id);
              const bPos = position.get(b.id);
              if (aPos === undefined && bPos === undefined) return 0;
              if (aPos === undefined) return 1;
              if (bPos === undefined) return -1;
              return aPos - bPos;
            });
          }

          return old;
        },
      );

      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) {
        for (const [key, value] of context.previous) {
          queryClient.setQueryData(key as any, value);
        }
      }
    },
    onSettled: (result) => {
      if (result?.queued) return;
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: projectApi.list,
    staleTime: 60000,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateProjectInput) => {
      const id = data.id ?? newId();
      const payload = { ...data, id };
      const now = new Date().toISOString();
      const optimistic = {
        id,
        name: data.name,
        color: data.color ?? '#7c6af7',
        createdAt: now,
        updatedAt: now,
        taskCount: 0,
      };

      return mutateWithOffline(
        { method: 'POST', url: '/projects', data: payload, label: 'Create project' },
        async () => {
          const response = await projectApi.create(payload);
          return { queued: false, project: response.data.data };
        },
        () => ({ queued: true, project: optimistic }),
      );
    },
    onSuccess: (result) => {
      if (result.queued) {
        queryClient.setQueryData(['projects'], (old: Project[] | undefined) => [
          ...(old ?? []),
          result.project,
        ]);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useCompleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const existing = findTask(queryClient, id);

      return mutateWithOffline<{ queued: boolean; task?: Task }>(
        { method: 'POST', url: `/tasks/${id}/complete`, label: 'Complete task' },
        async () => {
          const response = await taskApi.completeTask(id);
          return { queued: false, task: response.data.data };
        },
        () => ({
          queued: true,
          task: existing
            ? {
                ...existing,
                status: 'COMPLETED' as const,
                completedAt: new Date().toISOString(),
              }
            : undefined,
        }),
      );
    },
    onSuccess: (result, id) => {
      if (result.queued) {
        if (result.task) {
          updateTaskLists(queryClient, (tasks) =>
            tasks.map((task) => (task.id === id ? (result.task as Task) : task)),
          );
        }
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
