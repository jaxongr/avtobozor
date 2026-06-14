import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { paymentsApi, type PaymentsQuery } from '@/api/endpoints/payments';
import { extractError } from '@/api/client';

export const usePayments = (params: PaymentsQuery) =>
  useQuery({
    queryKey: ['payments', params],
    queryFn: () => paymentsApi.getAll(params),
    staleTime: 15_000,
  });

export const usePaymentActions = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['payments'] });
    qc.invalidateQueries({ queryKey: ['listings'] });
  };
  const onError = (e: unknown) => message.error(extractError(e).message);

  return {
    confirm: useMutation({
      mutationFn: paymentsApi.confirm,
      onSuccess: () => {
        invalidate();
        message.success('To‘lov tasdiqlandi — e‘lon PAID');
      },
      onError,
    }),
    reject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        paymentsApi.reject(id, reason),
      onSuccess: () => {
        invalidate();
        message.success('Rad etildi');
      },
      onError,
    }),
  };
};
