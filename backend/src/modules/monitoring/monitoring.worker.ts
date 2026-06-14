import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ListingSource,
  ListingStatus,
  Prisma,
  ScrapeSourcePurpose,
  ScrapeSourceType,
  TelegramSessionPurpose,
} from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { NewMessage, NewMessageEvent } from 'telegram/events';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { EVENTS, CarListingFoundEvent, RideFoundEvent } from '@common/events/events';
import { FeatureFlagsService } from '../settings/feature-flags.service';
import { FEATURE_FLAGS } from '../settings/settings.constants';
import { TelegramSessionService } from '../settings/telegram-session.service';
import { carDedupeHash, parseCar } from '../scraper/car-listing-parser';
import { parsePhone, parseRide } from './ride-parser';
import { RidesService } from './rides.service';
import { MediaService } from './media.service';

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

interface PurposeRunner {
  purpose: ScrapeSourcePurpose;
  client: TelegramClient;
  handler: (event: NewMessageEvent) => Promise<void>;
  chatTitles: Map<string, string>; // chatId → title
}

const SESSION_PURPOSE: Record<ScrapeSourcePurpose, TelegramSessionPurpose> = {
  CAR_SALE: TelegramSessionPurpose.CAR_SALE,
  TAXI: TelegramSessionPurpose.TAXI,
};

/**
 * REAL-TIME monitoring (TAXI + CAR_SALE). Har maqsad o'z aktiv sessiyasi bilan
 * doimiy ulangan turadi. Sessiyaga ulangan BARCHA guruh/kanal AVTOMATIK
 * tinglanadi (qo'lda manba qo'shish shart emas). Faqat TELEFON RAQAMI bor
 * e'lonlar qayta ishlanadi:
 *   TAXI     → RidePost + Lead + real-vaqt reklama SMS
 *   CAR_SALE → Listing (avto-sotuv, review queue)
 */
@Injectable()
export class MonitoringWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MonitoringWorker.name);
  private runners: PurposeRunner[] = [];
  private starting = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly sessions: TelegramSessionService,
    private readonly flags: FeatureFlagsService,
    private readonly rides: RidesService,
    private readonly media: MediaService,
    private readonly events: EventEmitter2,
  ) {}

  private healthTimer?: NodeJS.Timeout;

  async onModuleInit(): Promise<void> {
    setTimeout(() => void this.restart().catch(() => undefined), 3000);
    // Avto-reconnect: har 3 daqiqada ulanish holatini tekshiradi
    this.healthTimer = setInterval(() => void this.healthCheck().catch(() => undefined), 3 * 60 * 1000);
  }

  /** Ulanish uzilgan bo'lsa avtomatik qayta ulaydi. */
  private async healthCheck(): Promise<void> {
    if (this.starting || this.runners.length === 0) return;
    const dead = this.runners.some((r) => !r.client.connected);
    if (dead) {
      this.logger.warn('Telegram ulanish uzilgan — avtomatik qayta ulanmoqda...');
      await this.restart().catch(() => undefined);
    }
  }

  async restart(): Promise<{
    started: boolean;
    reason?: string;
    runners: { purpose: string; groups: number }[];
  }> {
    if (this.starting) {
      return { started: false, reason: 'Allaqachon ishga tushmoqda', runners: [] };
    }
    this.starting = true;
    try {
      await this.stopAll();

      if (!(await this.flags.isEnabled(FEATURE_FLAGS.SCRAPER))) {
        return { started: false, reason: 'Scraper kill-switch OFF', runners: [] };
      }

      // Bitta sessiya bir necha purpose'da bo'lishi mumkin — uni faqat bir marta ulaymiz
      const usedSessionIds = new Set<string>();
      const results: { purpose: string; groups: number }[] = [];
      for (const purpose of [ScrapeSourcePurpose.TAXI, ScrapeSourcePurpose.CAR_SALE]) {
        const runner = await this.startPurpose(purpose, usedSessionIds);
        if (runner) results.push({ purpose, groups: runner.chatTitles.size });
      }

      if (results.length === 0) {
        return { started: false, reason: 'Aktiv sessiya yo‘q (Sozlamalar → Telegram sessiyalar)', runners: [] };
      }
      return { started: true, runners: results };
    } finally {
      this.starting = false;
    }
  }

  private async startPurpose(
    purpose: ScrapeSourcePurpose,
    usedSessionIds: Set<string>,
  ): Promise<PurposeRunner | null> {
    const creds = await this.sessions.getActiveSessionString(SESSION_PURPOSE[purpose]);
    if (!creds) {
      this.logger.warn(`${purpose}: aktiv sessiya yo‘q — o‘tkazib yuborildi`);
      return null;
    }
    if (usedSessionIds.has(creds.id)) {
      this.logger.warn(`${purpose}: sessiya allaqachon boshqa maqsadda ishlatilmoqda — o‘tkazildi`);
      return null;
    }
    usedSessionIds.add(creds.id);

    const proxy = await this.sessions.getProxyOptions();
    const client = new TelegramClient(new StringSession(creds.session), creds.apiId, creds.apiHash, {
      connectionRetries: 10,
      retryDelay: 2000,
      timeout: 60, // uzoq server (latency) uchun so'rov timeout 60s
      requestRetries: 8,
      floodSleepThreshold: 120,
      useWSS: false,
      ...(proxy ? { proxy: proxy as never } : {}),
    });
    await client.connect();

    // AVTO-DISCOVERY: sessiyaga ulangan barcha guruh/kanal
    const chatTitles = new Map<string, string>();
    try {
      const dialogs = await client.getDialogs({ limit: 300 });
      for (const d of dialogs) {
        if (!d.isGroup && !d.isChannel) continue;
        const entity = d.entity as unknown as {
          id?: { toString(): string };
          username?: string;
          broadcast?: boolean;
        };
        const chatId = entity?.id?.toString();
        if (!chatId) continue;
        const title = d.title ?? entity?.username ?? chatId;
        chatTitles.set(chatId, title);
        // Manba ro'yxatini ko'rinish uchun avtomatik to'ldiramiz
        await this.upsertSource(purpose, entity, title);
      }
    } catch (err) {
      this.logger.warn(`${purpose} dialoglarni olishda xato: ${this.msg(err)}`);
    }

    if (chatTitles.size === 0) {
      await client.disconnect().catch(() => undefined);
      this.logger.warn(`${purpose}: guruh/kanal topilmadi`);
      return null;
    }

    const handler = async (event: NewMessageEvent): Promise<void> => {
      await this.onNewMessage(purpose, event, chatTitles, client);
    };
    client.addEventHandler(handler, new NewMessage({}));

    const runner: PurposeRunner = { purpose, client, handler, chatTitles };
    this.runners.push(runner);
    this.logger.log(`Real-time ${purpose} ULANDI: ${creds.label} — ${chatTitles.size} guruh/kanal (avto)`);

    // Ikkala maqsad uchun ham oxirgi 2 kunlik backfill (darhol ko'p e'lon) + real-time
    void this.backfill(runner);
    return runner;
  }

  /** Har guruhning oxirgi 2 kunlik e'lonlarini o'qib ingest qiladi (TAXI + CAR_SALE). */
  private async backfill(runner: PurposeRunner): Promise<void> {
    const { purpose, client, chatTitles } = runner;
    const cutoffSec = (Date.now() - TWO_DAYS_MS) / 1000;
    let processed = 0;
    for (const [chatId, title] of chatTitles) {
      if (!this.runners.includes(runner)) break;
      try {
        // Guruhdan oxirgi 60 xabar (server latency — ko'p so'rov TIMEOUT beradi)
        const messages = await client.getMessages(chatId, { limit: 60 });
        for (const msg of messages) {
          if (msg.date && msg.date < cutoffSec) break; // 2 kundan eski — to'xta
          const text = msg.message;
          if (!text || text.length < 15) continue;
          if (purpose === ScrapeSourcePurpose.TAXI) {
            const res = await this.rides.ingest({ text, sourceRef: title, postedAt: msg.date ? new Date(msg.date * 1000) : undefined });
            if (res.created) processed += 1;
          } else {
            const created = await this.ingestCarListing(text, false);
            if (created) processed += 1;
          }
        }
      } catch (err) {
        this.logger.warn(`Backfill xato (${title}): ${this.msg(err)}`);
      }
      await new Promise((r) => setTimeout(r, 300)); // FloodWait hurmat
    }
    this.logger.log(`Backfill ${purpose} (2 kun) tugadi: ${processed} yangi e‘lon`);
  }

  private async onNewMessage(
    purpose: ScrapeSourcePurpose,
    event: NewMessageEvent,
    chatTitles: Map<string, string>,
    client: TelegramClient,
  ): Promise<void> {
    try {
      const text = event.message?.message;
      if (!text || text.length < 15) return;
      // Shaxsiy chatni o'tkazib yuboramiz — sessiya alohida akkaunt, faqat guruh/kanal tegishli
      if (event.isPrivate) return;

      // FAQAT TELEFON RAQAMI BOR e'lonlar — aks holda e'tiborsiz
      if (!parsePhone(text)) return;

      const postedAt = event.message.date ? new Date(event.message.date * 1000) : undefined;
      // chatId formatlarini moslab title topamiz (-100 prefiks farqi uchun)
      const rawId = event.chatId?.toString() ?? '';
      const normId = rawId.replace(/^-100/, '').replace(/^-/, '');
      const sourceRef = chatTitles.get(rawId) ?? chatTitles.get(normId);

      if (purpose === ScrapeSourcePurpose.TAXI) {
        const res = await this.rides.ingest({ text, sourceRef, postedAt });
        if (res.created) {
          this.logger.log(`🚕 TAXI e‘lon (real-time)${res.adSent ? ' + reklama' : ''}`);
          const p = parseRide(text);
          const phone = parsePhone(text)!;
          this.events.emit(EVENTS.RIDE_FOUND, {
            fromCity: p.fromCity ?? null,
            toCity: p.toCity ?? null,
            carModel: p.carModel ?? null,
            seats: p.seats ?? null,
            direction: p.direction ?? null,
            phoneRef: `#${this.crypto.hash(phone).slice(-6)}`,
            adSent: res.adSent,
            at: new Date().toISOString(),
          } satisfies RideFoundEvent);
          if (res.adSent) {
            this.events.emit(EVENTS.AD_SENT, {
              phoneRef: `#${this.crypto.hash(phone).slice(-6)}`,
              at: new Date().toISOString(),
            });
          }
        }
      } else {
        await this.ingestCarListing(text, true, client, event.message as never);
      }
    } catch (err) {
      this.logger.warn(`Xabar ishlovi xato (${purpose}): ${this.msg(err)}`);
    }
  }

  /** CAR_SALE: faqat telefon raqamli avto-sotuv e'loni → DRAFT (+ rasm). */
  private async ingestCarListing(
    text: string,
    emitWs = true,
    client?: TelegramClient,
    message?: { photo?: unknown; media?: unknown } & Record<string, unknown>,
  ): Promise<boolean> {
    const parsed = parseCar(text);
    if (!parsed.phone) return false; // faqat raqamli e'lonlar
    const hash = carDedupeHash(text, parsed.phone);
    const existing = await this.prisma.listing.findUnique({ where: { dedupeHash: hash } });
    if (existing) return false;

    const listing = await this.prisma.listing.create({
      data: {
        source: ListingSource.SCRAPER,
        status: ListingStatus.DRAFT,
        make: parsed.make,
        model: parsed.model,
        year: parsed.year,
        price: parsed.price !== undefined ? new Prisma.Decimal(parsed.price) : undefined,
        currency: parsed.currency ?? 'USD',
        region: parsed.region,
        mileage: parsed.mileage,
        color: parsed.color,
        fuelType: parsed.fuelType,
        transmission: parsed.transmission,
        position: parsed.position,
        condition: parsed.condition,
        isSold: parsed.isSold,
        contactPhone: this.crypto.maskPhone(parsed.phone),
        rawText: text.slice(0, 2000),
        dedupeHash: hash,
      },
    });

    // Rasm yuklash (mavjud bo'lsa)
    let photoUrl: string | null = null;
    if (client && message) {
      photoUrl = await this.media.downloadAndAttach(
        client,
        message as never,
        listing.id,
        0,
      );
    }

    if (emitWs) {
      this.logger.log(`🚗 CAR_SALE e‘lon (real-time)${photoUrl ? ' + rasm' : ''}`);
      this.events.emit(EVENTS.CAR_LISTING_FOUND, {
        make: parsed.make ?? null,
        year: parsed.year ?? null,
        price: parsed.price !== undefined ? String(parsed.price) : null,
        region: parsed.region ?? null,
        at: new Date().toISOString(),
      } satisfies CarListingFoundEvent);
    }
    return true;
  }

  /** Topilgan guruhni ScrapeSource ga avtomatik yozadi (ko'rsatish uchun). */
  private async upsertSource(
    purpose: ScrapeSourcePurpose,
    entity: { id?: { toString(): string }; username?: string; broadcast?: boolean },
    title: string,
  ): Promise<void> {
    const idStr = entity.id?.toString();
    const ref = entity.username ? `@${entity.username}` : idStr ? `-100${idStr}` : null;
    if (!ref) return;
    const type = entity.broadcast ? ScrapeSourceType.CHANNEL : ScrapeSourceType.GROUP;
    await this.prisma.scrapeSource
      .upsert({
        where: { type_ref: { type, ref } },
        update: { title, purpose },
        create: { type, ref, title, purpose, active: true },
      })
      .catch(() => undefined);
  }

  status(): { running: boolean; runners: { purpose: string; groups: number }[] } {
    return {
      running: this.runners.length > 0,
      runners: this.runners.map((r) => ({ purpose: r.purpose, groups: r.chatTitles.size })),
    };
  }

  private async stopAll(): Promise<void> {
    for (const r of this.runners) {
      try {
        r.client.removeEventHandler(r.handler, new NewMessage({}));
        await r.client.disconnect().catch(() => undefined);
      } catch {
        // ignore
      }
    }
    this.runners = [];
  }

  private msg(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.healthTimer) clearInterval(this.healthTimer);
    await this.stopAll();
  }
}
