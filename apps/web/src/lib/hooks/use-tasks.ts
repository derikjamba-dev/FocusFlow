import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskApi, TaskListMeta, TaskListResponse, Task } from '../api/tasks';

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
    mutationFn: (data: any) => taskApi.createTask(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => taskApi.deleteTask(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useCompleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => taskApi.completeTask(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
