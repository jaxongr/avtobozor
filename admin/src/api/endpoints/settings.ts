import { apiClient } from '../client';
import type { FeatureFlag, SettingView, TelegramSession } from '@/types';

export const settingsApi = {
  async list(): Promise<SettingView[]> {
    const { data } = await apiClient.get('/settings');
    return data.data as SettingView[];
  },
  async update(key: string, value: string): Promise<void> {
    await apiClient.patch('/settings', { key, value });
  },
  async testBot(): Promise<{ ok: boolean; bot: { id: number; username?: string; firstName: string } }> {
    const { data } = await apiClient.post('/settings/telegram/test-bot');
    return data.data;
  },
  // Feature flags / kill-switch
  async listFlags(): Promise<FeatureFlag[]> {
    const { data } = await apiClient.get('/settings/flags');
    return data.data as FeatureFlag[];
  },
  async toggleFlag(key: string, enabled: boolean): Promise<void> {
    await apiClient.patch('/settings/flags', { key, enabled });
  },
  // Telegram sessions
  async listSessions(): Promise<TelegramSession[]> {
    const { data } = await apiClient.get('/settings/telegram/sessions');
    return data.data as TelegramSession[];
  },
  async startSession(label: string, phone: string, purpose?: string): Promise<TelegramSession> {
    const { data } = await apiClient.post('/settings/telegram/sessions', { label, phone, purpose });
    return data.data as TelegramSession;
  },
  async confirmCode(id: string, code: string): Promise<TelegramSession> {
    const { data } = await apiClient.post(`/settings/telegram/sessions/${id}/confirm-code`, { code });
    return data.data as TelegramSession;
  },
  async confirmPassword(id: string, password: string): Promise<TelegramSession> {
    const { data } = await apiClient.post(`/settings/telegram/sessions/${id}/confirm-password`, {
      password,
    });
    return data.data as TelegramSession;
  },
  async setSessionActive(id: string, active: boolean): Promise<TelegramSession> {
    const { data } = await apiClient.patch(`/settings/telegram/sessions/${id}/active`, { active });
    return data.data as TelegramSession;
  },
  async removeSession(id: string): Promise<void> {
    await apiClient.delete(`/settings/telegram/sessions/${id}`);
  },
};
