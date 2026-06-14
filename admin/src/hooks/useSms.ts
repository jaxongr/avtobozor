import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { smsApi } from '@/api/endpoints/sms';
import { extractError } from '@/api/client';
import type { SequenceStep } from '@/types/sms';

const onError = (e: unknown) => message.error(extractError(e).message);

export const useTemplates = () =>
  useQuery({ queryKey: ['sms', 'templates'], queryFn: smsApi.listTemplates, staleTime: 30_000 });

export const useSequences = () =>
  useQuery({ queryKey: ['sms', 'sequences'], queryFn: smsApi.listSequences, staleTime: 30_000 });

export const useSmsLogs = () =>
  useQuery({ queryKey: ['sms', 'logs'], queryFn: smsApi.logs, refetchInterval: 15_000 });

export const useSmsLogStats = () =>
  useQuery({ queryKey: ['sms', 'logs', 'stats'], queryFn: smsApi.logStats, refetchInterval: 15_000 });

export const useSmsMap = () =>
  useQuery({ queryKey: ['sms', 'map'], queryFn: smsApi.map, refetchInterval: 15_000 });

export const useTemplateActions = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['sms', 'templates'] });
  return {
    create: useMutation({
      mutationFn: smsApi.createTemplate,
      onSuccess: () => {
        invalidate();
        message.success('Shablon qo‘shildi');
      },
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string; text?: string; order?: number; active?: boolean }) =>
        smsApi.updateTemplate(id, body),
      onSuccess: () => {
        invalidate();
        message.success('Saqlandi');
      },
      onError,
    }),
    remove: useMutation({
      mutationFn: smsApi.deleteTemplate,
      onSuccess: () => {
        invalidate();
        message.success('O‘chirildi');
      },
      onError,
    }),
  };
};

export const useSequenceActions = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['sms', 'sequences'] });
  return {
    create: useMutation({
      mutationFn: (body: { name: string; steps: SequenceStep[]; stopOn?: string[] }) =>
        smsApi.createSequence(body),
      onSuccess: () => {
        invalidate();
        message.success('Sequence yaratildi');
      },
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string; name?: string; steps?: SequenceStep[]; active?: boolean }) =>
        smsApi.updateSequence(id, body),
      onSuccess: () => {
        invalidate();
        message.success('Saqlandi');
      },
      onError,
    }),
  };
};

export const useSendSms = () =>
  useMutation({
    mutationFn: ({ phone, text }: { phone: string; text: string }) => smsApi.send(phone, text),
    onSuccess: (r) =>
      r.queued ? message.success('Navbatga qo‘shildi') : message.warning(r.reason ?? 'Yuborilmadi'),
    onError,
  });

export const useStartSequence = () =>
  useMutation({
    mutationFn: ({ phone, sequenceId, campaignId }: { phone: string; sequenceId: string; campaignId: string }) =>
      smsApi.startSequence(phone, sequenceId, campaignId),
    onSuccess: (n) => message.success(`${n} qadam rejalashtirildi`),
    onError,
  });
