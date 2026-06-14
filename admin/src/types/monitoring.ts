export interface RidePost {
  id: string;
  fromCity: string | null;
  toCity: string | null;
  departText: string | null;
  carModel: string | null;
  seats: number | null;
  price: string | null;
  currency: string;
  direction: string | null;
  confidence: number;
  phone: string | null;
  createdAt: string;
}

export interface RidesStats {
  total: number;
  withPhone: number;
  today: number;
  topRoutes: { route: string; count: number }[];
}

export interface Lead {
  id: string;
  phone: string;
  route: string;
  carModel: string | null;
  ridePostCount: number;
  joinedBot: boolean;
  joinedGroup: boolean;
  optOut: boolean;
  adSmsCount: number;
  lastAdSmsAt: string | null;
  lastSeenAt: string;
}

export interface LeadsStats {
  total: number;
  joined: number;
  optedOut: number;
  adSent: number;
}

export type SourcePurpose = 'CAR_SALE' | 'TAXI';

export interface ScrapeSource {
  id: string;
  type: 'GROUP' | 'CHANNEL';
  purpose: SourcePurpose;
  ref: string;
  title: string | null;
  lastSeenMsgId: number;
  active: boolean;
  createdAt: string;
}
