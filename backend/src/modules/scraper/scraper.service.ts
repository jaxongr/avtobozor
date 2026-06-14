import { Injectable, Logger } from '@nestjs/common';
import {
  ListingSource,
  ListingStatus,
  Prisma,
  ScrapeSource,
  ScrapeSourcePurpose,
  TelegramSessionPurpose,
} from '@prisma/client';
import { TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';
import { TelegramSessionService } from '../settings/telegram-session.service';
import { FeatureFlagsService } from '../settings/feature-flags.service';
import { FEATURE_FLAGS } from '../settings/settings.constants';
import { RidesService } from '../monitoring/rides.service';
import { CreateSourceDto, UpdateSourceDto } from './dto/scraper.dto';
import { dedupeHash, parseListing } from './listing-parser';

const SESSION_PURPOSE: Record<ScrapeSourcePurpose, TelegramSessionPurpose> = {
  CAR_SALE: TelegramSessionPurpose.CAR_SALE,
  TAXI: TelegramSessionPurpose.TAXI,
};

export interface ScrapeRunResult {
  source: string;
  fetched: number;
  created: number;
  duplicates: number;
  lowConfidence: number;
}

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: TelegramSessionService,
    private readonly flags: FeatureFlagsService,
    private readonly crypto: CryptoService,
    private readonly rides: RidesService,
  ) {}

  // ── Sources CRUD ──
  listSources(): Promise<ScrapeSource[]> {
    return this.prisma.scrapeSource.findMany({ orderBy: { createdAt: 'desc' } });
  }

  createSource(dto: CreateSourceDto): Promise<ScrapeSource> {
    return this.prisma.scrapeSource.create({ data: dto });
  }

  async updateSource(id: string, dto: UpdateSourceDto): Promise<ScrapeSource> {
    await this.getSource(id);
    return this.prisma.scrapeSource.update({ where: { id }, data: dto });
  }

  async deleteSource(id: string): Promise<void> {
    await this.getSource(id);
    await this.prisma.scrapeSource.delete({ where: { id } });
  }

  /** Review queue: scraperdan kelgan, tekshirilmagan e'lonlar. */
  reviewQueue() {
    return this.prisma.listing.findMany({
      where: { source: ListingSource.SCRAPER, status: ListingStatus.DRAFT, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true, make: true, model: true, year: true, price: true, currency: true,
        region: true, rawText: true, createdAt: true,
      },
    });
  }

  // ── Scrape ishi ──
  async runAll(): Promise<ScrapeRunResult[]> {
    if (!(await this.flags.isEnabled(FEATURE_FLAGS.SCRAPER))) {
      throw new BusinessException('E2003', 'Scraper kill-switch OFF');
    }
    const sources = await this.prisma.scrapeSource.findMany({ where: { active: true } });
    if (sources.length === 0) return [];

    // Maqsad bo'yicha guruhlash — har biri o'z (alohida) sessiyasi bilan
    const byPurpose = new Map<ScrapeSourcePurpose, ScrapeSource[]>();
    for (const s of sources) {
      const list = byPurpose.get(s.purpose) ?? [];
      list.push(s);
      byPurpose.set(s.purpose, list);
    }

    const results: ScrapeRunResult[] = [];
    for (const [purpose, group] of byPurpose) {
      const creds = await this.sessions.getActiveSessionString(SESSION_PURPOSE[purpose]);
      if (!creds) {
        this.logger.warn(`${purpose} uchun aktiv sessiya yo‘q — o‘tkazib yuborildi`);
        continue;
      }
      const client = new TelegramClient(
        new StringSession(creds.session),
        creds.apiId,
        creds.apiHash,
        { connectionRetries: 3, floodSleepThreshold: 120 },
      );
      await client.connect();
      this.logger.log(`Monitoring (${purpose}) sessiya: ${creds.label} — ${group.length} manba`);
      try {
        for (const source of group) {
          results.push(await this.scrapeSource(client, source));
        }
      } finally {
        await client.disconnect().catch(() => undefined);
      }
    }
    return results;
  }

  private async scrapeSource(client: TelegramClient, source: ScrapeSource): Promise<ScrapeRunResult> {
    const result: ScrapeRunResult = {
      source: source.ref,
      fetched: 0,
      created: 0,
      duplicates: 0,
      lowConfidence: 0,
    };
    let maxId = source.lastSeenMsgId;

    try {
      const messages = await client.getMessages(source.ref, {
        limit: 50,
        minId: source.lastSeenMsgId,
      });
      for (const msg of messages) {
        const text = msg.message;
        if (!text || text.length < 20) continue;
        result.fetched += 1;
        if (msg.id > maxId) maxId = msg.id;
        const postedAt = msg.date ? new Date(msg.date * 1000) : undefined;

        if (source.purpose === ScrapeSourcePurpose.TAXI) {
          // Taksi monitoring → RidePost + Lead + real-vaqt reklama SMS
          const res = await this.rides.ingest({
            text,
            sourceId: source.id,
            sourceRef: source.ref,
            postedAt,
          });
          if (res.duplicate) result.duplicates += 1;
          if (res.created) result.created += 1;
          continue;
        }

        // CAR_SALE → avto-sotuv e'loni
        const parsed = parseListing(text);
        const phone = parsed.phone ? this.crypto.maskPhone(parsed.phone) : undefined;
        const hash = dedupeHash(text, parsed.phone);

        const existing = await this.prisma.listing.findUnique({ where: { dedupeHash: hash } });
        if (existing) {
          result.duplicates += 1;
          continue;
        }
        if (parsed.confidence < 0.5) result.lowConfidence += 1;

        await this.prisma.listing.create({
          data: {
            source: ListingSource.SCRAPER,
            status: ListingStatus.DRAFT,
            make: parsed.make,
            year: parsed.year,
            price: parsed.price !== undefined ? new Prisma.Decimal(parsed.price) : undefined,
            currency: parsed.currency ?? 'USD',
            region: parsed.region,
            mileage: parsed.mileage,
            contactPhone: phone,
            rawText: text.slice(0, 2000),
            dedupeHash: hash,
          },
        });
        result.created += 1;
      }

      if (maxId > source.lastSeenMsgId) {
        await this.prisma.scrapeSource.update({
          where: { id: source.id },
          data: { lastSeenMsgId: maxId },
        });
      }
    } catch (err) {
      this.logger.error(`Scrape xato (${source.ref}): ${err instanceof Error ? err.message : err}`);
    }

    this.logger.log(
      `Scrape ${source.ref}: fetched=${result.fetched} created=${result.created} dup=${result.duplicates}`,
    );
    return result;
  }

  private async getSource(id: string): Promise<ScrapeSource> {
    const s = await this.prisma.scrapeSource.findUnique({ where: { id } });
    if (!s) throw new BusinessException('E2001', 'Manba topilmadi');
    return s;
  }
}
