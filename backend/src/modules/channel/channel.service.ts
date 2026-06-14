import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ListingStatus, Prisma } from '@prisma/client';
import { InputMediaPhoto } from 'grammy/types';
import { Queue } from 'bullmq';
import { PrismaService } from '@common/prisma/prisma.service';
import { BusinessException } from '@common/errors/business-exception';
import { BULL_CONNECTION, DEFAULT_JOB_OPTS, QUEUES } from '@common/queue/queue.constants';
import type { BullConnection } from '@common/queue/queue.module';
import { TelegramApiService } from '../settings/telegram-api.service';
import { ListingsService } from '../listings/listings.service';

@Injectable()
export class ChannelService implements OnModuleDestroy {
  private readonly logger = new Logger(ChannelService.name);
  private readonly queue: Queue;

  constructor(
    @Inject(BULL_CONNECTION) connection: BullConnection,
    private readonly telegram: TelegramApiService,
    private readonly listings: ListingsService,
    private readonly prisma: PrismaService,
  ) {
    this.queue = new Queue(QUEUES.PUBLISH, { connection });
  }

  /** Publish navbatiga qo'shish (idempotent guard doPublish ichida). */
  async enqueue(listingId: string): Promise<void> {
    await this.queue.add('publish', { listingId }, { ...DEFAULT_JOB_OPTS, jobId: `pub:${listingId}` });
    this.logger.log(`Publish navbatga qo'shildi: ${listingId}`);
  }

  /** Haqiqiy publish — worker chaqiradi. Faqat APPROVED + publishedAt null. */
  async doPublish(listingId: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { photos: { orderBy: { order: 'asc' }, take: 10 } },
    });
    if (!listing) {
      throw new BusinessException('E2001', 'E‘lon topilmadi');
    }
    if (listing.publishedAt || listing.channelMsgId) {
      this.logger.warn(`Listing ${listingId} allaqachon publish qilingan — o'tkazib yuborildi`);
      return;
    }
    if (listing.status !== ListingStatus.APPROVED) {
      throw new BusinessException('E4201', `E‘lon publish uchun tayyor emas (${listing.status})`);
    }

    const bot = await this.telegram.getBot();
    const channelId = await this.telegram.getChannelId();
    const caption = this.buildCaption(listing);

    let messageId: number;
    if (listing.photos.length > 0) {
      const media: InputMediaPhoto[] = listing.photos.map((p, i) => ({
        type: 'photo',
        media: p.url,
        caption: i === 0 ? caption : undefined,
        parse_mode: i === 0 ? 'HTML' : undefined,
      }));
      const sent = await bot.api.sendMediaGroup(channelId, media);
      messageId = sent[0].message_id;
    } else {
      const sent = await bot.api.sendMessage(channelId, caption, { parse_mode: 'HTML' });
      messageId = sent.message_id;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: {
          status: ListingStatus.PUBLISHED,
          publishedAt: new Date(),
          channelMsgId: String(messageId),
        },
      });
      await tx.auditLog.create({
        data: {
          action: 'listing.published',
          entity: 'listing',
          entityId: listingId,
          meta: { channelMsgId: messageId } as Prisma.InputJsonValue,
        },
      });
    });
    this.logger.log(`E‘lon kanalga chiqdi: ${listingId} → msg ${messageId}`);
  }

  /** Sotilgan deb belgilash — caption "SOTILDI" ga o'zgaradi. */
  async markSold(listingId: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { photos: { take: 1 } },
    });
    if (!listing?.channelMsgId) return;
    const bot = await this.telegram.getBot();
    const channelId = await this.telegram.getChannelId();
    const caption = `🔴 <b>SOTILDI</b>\n\n${this.buildCaption(listing)}`;
    try {
      if (listing.photos.length > 0) {
        await bot.api.editMessageCaption(channelId, Number(listing.channelMsgId), {
          caption,
          parse_mode: 'HTML',
        });
      } else {
        await bot.api.editMessageText(channelId, Number(listing.channelMsgId), caption, {
          parse_mode: 'HTML',
        });
      }
    } catch (err) {
      this.logger.warn(`SOTILDI edit xato: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private buildCaption(listing: {
    make: string | null;
    model: string | null;
    year: number | null;
    price: Prisma.Decimal | null;
    currency: string;
    region: string | null;
    mileage: number | null;
    description: string | null;
    contactPhone: string | null;
  }): string {
    const title = [listing.make, listing.model, listing.year].filter(Boolean).join(' ');
    const lines = [`🚗 <b>${this.esc(title || 'Avtomobil')}</b>`];
    if (listing.price) {
      lines.push(`💵 <b>${this.formatPrice(listing.price)} ${this.esc(listing.currency)}</b>`);
    }
    if (listing.region) lines.push(`📍 ${this.esc(listing.region)}`);
    if (listing.mileage) lines.push(`🛣 ${listing.mileage.toLocaleString('ru-RU')} km`);
    if (listing.description) lines.push(`\n${this.esc(listing.description)}`);
    if (listing.contactPhone) lines.push(`\n📞 ${this.esc(listing.contactPhone)}`);
    lines.push('\n#avtobazar');
    return lines.join('\n');
  }

  private formatPrice(price: Prisma.Decimal): string {
    return Number(price).toLocaleString('ru-RU');
  }

  private esc(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}
