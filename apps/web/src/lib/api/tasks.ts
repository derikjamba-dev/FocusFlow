import { apiClient } from './client';

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate?: string | null;
  focusSessionsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore?: boolean;
}

export interface TaskListResponse {
  data: Task[];
  meta: TaskListMeta;
}

export const taskApi = {
  getTasks: async (params?: any): Promise<TaskListResponse> => {
    const res = await apiClient.get<TaskListResponse>('/tasks', { params });
    return res.data;
  },

  getNextTask: () =>
    apiClient.get('/tasks/next'),

  getTask: (id: string) =>
    apiClient.get(`/tasks/${id}`),

  createTask: (data: any) =>
    apiClient.post('/tasks', data),

  updateTask: (id: string, data: any) =>
    apiClient.patch(`/tasks/${id}`, data),

  deleteTask: (id: string) =>
    apiClient.delete(`/tasks/${id}`),

  completeTask: (id: string) =>
    apiClient.post(`/tasks/${id}/complete`),

  getCompletedToday: () =>
    apiClient.get('/tasks/completed-today'),

  getOverdue: () =>
    apiClient.get('/tasks/overdue'),
};
