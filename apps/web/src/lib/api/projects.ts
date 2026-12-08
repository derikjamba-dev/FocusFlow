import type {
  CreateProjectInput,
  Project,
  UpdateProjectInput,
} from '@focusflow/types';
import { apiClient } from './client';

export const projectApi = {
  list: async (): Promise<Project[]> => {
    const res = await apiClient.get<{ data: Project[] }>('/projects');
    return res.data.data ?? [];
  },

  create: (data: CreateProjectInput) =>
    apiClient.post<{ message: string; data: Project }>('/projects', data),

  update: (id: string, data: UpdateProjectInput) =>
    apiClient.patch<{ message: string; data: Project }>(`/projects/${id}`, data),

  remove: (id: string) =>
    apiClient.delete<{ message: string }>(`/projects/${id}`),
};
