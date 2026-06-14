import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { QueryListingsDto } from './dto/listing.dto';

const LIST_SELECT = {
  id: true,
  make: true,
  model: true,
  year: true,
  price: true,
  currency: true,
  region: true,
  mileage: true,
  color: true,
  fuelType: true,
  transmission: true,
  position: true,
  condition: true,
  isSold: true,
  contactPhone: true,
  status: true,
  source: true,
  channelMsgId: true,
  createdAt: true,
  photos: { select: { url: true }, take: 1, orderBy: { order: 'asc' as const } },
} satisfies Prisma.ListingSelect;

@Injectable()
export class ListingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhere(query: QueryListingsDto): Prisma.ListingWhereInput {
    const where: Prisma.ListingWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.region) where.region = query.region;
    if (query.make) where.make = { equals: query.make, mode: 'insensitive' };
    if (query.priceMin !== undefined || query.priceMax !== undefined) {
      where.price = {};
      if (query.priceMin !== undefined) where.price.gte = query.priceMin;
      if (query.priceMax !== undefined) where.price.lte = query.priceMax;
    }
    if (query.q) {
      where.OR = [
        { make: { contains: query.q, mode: 'insensitive' } },
        { model: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async findMany(query: QueryListingsDto) {
    const take = query.limit + 1;
    const items = await this.prisma.listing.findMany({
      where: this.buildWhere(query),
      select: LIST_SELECT,
      take,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      skip: query.cursor ? 1 : 0,
      orderBy: { createdAt: 'desc' },
    });
    const hasNext = items.length > query.limit;
    const trimmed = hasNext ? items.slice(0, query.limit) : items;
    return {
      items: trimmed,
      meta: {
        hasNext,
        cursor: trimmed.length ? trimmed[trimmed.length - 1].id : undefined,
      },
    };
  }

  findById(id: string) {
    return this.prisma.listing.findFirst({
      where: { id, deletedAt: null },
      include: { photos: { orderBy: { order: 'asc' } } },
    });
  }

  count(query: QueryListingsDto): Promise<number> {
    return this.prisma.listing.count({ where: this.buildWhere(query) });
  }

  create(data: Prisma.ListingCreateInput) {
    return this.prisma.listing.create({ data });
  }

  update(id: string, data: Prisma.ListingUpdateInput) {
    return this.prisma.listing.update({ where: { id }, data });
  }
}
