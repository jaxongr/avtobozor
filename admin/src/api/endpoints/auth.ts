import { apiClient } from '../client';
import type { ApiUser, AuthResponse } from '@/types';

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post('/auth/login', { email, password });
    return data.data as AuthResponse;
  },
  async me(): Promise<ApiUser> {
    const { data } = await apiClient.get('/auth/me');
    return data.data as ApiUser;
  },
  async logout(refreshToken: string): Promise<void> {
    await apiClient.post('/auth/logout', { refreshToken });
  },
};
