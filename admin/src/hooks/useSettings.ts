import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { settingsApi } from '@/api/endpoints/settings';
import { extractError } from '@/api/client';

const KEYS = {
  settings: ['settings'] as const,
  flags: ['settings', 'flags'] as const,
  sessions: ['settings', 'sessions'] as const,
};

export const useSettings = () =>
  useQuery({ queryKey: KEYS.settings, queryFn: settingsApi.list, staleTime: 30_000 });

export const useUpdateSetting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      settingsApi.update(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.settings });
      message.success('Saqlandi');
    },
    onError: (e) => message.error(extractError(e).message),
  });
};

export const useTestBot = () =>
  useMutation({
    mutationFn: settingsApi.testBot,
    onSuccess: (r) => message.success(`Bot ulandi: @${r.bot.username ?? r.bot.firstName}`),
    onError: (e) => message.error(extractError(e).message),
  });

export const useFlags = () =>
  useQuery({ queryKey: KEYS.flags, queryFn: settingsApi.listFlags, staleTime: 15_000 });

export const useToggleFlag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      settingsApi.toggleFlag(key, enabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.flags });
      message.success('Yangilandi');
    },
    onError: (e) => message.error(extractError(e).message),
  });
};

export const useSessions = () =>
  useQuery({ queryKey: KEYS.sessions, queryFn: settingsApi.listSessions, staleTime: 10_000 });

export const useSessionMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: KEYS.sessions });
  const onError = (e: unknown) => message.error(extractError(e).message);

  return {
    start: useMutation({
      mutationFn: ({ label, phone, purpose }: { label: string; phone: string; purpose?: string }) =>
        settingsApi.startSession(label, phone, purpose),
      onSuccess: () => {
        invalidate();
        message.success('Kod yuborildi — telefoningizni tekshiring');
      },
      onError,
    }),
    confirmCode: useMutation({
      mutationFn: ({ id, code }: { id: string; code: string }) =>
        settingsApi.confirmCode(id, code),
      onSuccess: invalidate,
      onError,
    }),
    confirmPassword: useMutation({
      mutationFn: ({ id, password }: { id: string; password: string }) =>
        settingsApi.confirmPassword(id, password),
      onSuccess: () => {
        invalidate();
        message.success('Sessiya aktivlashtirildi');
      },
      onError,
    }),
    setActive: useMutation({
      mutationFn: ({ id, active }: { id: string; active: boolean }) =>
        settingsApi.setSessionActive(id, active),
      onSuccess: invalidate,
      onError,
    }),
    remove: useMutation({
      mutationFn: (id: string) => settingsApi.removeSession(id),
      onSuccess: () => {
        invalidate();
        message.success('O‘chirildi');
      },
      onError,
    }),
  };
};
