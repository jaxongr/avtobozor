import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { servicesApi, type ClientsQuery } from '@/api/endpoints/services';
import { extractError } from '@/api/client';
import type { ServiceType } from '@/types/services';

const onError = (e: unknown) => message.error(extractError(e).message);

export const useServiceTypes = () =>
  useQuery({ queryKey: ['services', 'types'], queryFn: servicesApi.listTypes, staleTime: 60_000 });

export const useServiceClients = (params: ClientsQuery) =>
  useQuery({
    queryKey: ['services', 'clients', params],
    queryFn: () => servicesApi.listClients(params),
    staleTime: 20_000,
  });

export const useServiceStats = () =>
  useQuery({ queryKey: ['services', 'stats'], queryFn: servicesApi.stats, refetchInterval: 30_000 });

export const useServiceTypeActions = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['services', 'types'] });
  return {
    create: useMutation({
      mutationFn: (body: Partial<ServiceType>) => servicesApi.createType(body),
      onSuccess: () => {
        invalidate();
        message.success('Xizmat turi qo‘shildi');
      },
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: Partial<ServiceType> & { id: string }) =>
        servicesApi.updateType(id, body),
      onSuccess: invalidate,
      onError,
    }),
    remove: useMutation({
      mutationFn: servicesApi.removeType,
      onSuccess: () => {
        invalidate();
        message.success('O‘chirildi');
      },
      onError,
    }),
  };
};

export const useServiceClientActions = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['services', 'clients'] });
    qc.invalidateQueries({ queryKey: ['services', 'stats'] });
  };
  return {
    create: useMutation({
      mutationFn: servicesApi.createClient,
      onSuccess: () => {
        invalidate();
        message.success('Mijoz qo‘shildi');
      },
      onError,
    }),
    renew: useMutation({
      mutationFn: ({ id, days }: { id: string; days?: number }) => servicesApi.renewClient(id, days),
      onSuccess: () => {
        invalidate();
        message.success('Muddat uzaytirildi');
      },
      onError,
    }),
    remove: useMutation({
      mutationFn: servicesApi.removeClient,
      onSuccess: () => {
        invalidate();
        message.success('Bekor qilindi');
      },
      onError,
    }),
  };
};
