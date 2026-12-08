import { apiClient } from './client';

export interface FocusSession {
  id: string;
  taskId?: string;
  startedAt: string;
  endedAt?: string;
  duration: number;
  completed: boolean;
  pausedAt?: string | null;
  lastResumedAt?: string | null;
  accumulatedSeconds?: number;
  task?: { id: string; title: string; priority: string };
}

export const sessionsApi = {
  list: async (params?: { page?: number; limit?: number; taskId?: string }) => {
    const res = await apiClient.get('/sessions', { params: { page: 1, limit: 20, ...params } });
    return res.data;
  },
  get: async (id: string) => {
    const res = await apiClient.get('/sessions/' + id);
    return res.data as FocusSession;
  },
  getActive: async (): Promise<FocusSession | null> => {
    const res = await apiClient.get('/sessions/active');
    return (res.data?.data ?? null) as FocusSession | null;
  },
  start: async (data?: { taskId?: string }) => {
    const res = await apiClient.post('/sessions', data ?? {});
    return res.data as FocusSession;
  },
  pause: async (id: string) => {
    const res = await apiClient.post(`/sessions/${id}/pause`);
    return res.data as FocusSession;
  },
  resume: async (id: string) => {
    const res = await apiClient.post(`/sessions/${id}/resume`);
    return res.data as FocusSession;
  },
  complete: async (id: string, completed = true) => {
    const res = await apiClient.post(`/sessions/${id}/complete`, { completed });
    return res.data as FocusSession;
  },
};
