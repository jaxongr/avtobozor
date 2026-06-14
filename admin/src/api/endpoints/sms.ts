import { apiClient } from '../client';
import type {
  NumberMapEntry,
  SequenceStep,
  SmsLog,
  SmsSequence,
  SmsTemplate,
} from '@/types/sms';

export const smsApi = {
  // Templates
  async listTemplates(): Promise<SmsTemplate[]> {
    const { data } = await apiClient.get('/sms/templates');
    return data.data as SmsTemplate[];
  },
  async createTemplate(body: { name: string; text: string; order?: number }): Promise<SmsTemplate> {
    const { data } = await apiClient.post('/sms/templates', body);
    return data.data as SmsTemplate;
  },
  async updateTemplate(id: string, body: { text?: string; order?: number; active?: boolean }): Promise<void> {
    await apiClient.patch(`/sms/templates/${id}`, body);
  },
  async deleteTemplate(id: string): Promise<void> {
    await apiClient.delete(`/sms/templates/${id}`);
  },
  // Sequences
  async listSequences(): Promise<SmsSequence[]> {
    const { data } = await apiClient.get('/sms/sequences');
    return data.data as SmsSequence[];
  },
  async createSequence(body: { name: string; steps: SequenceStep[]; stopOn?: string[] }): Promise<SmsSequence> {
    const { data } = await apiClient.post('/sms/sequences', body);
    return data.data as SmsSequence;
  },
  async updateSequence(
    id: string,
    body: { name?: string; steps?: SequenceStep[]; stopOn?: string[]; active?: boolean },
  ): Promise<void> {
    await apiClient.patch(`/sms/sequences/${id}`, body);
  },
  // Send / map / logs
  async send(phone: string, text: string, campaignId?: string): Promise<{ queued: boolean; reason?: string }> {
    const { data } = await apiClient.post('/sms/send', { phone, text, campaignId });
    return data.data;
  },
  async startSequence(phone: string, sequenceId: string, campaignId: string): Promise<number> {
    const { data } = await apiClient.post('/sms/sequences/start', { phone, sequenceId, campaignId });
    return data.data as number;
  },
  async logs(): Promise<SmsLog[]> {
    const { data } = await apiClient.get('/sms/logs');
    return data.data as SmsLog[];
  },
  async logStats(): Promise<import('@/types/sms').SmsLogStats> {
    const { data } = await apiClient.get('/sms/logs/stats');
    return data.data;
  },
  async map(): Promise<NumberMapEntry[]> {
    const { data } = await apiClient.get('/sms/map');
    return data.data as NumberMapEntry[];
  },
  async optOut(phone: string, reason?: string): Promise<void> {
    await apiClient.post('/sms/opt-out', { phone, reason });
  },
};
