import { apiClient } from '../client';
import type { Lead, LeadsStats, RidePost, RidesStats, ScrapeSource } from '@/types/monitoring';

export const monitoringApi = {
  // Rides (taksi e'lonlari)
  async rides(params: { from?: string; to?: string; cursor?: string }): Promise<{ data: RidePost[]; meta: { hasNext: boolean; cursor?: string } }> {
    const { data } = await apiClient.get('/monitoring/rides', { params });
    return data;
  },
  async ridesStats(): Promise<RidesStats> {
    const { data } = await apiClient.get('/monitoring/rides/stats');
    return data.data as RidesStats;
  },
  async rideOne(id: string): Promise<RidePost & { rawText: string | null; phone: string | null }> {
    const { data } = await apiClient.get(`/monitoring/rides/${id}`);
    return data.data;
  },
  // Leads
  async leads(params?: { fromCity?: string; toCity?: string; carModel?: string; joined?: string }): Promise<Lead[]> {
    const { data } = await apiClient.get('/monitoring/leads', { params });
    return data.data as Lead[];
  },
  async leadsStats(): Promise<LeadsStats> {
    const { data } = await apiClient.get('/monitoring/leads/stats');
    return data.data as LeadsStats;
  },
  async sendAd(id: string): Promise<{ sent: boolean; reason?: string }> {
    const { data } = await apiClient.post(`/monitoring/leads/${id}/send-ad`);
    return data.data;
  },
  async exportLeads(): Promise<Blob> {
    const res = await apiClient.get('/monitoring/leads/export', { responseType: 'blob' });
    return res.data as Blob;
  },
  // Scraper sources
  async sources(): Promise<ScrapeSource[]> {
    const { data } = await apiClient.get('/scraper/sources');
    return data.data as ScrapeSource[];
  },
  async createSource(body: { type: string; purpose: string; ref: string; title?: string }): Promise<ScrapeSource> {
    const { data } = await apiClient.post('/scraper/sources', body);
    return data.data as ScrapeSource;
  },
  async updateSource(id: string, body: { active?: boolean; title?: string }): Promise<void> {
    await apiClient.patch(`/scraper/sources/${id}`, body);
  },
  async deleteSource(id: string): Promise<void> {
    await apiClient.delete(`/scraper/sources/${id}`);
  },
  async runScraper(): Promise<unknown> {
    // Real-time worker'ni (qayta) ishga tushiradi — avto-discovery + backfill
    const { data } = await apiClient.post('/monitoring/start');
    return data.data;
  },
  async status(): Promise<{ running: boolean; runners: { purpose: string; groups: number }[] }> {
    const { data } = await apiClient.get('/monitoring/status');
    return data.data;
  },
};
