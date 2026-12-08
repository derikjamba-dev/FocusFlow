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

export type TaskListParams = TaskQueryInput;

export async function getTasks(params?: TaskListParams): Promise<TaskListResponse> {
  const res = await apiClient.get<TaskListResponse>('/tasks', { params });
  return res.data;
}

export async function getNextTask(): Promise<{ data: Task | null }> {
  const res = await apiClient.get<{ data: Task | null }>('/tasks/next');
  return res.data;
}

export async function getCompletedToday(): Promise<{ data: Task[] }> {
  const res = await apiClient.get<{ data: Task[] }>('/tasks/completed-today');
  return res.data;
}

export async function getOverdue(): Promise<{ data: Task[] }> {
  const res = await apiClient.get<{ data: Task[] }>('/tasks/overdue');
  return res.data;
}

export async function getTask(id: string): Promise<{ data: Task }> {
  const res = await apiClient.get<{ data: Task }>(`/tasks/${id}`);
  return res.data;
}

export async function createTask(
  data: CreateTaskInput,
): Promise<{ message: string; data: Task }> {
  const res = await apiClient.post<{ message: string; data: Task }>('/tasks', data);
  return res.data;
}

export async function updateTask(
  id: string,
  data: UpdateTaskInput,
): Promise<{ message: string; data: Task }> {
  const res = await apiClient.patch<{ message: string; data: Task }>(
    `/tasks/${id}`,
    data,
  );
  return res.data;
}

export async function deleteTask(id: string): Promise<{ message: string }> {
  const res = await apiClient.delete<{ message: string }>(`/tasks/${id}`);
  return res.data;
}

export async function completeTask(id: string): Promise<{ message: string; data: Task }> {
  const res = await apiClient.post<{ message: string; data: Task }>(
    `/tasks/${id}/complete`,
  );
  return res.data;
}
