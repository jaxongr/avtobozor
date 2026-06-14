import type { ListingStatus, PaymentStatus } from '@/types/listing';

export const LISTING_STATUS: Record<ListingStatus, { color: string; text: string }> = {
  DRAFT: { color: 'default', text: 'Qoralama' },
  PENDING_PAYMENT: { color: 'orange', text: 'To‘lov kutilmoqda' },
  PAYMENT_FAILED: { color: 'red', text: 'To‘lov xato' },
  PAID: { color: 'cyan', text: 'To‘langan' },
  PENDING_REVIEW: { color: 'gold', text: 'Moderatsiya' },
  APPROVED: { color: 'blue', text: 'Tasdiqlangan' },
  PUBLISHED: { color: 'green', text: 'Kanalda' },
  REJECTED: { color: 'red', text: 'Rad etilgan' },
  ARCHIVED: { color: 'default', text: 'Arxiv' },
  SOLD: { color: 'magenta', text: 'Sotilgan' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { color: string; text: string }> = {
  CREATED: { color: 'default', text: 'Yaratilgan' },
  AWAITING_CONFIRMATION: { color: 'gold', text: 'Tasdiq kutilmoqda' },
  PAID: { color: 'green', text: 'To‘langan' },
  REJECTED: { color: 'red', text: 'Rad etilgan' },
  CANCELLED: { color: 'default', text: 'Bekor qilingan' },
  REFUNDED: { color: 'purple', text: 'Qaytarilgan' },
};

export const formatPrice = (price: string | null, currency = ''): string => {
  if (!price) return '—';
  return `${Number(price).toLocaleString('ru-RU')} ${currency}`.trim();
};
