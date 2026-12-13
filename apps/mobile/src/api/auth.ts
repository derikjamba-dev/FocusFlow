import type {
  AuthResponse,
  AuthUser,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '@focusflow/types';
import { apiClient } from './client';

export const authApi = {
  register: async (data: RegisterInput): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/register', data);
    return res.data;
  },

  login: async (data: LoginInput): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/login', data);
    return res.data;
  },

  me: async (): Promise<AuthUser> => {
    const res = await apiClient.get<{ data: AuthUser }>('/auth/me');
    return res.data.data;
  },

  updateProfile: async (data: UpdateProfileInput): Promise<AuthUser> => {
    const res = await apiClient.patch<{ data: AuthUser }>('/auth/me', data);
    return res.data.data;
  },

  changePassword: async (data: ChangePasswordInput): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/change-password', data);
    return res.data;
  },
};
