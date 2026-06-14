import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { listingsApi, type ListingsQuery } from '@/api/endpoints/listings';
import { extractError } from '@/api/client';

export const useListings = (params: ListingsQuery) =>
  useQuery({
    queryKey: ['listings', params],
    queryFn: () => listingsApi.getAll(params),
    staleTime: 15_000,
    refetchInterval: 20_000, // jadval avtomatik yangilanadi
  });

export const useListingStats = () =>
  useQuery({
    queryKey: ['listings', 'stats'],
    queryFn: listingsApi.stats,
    refetchInterval: 15_000, // KPI har 15s yangilanadi
  });

export const useListingActions = () => {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ['listings'] });
  const onError = (e: unknown) => message.error(extractError(e).message);

  return {
    approve: useMutation({
      mutationFn: listingsApi.approve,
      onSuccess: () => {
        invalidate();
        message.success('Tasdiqlandi — publish navbatiga qo‘shildi');
      },
      onError,
    }),
    reject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        listingsApi.reject(id, reason),
      onSuccess: () => {
        invalidate();
        message.success('Rad etildi');
      },
      onError,
    }),
    publish: useMutation({
      mutationFn: listingsApi.publish,
      onSuccess: () => message.success('Publish navbatiga qo‘shildi'),
      onError,
    }),
  };
};
