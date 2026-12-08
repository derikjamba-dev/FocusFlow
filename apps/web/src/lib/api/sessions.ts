import type {
  CompleteSessionInput,
  FocusSession,
  SessionListResponse,
  SessionQueryInput,
  StartSessionInput,
  UpdateSessionInput,
} from '@focusflow/types';
import { apiClient } from './client';

export type {
  CompleteSessionInput,
  FocusSession,
  SessionListResponse,
  SessionQueryInput,
  StartSessionInput,
  UpdateSessionInput,
};

export const sessionsApi = {
  list: async (params?: SessionQueryInput): Promise<SessionListResponse> => {
    const res = await apiClient.get<SessionListResponse>('/sessions', {
      params: { page: 1, limit: 20, ...params },
    });
    return res.data;
  },
  get: async (id: string): Promise<FocusSession> => {
    const res = await apiClient.get<FocusSession>(`/sessions/${id}`);
    return res.data;
  },
  getActive: async (): Promise<FocusSession | null> => {
    const res = await apiClient.get<{ data: FocusSession | null }>('/sessions/active');
    return res.data?.data ?? null;
  },
  start: async (data?: StartSessionInput): Promise<FocusSession> => {
    const res = await apiClient.post<FocusSession>('/sessions', data ?? {});
    return res.data;
  },
  pause: async (id: string, pausedAt?: string): Promise<FocusSession> => {
    const res = await apiClient.post<FocusSession>(`/sessions/${id}/pause`, {
      pausedAt,
    });
    return res.data;
  },
  resume: async (id: string, resumedAt?: string): Promise<FocusSession> => {
    const res = await apiClient.post<FocusSession>(`/sessions/${id}/resume`, {
      resumedAt,
    });
    return res.data;
  },
  complete: async (
    id: string,
    completed = true,
    endedAt?: string,
    note?: string,
  ): Promise<FocusSession> => {
    const res = await apiClient.post<FocusSession>(`/sessions/${id}/complete`, {
      completed,
      endedAt,
      note,
    } satisfies CompleteSessionInput);
    return res.data;
  },
  update: async (id: string, data: UpdateSessionInput): Promise<FocusSession> => {
    const res = await apiClient.patch<FocusSession>(`/sessions/${id}`, data);
    return res.data;
  },
};
