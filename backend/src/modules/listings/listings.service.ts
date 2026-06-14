import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Listing, ListingSource, ListingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { RedisService } from '@common/redis/redis.service';
import { BusinessException } from '@common/errors/business-exception';
import { EVENTS, ListingApprovedEvent } from '@common/events/events';
import { ListingsRepository } from './listings.repository';
import { CreateListingDto, QueryListingsDto, UpdateListingDto } from './dto/listing.dto';
import { assertTransition } from './listing-status';

const DETAIL_TTL = 600;

@Injectable()
export class ListingsService {
  private readonly logger = new Logger(ListingsService.name);

  constructor(
    private readonly repo: ListingsRepository,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
  ) {}

  findAll(query: QueryListingsDto) {
    return this.repo.findMany(query);
  }

  async findOne(id: string): Promise<Listing> {
    const cacheKey = `listing:detail:${id}`;
    const cached = await this.redis.get<Listing>(cacheKey);
    if (cached) return cached;
    const listing = await this.repo.findById(id);
    if (!listing) {
      throw new BusinessException('E2001', 'E‘lon topilmadi');
    }
    await this.redis.set(cacheKey, listing, DETAIL_TTL);
    return listing;
  }

  create(
    dto: CreateListingDto,
    userId?: string,
    source: ListingSource = ListingSource.ADMIN,
  ): Promise<Listing> {
    const data: Prisma.ListingCreateInput = {
      ...dto,
      price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
      source,
      status: ListingStatus.DRAFT,
      user: userId ? { connect: { id: userId } } : undefined,
    };
    return this.repo.create(data);
  }

  findByUser(userId: string) {
    return this.prisma.listing.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, make: true, model: true, year: true, price: true, currency: true, status: true },
    });
  }

  async update(id: string, dto: UpdateListingDto): Promise<Listing> {
    await this.findOne(id);
    const updated = await this.repo.update(id, {
      ...dto,
      price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
    });
    await this.invalidate(id);
    return updated;
  }

  /** Status o'tishi — machine bilan tekshiriladi + audit log. */
  async transition(
    id: string,
    to: ListingStatus,
    actorId?: string,
    meta?: Record<string, unknown>,
  ): Promise<Listing> {
    const listing = await this.findOne(id);
    assertTransition(listing.status, to);

    const data: Prisma.ListingUpdateInput = { status: to };
    if (to === ListingStatus.PAID) data.paidAt = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.listing.update({ where: { id }, data });
      await tx.auditLog.create({
        data: {
          actorId,
          action: `listing.${to.toLowerCase()}`,
          entity: 'listing',
          entityId: id,
          meta: { from: listing.status, to, ...meta } as Prisma.InputJsonValue,
        },
      });
      return res;
    });
    await this.invalidate(id);
    this.logger.log(`Listing ${id}: ${listing.status} → ${to}`);
    return updated;
  }

  async approve(id: string, actorId: string): Promise<Listing> {
    const updated = await this.transition(id, ListingStatus.APPROVED, actorId);
    this.events.emit(EVENTS.LISTING_APPROVED, { listingId: id } satisfies ListingApprovedEvent);
    return updated;
  }

  async reject(id: string, reason: string, actorId: string): Promise<Listing> {
    return this.transition(id, ListingStatus.REJECTED, actorId, { reason });
  }

  async stats(): Promise<{
    total: number;
    today: number;
    withPhone: number;
    published: number;
    byStatus: Record<string, number>;
  }> {
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);

    const [grouped, total, today, withPhone, published] = await Promise.all([
      this.prisma.listing.groupBy({
        by: ['status'],
        _count: { _all: true },
        where: { deletedAt: null },
      }),
      this.prisma.listing.count({ where: { deletedAt: null } }),
      this.prisma.listing.count({ where: { deletedAt: null, createdAt: { gte: startToday } } }),
      this.prisma.listing.count({ where: { deletedAt: null, contactPhone: { not: null } } }),
      this.prisma.listing.count({ where: { deletedAt: null, status: ListingStatus.PUBLISHED } }),
    ]);
    const byStatus = grouped.reduce<Record<string, number>>((acc, g) => {
      acc[g.status] = g._count._all;
      return acc;
    }, {});
    return { total, today, withPhone, published, byStatus };
  }

  /** Avto-narx analitikasi — model bo'yicha o'rtacha/min/max bozor narxi (USD). */
  async priceAnalytics(): Promise<
    { make: string; model: string | null; count: number; avg: number; min: number; max: number }[]
  > {
    // Faqat narxli, USD, make bor e'lonlar — MARKA bo'yicha guruhlash (toza)
    const rows = await this.prisma.listing.groupBy({
      by: ['make'],
      where: { deletedAt: null, make: { not: null }, price: { not: null }, currency: 'USD' },
      _count: { _all: true },
      _avg: { price: true },
      _min: { price: true },
      _max: { price: true },
    });
    return rows
      .filter((r) => r._count._all >= 2) // kamida 2 e'lon (ishonchli o'rtacha)
      .map((r) => ({
        make: r.make as string,
        model: null,
        count: r._count._all,
        avg: Math.round(Number(r._avg.price ?? 0)),
        min: Math.round(Number(r._min.price ?? 0)),
        max: Math.round(Number(r._max.price ?? 0)),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 50);
  }

  private async invalidate(id: string): Promise<void> {
    await this.redis.del(`listing:detail:${id}`);
  }
}
