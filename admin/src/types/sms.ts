export type SmsStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'OPTED_OUT';

export interface SmsTemplate {
  id: string;
  name: string;
  text: string;
  order: number;
  active: boolean;
}

export interface SequenceStep {
  order: number;
  templateId: string;
  delayHours: number;
  condition?: string;
}

export interface SmsSequence {
  id: string;
  name: string;
  steps: SequenceStep[];
  stopOn: string[] | null;
  active: boolean;
}

export interface SmsLog {
  id: string;
  phone: string;
  templateName: string | null;
  campaignId: string | null;
  status: SmsStatus;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface SmsLogStats {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  optedOut: number;
  today: number;
}

export interface NumberMapEntry {
  phoneRef: string;
  total: number;
  steps: { templateName: string | null; status: SmsStatus; sentAt: string | null; at: string }[];
}
