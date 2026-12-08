import type {
  FocusSession,
  SessionListResponse,
  SessionQueryInput,
} from '@focusflow/types';
import { apiClient } from './client';

export type { FocusSession, SessionListResponse, SessionQueryInput };

export type SessionListParams = SessionQueryInput;

export async function startSession(taskId?: string): Promise<FocusSession> {
  const res = await apiClient.post<FocusSession>(
    '/sessions',
    taskId ? { taskId } : {},
  );
  return res.data;
}

export async function completeSession(
  id: string,
  completed = true,
): Promise<FocusSession> {
  const res = await apiClient.post<FocusSession>(`/sessions/${id}/complete`, {
    completed,
  });
  return res.data;
}

export async function pauseSession(id: string): Promise<FocusSession> {
  const res = await apiClient.post<FocusSession>(`/sessions/${id}/pause`);
  return res.data;
}

export async function resumeSession(id: string): Promise<FocusSession> {
  const res = await apiClient.post<FocusSession>(`/sessions/${id}/resume`);
  return res.data;
}

export async function getActiveSession(): Promise<FocusSession | null> {
  const res = await apiClient.get<{ data: FocusSession | null }>('/sessions/active');
  return res.data?.data ?? null;
}

export async function getSessions(
  params?: SessionListParams,
): Promise<SessionListResponse> {
  const res = await apiClient.get<SessionListResponse>('/sessions', {
    params: { page: 1, limit: 20, ...params },
  });
  return res.data;
}

export async function getSession(id: string): Promise<FocusSession> {
  const res = await apiClient.get<FocusSession>(`/sessions/${id}`);
  return res.data;
}
