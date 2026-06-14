import { apiClient } from '../client';

export interface DashboardSummary {
  kpi: {
    listingsTotal: number;
    listingsToday: number;
    ridesTotal: number;
    ridesToday: number;
    leadsTotal: number;
    leadsJoined: number;
    smsSent: number;
    smsToday: number;
    serviceClients: number;
    serviceExpiring: number;
    adSent: number;
  };
  topRoutes: { route: string; count: number }[];
  daily: { date: string; rides: number; listings: number }[];
}

export const dashboardApi = {
  async summary(): Promise<DashboardSummary> {
    const { data } = await apiClient.get('/dashboard/summary');
    return data.data as DashboardSummary;
  },
};
