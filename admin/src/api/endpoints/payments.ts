import { apiClient } from '../client';
import type { CursorResult, Payment, PaymentStatus } from '@/types/listing';

export interface PaymentsQuery {
  status?: PaymentStatus;
  cursor?: string;
  limit?: number;
}

export const paymentsApi = {
  async getAll(params: PaymentsQuery): Promise<CursorResult<Payment>> {
    const { data } = await apiClient.get('/payments', { params });
    return data as CursorResult<Payment>;
  },
  async confirm(id: string): Promise<void> {
    await apiClient.patch(`/payments/${id}/confirm`);
  },
  async reject(id: string, reason: string): Promise<void> {
    await apiClient.patch(`/payments/${id}/reject`, { reason });
  },
};
