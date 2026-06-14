import { Injectable, Logger } from '@nestjs/common';
import { ListingStatus, Payment, PaymentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';
import { SettingsService } from '../settings/settings.service';
import { SETTING_KEYS } from '../settings/settings.constants';
import { ListingsService } from '../listings/listings.service';
import { CreatePaymentDto, QueryPaymentsDto, SubmitReceiptDto } from './dto/payment.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly listings: ListingsService,
    private readonly crypto: CryptoService,
  ) {}

  /** To'lov yaratish — karta raqami va narx sozlamalardan olinadi. */
  async create(dto: CreatePaymentDto): Promise<Payment> {
    const listing = await this.listings.findOne(dto.listingId);

    // Bir e'londa faol to'lov bo'lsa — qaytaramiz (idempotent).
    const active = await this.prisma.payment.findFirst({
      where: {
        listingId: listing.id,
        status: { in: [PaymentStatus.CREATED, PaymentStatus.AWAITING_CONFIRMATION] },
      },
    });
    if (active) return active;

    if (listing.status === ListingStatus.PAID || listing.paidAt) {
      throw new BusinessException('E4010', 'E‘lon allaqachon to‘langan');
    }

    const card = await this.settings.getValue(SETTING_KEYS.PAYMENT_CARD_NUMBER);
    if (!card) {
      throw new BusinessException('E4301', 'To‘lov kartasi sozlanmagan (Sozlamalar → To‘lov)');
    }
    const priceRaw = await this.settings.getValue(SETTING_KEYS.PAYMENT_LISTING_PRICE);
    const amount = new Prisma.Decimal(priceRaw && !Number.isNaN(Number(priceRaw)) ? priceRaw : 0);

    // E'lonni to'lov kutish holatiga o'tkazamiz (DRAFT → PENDING_PAYMENT).
    if (listing.status === ListingStatus.DRAFT) {
      await this.listings.transition(listing.id, ListingStatus.PENDING_PAYMENT);
    }

    const payment = await this.prisma.payment.create({
      data: {
        listingId: listing.id,
        amount,
        currency: 'UZS',
        cardNumber: this.crypto.maskCard(card),
        status: PaymentStatus.CREATED,
        idempotencyKey: randomUUID(),
      },
    });
    this.logger.log(`To‘lov yaratildi: ${payment.id} listing=${listing.id}`);
    return payment;
  }

  /** Foydalanuvchi chek yuklaydi → tasdiq kutiladi. */
  async submitReceipt(id: string, dto: SubmitReceiptDto): Promise<Payment> {
    const payment = await this.getOrThrow(id);
    if (payment.status !== PaymentStatus.CREATED) {
      throw new BusinessException('E2003', 'Bu to‘lovga chek yuklab bo‘lmaydi');
    }
    return this.prisma.payment.update({
      where: { id },
      data: {
        receiptUrl: dto.receiptUrl,
        senderCardLast4: dto.senderCardLast4,
        payerNote: dto.payerNote,
        status: PaymentStatus.AWAITING_CONFIRMATION,
      },
    });
  }

  /** Bot: foydalanuvchi "To'ladim" tugmasini bosdi → admin tasdig'i kutiladi. */
  async claimTransfer(id: string, note?: string): Promise<Payment> {
    const payment = await this.getOrThrow(id);
    if (payment.status === PaymentStatus.AWAITING_CONFIRMATION) {
      return payment;
    }
    if (payment.status !== PaymentStatus.CREATED) {
      throw new BusinessException('E2003', 'Bu to‘lov holatini o‘zgartirib bo‘lmaydi');
    }
    return this.prisma.payment.update({
      where: { id },
      data: { status: PaymentStatus.AWAITING_CONFIRMATION, payerNote: note },
    });
  }

  /** Admin tasdiqlaydi → listing PAID → review pipeline. Idempotent + audit. */
  async confirm(id: string, actorId: string): Promise<Payment> {
    const payment = await this.getOrThrow(id);
    if (payment.status === PaymentStatus.PAID) {
      return payment; // idempotent
    }
    if (payment.status !== PaymentStatus.AWAITING_CONFIRMATION) {
      throw new BusinessException('E2003', 'To‘lov tasdiqlash uchun tayyor emas');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.payment.update({
        where: { id },
        data: { status: PaymentStatus.PAID, confirmedById: actorId, confirmedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'payment.confirm',
          entity: 'payment',
          entityId: id,
          meta: { listingId: payment.listingId, amount: payment.amount.toString() } as Prisma.InputJsonValue,
        },
      });
      return res;
    });

    // Listing: PENDING_PAYMENT → PAID → PENDING_REVIEW (event-driven publish pipeline)
    await this.listings.transition(payment.listingId, ListingStatus.PAID, actorId);
    await this.listings.transition(payment.listingId, ListingStatus.PENDING_REVIEW, actorId);

    this.logger.log(`To‘lov tasdiqlandi: ${id} → listing ${payment.listingId} PAID`);
    return updated;
  }

  async reject(id: string, reason: string, actorId: string): Promise<Payment> {
    const payment = await this.getOrThrow(id);
    if (payment.status === PaymentStatus.PAID) {
      throw new BusinessException('E2003', 'To‘langan to‘lovni rad etib bo‘lmaydi');
    }
    const updated = await this.prisma.payment.update({
      where: { id },
      data: { status: PaymentStatus.REJECTED, rejectedReason: reason },
    });
    await this.prisma.auditLog.create({
      data: { actorId, action: 'payment.reject', entity: 'payment', entityId: id, meta: { reason } },
    });
    return updated;
  }

  async findAll(query: QueryPaymentsDto) {
    const take = query.limit + 1;
    const items = await this.prisma.payment.findMany({
      where: query.status ? { status: query.status } : undefined,
      take,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      skip: query.cursor ? 1 : 0,
      orderBy: { createdAt: 'desc' },
      include: {
        listing: { select: { id: true, make: true, model: true, year: true } },
      },
    });
    const hasNext = items.length > query.limit;
    const trimmed = hasNext ? items.slice(0, query.limit) : items;
    return {
      items: trimmed,
      meta: { hasNext, cursor: trimmed.at(-1)?.id },
    };
  }

  private async getOrThrow(id: string): Promise<Payment> {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) {
      throw new BusinessException('E2001', 'To‘lov topilmadi');
    }
    return payment;
  }
}
