import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ApiUser } from '@/types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: ApiUser | null;
  setAuth: (data: { accessToken: string; refreshToken: string; user: ApiUser }) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setAuth: (data) =>
        set({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      clear: () => set({ accessToken: null, refreshToken: null, user: null }),
    }),
    { name: 'autobazar-auth' },
  ),
);
