import { apiClient } from '../client';
import type { CursorResult, Listing, ListingStatus } from '@/types/listing';

export interface ListingsQuery {
  status?: ListingStatus;
  region?: string;
  make?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export const listingsApi = {
  async getAll(params: ListingsQuery): Promise<CursorResult<Listing>> {
    const { data } = await apiClient.get('/listings', { params });
    return data as CursorResult<Listing>;
  },
  async stats(): Promise<{
    total: number;
    today: number;
    withPhone: number;
    published: number;
    byStatus: Record<string, number>;
  }> {
    const { data } = await apiClient.get('/listings/stats');
    return data.data;
  },
  async getOne(id: string): Promise<Listing & { photos: { url: string }[] }> {
    const { data } = await apiClient.get(`/listings/${id}`);
    return data.data;
  },
  async priceAnalytics(): Promise<
    { make: string; model: string | null; count: number; avg: number; min: number; max: number }[]
  > {
    const { data } = await apiClient.get('/listings/price-analytics');
    return data.data;
  },
  async approve(id: string): Promise<void> {
    await apiClient.patch(`/listings/${id}/approve`);
  },
  async reject(id: string, reason: string): Promise<void> {
    await apiClient.patch(`/listings/${id}/reject`, { reason });
  },
  async publish(id: string): Promise<void> {
    await apiClient.post(`/channel/publish/${id}`);
  },
};
