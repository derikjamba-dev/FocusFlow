import axios from 'axios';
import { API_BASE_URL } from '../config';
import { useAuthStore } from '../store/auth-store';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status as number | undefined;
    const url = String(error?.config?.url ?? '');
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');

    // Revoked or expired tokens sign the device out; the login screen takes over.
    if (status === 401 && !isAuthCall) {
      useAuthStore.getState().clear();
    }

    return Promise.reject(error);
  },
);
