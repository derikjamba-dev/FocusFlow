import type {
  CreateTaskInput,
  PaginationMeta,
  Task,
  TaskListResponse,
  TaskQueryInput,
  UpdateTaskInput,
} from '@focusflow/types';
import { apiClient } from './client';

export type {
  CreateTaskInput,
  PaginationMeta,
  Task,
  TaskListResponse,
  TaskQueryInput,
  UpdateTaskInput,
};

/** Backwards-compatible alias used by the existing hooks/pages. */
export type TaskListMeta = PaginationMeta;

export const taskApi = {
  getTasks: async (params?: TaskQueryInput): Promise<TaskListResponse> => {
    const res = await apiClient.get<TaskListResponse>('/tasks', { params });
    return res.data;
  },

  getNextTask: () => apiClient.get<{ data: Task | null }>('/tasks/next'),

  getTask: (id: string) => apiClient.get<{ data: Task }>(`/tasks/${id}`),

  createTask: (data: CreateTaskInput) =>
    apiClient.post<{ message: string; data: Task }>('/tasks', data),

  updateTask: (id: string, data: UpdateTaskInput) =>
    apiClient.patch<{ message: string; data: Task }>(`/tasks/${id}`, data),

  deleteTask: (id: string) => apiClient.delete<{ message: string }>(`/tasks/${id}`),

  completeTask: (id: string) =>
    apiClient.post<{ message: string; data: Task }>(`/tasks/${id}/complete`),

  getCompletedToday: () => apiClient.get<{ data: Task[] }>('/tasks/completed-today'),

  getOverdue: () => apiClient.get<{ data: Task[] }>('/tasks/overdue'),
};
