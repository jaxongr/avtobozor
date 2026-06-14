export type ListingStatus =
  | 'DRAFT'
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'ARCHIVED'
  | 'PAYMENT_FAILED'
  | 'SOLD';

export interface Listing {
  id: string;
  make: string | null;
  model: string | null;
  year: number | null;
  price: string | null;
  currency: string;
  region: string | null;
  mileage: number | null;
  color: string | null;
  fuelType: string | null;
  transmission: string | null;
  position: string | null;
  condition: string | null;
  isSold: boolean;
  contactPhone: string | null;
  description?: string | null;
  rawText?: string | null;
  status: ListingStatus;
  source: string;
  channelMsgId: string | null;
  createdAt: string;
  photos: { url: string }[];
}

export type PaymentStatus =
  | 'CREATED'
  | 'AWAITING_CONFIRMATION'
  | 'PAID'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface Payment {
  id: string;
  listingId: string;
  amount: string;
  currency: string;
  cardNumber: string;
  status: PaymentStatus;
  receiptUrl: string | null;
  senderCardLast4: string | null;
  payerNote: string | null;
  createdAt: string;
  listing?: { id: string; make: string | null; model: string | null; year: number | null };
}

export interface CursorMeta {
  hasNext: boolean;
  cursor?: string;
}

export interface CursorResult<T> {
  data: T[];
  meta: CursorMeta;
}
