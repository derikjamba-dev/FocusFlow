import axios from 'axios';
import { useAuthStore } from '../../store/auth-store';

export const apiClient = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL || 'https://focusflow-api-6a4f.onrender.com/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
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

    // A revoked/expired token must drop the local session. Offline queue
    // entries are kept (namespaced per user) and resume after logging in.
    if (status === 401 && !isAuthCall && typeof window !== 'undefined') {
      useAuthStore.getState().clear();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?expired=1');
      }
    }

    return Promise.reject(error);
  },
);
