export interface ServiceType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  defaultDays: number;
  price: string | null;
  reminderDays: number[];
  smsTemplate: string | null;
  active: boolean;
}

export type ServiceClientStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'RENEWED' | 'CANCELLED';

export interface ServiceClient {
  id: string;
  fullName: string;
  phone: string;
  serviceType: { id: string; name: string; slug: string };
  carInfo: string | null;
  plateNumber: string | null;
  amount: string | null;
  startDate: string;
  endDate: string;
  daysLeft: number;
  status: ServiceClientStatus;
  note: string | null;
  createdAt: string;
}

export interface ServiceClientStats {
  total: number;
  active: number;
  expiring: number;
  expired: number;
}
