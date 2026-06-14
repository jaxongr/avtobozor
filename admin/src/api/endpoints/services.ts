import { apiClient } from '../client';
import type { ServiceClient, ServiceClientStats, ServiceType } from '@/types/services';

export interface ClientsQuery {
  status?: string;
  serviceTypeId?: string;
  expiringInDays?: number;
  cursor?: string;
}

export const servicesApi = {
  // Types
  async listTypes(): Promise<ServiceType[]> {
    const { data } = await apiClient.get('/services/types');
    return data.data as ServiceType[];
  },
  async createType(body: Partial<ServiceType>): Promise<ServiceType> {
    const { data } = await apiClient.post('/services/types', body);
    return data.data as ServiceType;
  },
  async updateType(id: string, body: Partial<ServiceType>): Promise<void> {
    await apiClient.patch(`/services/types/${id}`, body);
  },
  async removeType(id: string): Promise<void> {
    await apiClient.delete(`/services/types/${id}`);
  },
  // Clients
  async listClients(params: ClientsQuery): Promise<{ data: ServiceClient[]; meta: { hasNext: boolean; cursor?: string } }> {
    const { data } = await apiClient.get('/services/clients', { params });
    return data;
  },
  async stats(): Promise<ServiceClientStats> {
    const { data } = await apiClient.get('/services/clients/stats');
    return data.data as ServiceClientStats;
  },
  async createClient(body: {
    serviceTypeId: string;
    fullName: string;
    phone: string;
    carInfo?: string;
    plateNumber?: string;
    amount?: number;
    startDate?: string;
    endDate?: string;
    note?: string;
  }): Promise<ServiceClient> {
    const { data } = await apiClient.post('/services/clients', body);
    return data.data as ServiceClient;
  },
  async renewClient(id: string, days?: number): Promise<void> {
    await apiClient.post(`/services/clients/${id}/renew`, { days });
  },
  async removeClient(id: string): Promise<void> {
    await apiClient.delete(`/services/clients/${id}`);
  },
};
