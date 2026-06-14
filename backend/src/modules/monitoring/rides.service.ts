import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { LeadsService } from './leads.service';
import { parseRide, rideDedupeHash } from './ride-parser';

export interface IngestResult {
  created: boolean;
  duplicate: boolean;
  leadCreated: boolean;
  adSent: boolean;
}

@Injectable()
export class RidesService {
  private readonly logger = new Logger(RidesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly leads: LeadsService,
  ) {}

  /**
   * Taksi e'lonni qabul qilish: parse → RidePost saqlash → lead yig'ish →
   * loyiq bo'lsa real vaqtda reklama SMS.
   */
  async ingest(params: {
    text: string;
    sourceId?: string;
    sourceRef?: string;
    postedAt?: Date;
  }): Promise<IngestResult> {
    const { text, sourceId, sourceRef, postedAt } = params;
    const parsed = parseRide(text);

    // FAQAT TELEFON RAQAMI BOR e'lonlar qayta ishlanadi
    if (!parsed.phone) {
      return { created: false, duplicate: false, leadCreated: false, adSent: false };
    }

    const hash = rideDedupeHash(text, parsed.fromCity, parsed.toCity, parsed.phone);
    const existing = await this.prisma.ridePost.findUnique({ where: { dedupeHash: hash } });
    if (existing) {
      return { created: false, duplicate: true, leadCreated: false, adSent: false };
    }

    const { lead, isNew } = await this.leads.upsertFromRide(parsed.phone, parsed, sourceRef);
    const leadId = lead.id;
    const leadCreated = isNew;
    const ad = await this.leads.maybeSendAd(lead);
    const adSent = ad.sent;

    await this.prisma.ridePost.create({
      data: {
        sourceId,
        fromCity: parsed.fromCity,
        toCity: parsed.toCity,
        departText: parsed.departText,
        carModel: parsed.carModel,
        seats: parsed.seats,
        price: parsed.price !== undefined ? new Prisma.Decimal(parsed.price) : undefined,
        currency: parsed.currency ?? 'UZS',
        direction: parsed.direction,
        phoneEnc: parsed.phone ? this.crypto.encrypt(parsed.phone) : undefined,
        phoneHash: parsed.phone ? this.crypto.hash(parsed.phone) : undefined,
        rawText: text.slice(0, 2000),
        dedupeHash: hash,
        postedAt,
        confidence: parsed.confidence,
        leadId,
      },
    });

    return { created: true, duplicate: false, leadCreated, adSent };
  }

  async list(query: { from?: string; to?: string; limit?: number; cursor?: string }) {
    const limit = Math.min(query.limit ?? 30, 100);
    const where: Prisma.RidePostWhereInput = {};
    if (query.from) where.fromCity = query.from;
    if (query.to) where.toCity = query.to;

    const items = await this.prisma.ridePost.findMany({
      where,
      take: limit + 1,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      skip: query.cursor ? 1 : 0,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, fromCity: true, toCity: true, departText: true, carModel: true,
        seats: true, price: true, currency: true, direction: true, confidence: true,
        phoneEnc: true, createdAt: true,
      },
    });
    const hasNext = items.length > limit;
    const trimmed = hasNext ? items.slice(0, limit) : items;
    const mapped = trimmed.map((r) => {
      const { phoneEnc, ...rest } = r;
      let phone: string | null = null;
      if (phoneEnc) {
        try {
          phone = this.crypto.maskPhone(this.crypto.decrypt(phoneEnc));
        } catch {
          phone = null;
        }
      }
      return { ...rest, phone };
    });
    return { items: mapped, meta: { hasNext, cursor: mapped.at(-1)?.id } };
  }

  /** Bitta taksi e'loni — to'liq (rawText, telefon maskirovka). */
  async getOne(id: string) {
    const r = await this.prisma.ridePost.findUnique({ where: { id } });
    if (!r) return null;
    let phone: string | null = null;
    if (r.phoneEnc) {
      try {
        phone = this.crypto.maskPhone(this.crypto.decrypt(r.phoneEnc));
      } catch {
        phone = null;
      }
    }
    return {
      id: r.id,
      fromCity: r.fromCity,
      toCity: r.toCity,
      departText: r.departText,
      carModel: r.carModel,
      seats: r.seats,
      price: r.price ? r.price.toString() : null,
      currency: r.currency,
      direction: r.direction,
      phone,
      rawText: r.rawText,
      createdAt: r.createdAt,
    };
  }

  async stats() {
    const [total, withPhone, today] = await Promise.all([
      this.prisma.ridePost.count(),
      this.prisma.ridePost.count({ where: { phoneHash: { not: null } } }),
      this.prisma.ridePost.count({ where: { createdAt: { gte: this.startOfToday() } } }),
    ]);
    const topRoutes = await this.prisma.ridePost.groupBy({
      by: ['fromCity', 'toCity'],
      _count: { _all: true },
      where: { fromCity: { not: null }, toCity: { not: null } },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    });
    return {
      total,
      withPhone,
      today,
      topRoutes: topRoutes.map((r) => ({
        route: `${r.fromCity} → ${r.toCity}`,
        count: r._count._all,
      })),
    };
  }

  private startOfToday(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
}
