import { ListingStatus } from '@prisma/client';
import { BusinessException } from '@common/errors/business-exception';

/** Ruxsat etilgan o'tishlar (CLAUDE.md status machine). */
const TRANSITIONS: Record<ListingStatus, ListingStatus[]> = {
  DRAFT: [ListingStatus.PENDING_PAYMENT, ListingStatus.ARCHIVED],
  PENDING_PAYMENT: [
    ListingStatus.PAID,
    ListingStatus.PAYMENT_FAILED,
    ListingStatus.ARCHIVED,
  ],
  PAYMENT_FAILED: [ListingStatus.PENDING_PAYMENT, ListingStatus.ARCHIVED],
  PAID: [ListingStatus.PENDING_REVIEW, ListingStatus.ARCHIVED],
  PENDING_REVIEW: [ListingStatus.APPROVED, ListingStatus.REJECTED],
  APPROVED: [ListingStatus.PUBLISHED, ListingStatus.ARCHIVED],
  REJECTED: [ListingStatus.PENDING_REVIEW, ListingStatus.ARCHIVED],
  PUBLISHED: [ListingStatus.SOLD, ListingStatus.ARCHIVED],
  SOLD: [ListingStatus.ARCHIVED],
  ARCHIVED: [],
};

export function canTransition(from: ListingStatus, to: ListingStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: ListingStatus, to: ListingStatus): void {
  if (!canTransition(from, to)) {
    throw new BusinessException(
      'E2003',
      `Holatni ${from} → ${to} ga o'tkazib bo'lmaydi`,
      { from, to },
    );
  }
}

/** Kanalга chiqishga tayyormi? (PAID + APPROVED yo'lidan o'tgan) */
export function isReadyToPublish(status: ListingStatus): boolean {
  return status === ListingStatus.APPROVED;
}
