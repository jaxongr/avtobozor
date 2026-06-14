import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { monitoringApi } from '@/api/endpoints/monitoring';
import { extractError } from '@/api/client';

const onError = (e: unknown) => message.error(extractError(e).message);

export const useRides = (params: { from?: string; to?: string }) =>
  useQuery({ queryKey: ['rides', params], queryFn: () => monitoringApi.rides(params), staleTime: 15_000 });

export const useRidesStats = () =>
  useQuery({ queryKey: ['rides', 'stats'], queryFn: monitoringApi.ridesStats, refetchInterval: 30_000 });

export const useLeads = (params?: { fromCity?: string; toCity?: string; carModel?: string }) =>
  useQuery({
    queryKey: ['leads', params],
    queryFn: () => monitoringApi.leads(params),
    refetchInterval: 20_000,
  });

export const useLeadsStats = () =>
  useQuery({ queryKey: ['leads', 'stats'], queryFn: monitoringApi.leadsStats, refetchInterval: 30_000 });

export const useSendAd = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: monitoringApi.sendAd,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['leads'] });
      r.sent ? message.success('Reklama yuborildi') : message.warning(r.reason ?? 'Yuborilmadi');
    },
    onError,
  });
};

export const useSources = () =>
  useQuery({ queryKey: ['sources'], queryFn: monitoringApi.sources, staleTime: 30_000 });

export const useSourceActions = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['sources'] });
  return {
    create: useMutation({
      mutationFn: monitoringApi.createSource,
      onSuccess: () => {
        invalidate();
        message.success('Manba qo‘shildi');
      },
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string; active?: boolean; title?: string }) =>
        monitoringApi.updateSource(id, body),
      onSuccess: invalidate,
      onError,
    }),
    remove: useMutation({
      mutationFn: monitoringApi.deleteSource,
      onSuccess: () => {
        invalidate();
        message.success('O‘chirildi');
      },
      onError,
    }),
    run: useMutation({
      mutationFn: monitoringApi.runScraper,
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ['rides'] });
        qc.invalidateQueries({ queryKey: ['leads'] });
        message.success('Monitoring ishga tushdi');
      },
      onError,
    }),
  };
};
