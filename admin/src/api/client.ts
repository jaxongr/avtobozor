import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/auth';
import type { ApiError } from '@/types';

const baseURL = '/api/v1';

export const apiClient: AxiosInstance = axios.create({ baseURL });

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const { refreshToken, setTokens, clear } = useAuthStore.getState();
  if (!refreshToken) {
    clear();
    throw new Error('No refresh token');
  }
  try {
    const { data } = await axios.post(`${baseURL}/auth/refresh`, { refreshToken });
    const payload = data.data as { accessToken: string; refreshToken: string };
    setTokens(payload.accessToken, payload.refreshToken);
    return payload.accessToken;
  } catch (err) {
    clear();
    throw err;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error: ApiError }>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const code = error.response?.data?.error?.code;

    if (
      error.response?.status === 401 &&
      !original._retry &&
      (code === 'E1003' || code === 'E1001') &&
      !original.url?.includes('/auth/')
    ) {
      original._retry = true;
      try {
        refreshing = refreshing ?? refreshAccessToken();
        const newToken = await refreshing;
        refreshing = null;
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch (refreshErr) {
        refreshing = null;
        window.location.href = '/login';
        return Promise.reject(refreshErr);
      }
    }
    return Promise.reject(error);
  },
);

/** Standart { data } / { error } formatidan foydali xabarni chiqaradi. */
export function extractError(err: unknown): ApiError {
  if (axios.isAxiosError(err)) {
    const apiErr = (err.response?.data as { error?: ApiError } | undefined)?.error;
    if (apiErr) return apiErr;
    return { code: 'E0000', message: err.message };
  }
  return { code: 'E0000', message: 'Noma’lum xato' };
}
