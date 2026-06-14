import { Injectable, Logger } from '@nestjs/common';
import { Prisma, ServiceClient, ServiceClientStatus } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';
import { CreateServiceClientDto, QueryClientsDto, UpdateServiceClientDto } from './dto/services.dto';

export interface ClientView {
  id: string;
  fullName: string;
  phone: string; // maskirovka
  serviceType: { id: string; name: string; slug: string };
  carInfo: string | null;
  plateNumber: string | null;
  amount: string | null;
  startDate: Date;
  endDate: Date;
  daysLeft: number;
  status: ServiceClientStatus;
  note: string | null;
  createdAt: Date;
}

const DAY_MS = 86_400_000;

@Injectable()
export class ServiceClientsService {
  private readonly logger = new Logger(ServiceClientsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async create(dto: CreateServiceClientDto, createdById?: string): Promise<ClientView> {
    const type = await this.prisma.serviceType.findUnique({ where: { id: dto.serviceTypeId } });
    if (!type) {
      throw new BusinessException('E2001', 'Xizmat turi topilmadi');
    }
    const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
    const endDate = dto.endDate
      ? new Date(dto.endDate)
      : new Date(startDate.getTime() + type.defaultDays * DAY_MS);

    const client = await this.prisma.serviceClient.create({
      data: {
        serviceTypeId: dto.serviceTypeId,
        fullName: dto.fullName,
        phoneEnc: this.crypto.encrypt(dto.phone),
        phoneHash: this.crypto.hash(dto.phone),
        carInfo: dto.carInfo,
        plateNumber: dto.plateNumber,
        amount: dto.amount !== undefined ? new Prisma.Decimal(dto.amount) : type.price,
        startDate,
        endDate,
        status: this.computeStatus(endDate),
        note: dto.note,
        createdById,
      },
      include: { serviceType: true },
    });
    this.logger.log(`Yangi mijoz: ${dto.fullName} — ${type.name} (${this.fmt(endDate)} gacha)`);
    return this.toView(client);
  }

  async update(id: string, dto: UpdateServiceClientDto): Promise<ClientView> {
    const existing = await this.getOrThrow(id);
    const endDate = dto.endDate ? new Date(dto.endDate) : existing.endDate;
    const client = await this.prisma.serviceClient.update({
      where: { id },
      data: {
        fullName: dto.fullName,
        endDate,
        status: this.computeStatus(endDate),
        note: dto.note,
      },
      include: { serviceType: true },
    });
    return this.toView(client);
  }

  /** Muddatni yangilash (uzaytirish) — RENEWED. */
  async renew(id: string, days?: number): Promise<ClientView> {
    const existing = await this.prisma.serviceClient.findUnique({
      where: { id },
      include: { serviceType: true },
    });
    if (!existing) throw new BusinessException('E2001', 'Mijoz topilmadi');
    const addDays = days ?? existing.serviceType.defaultDays;
    const base = existing.endDate > new Date() ? existing.endDate : new Date();
    const newEnd = new Date(base.getTime() + addDays * DAY_MS);
    const client = await this.prisma.serviceClient.update({
      where: { id },
      data: { endDate: newEnd, status: ServiceClientStatus.RENEWED },
      include: { serviceType: true },
    });
    // Eski eslatmalarni tozalaymiz (yangi muddat uchun qayta yuboriladi)
    await this.prisma.reminderLog.deleteMany({ where: { clientId: id } });
    return this.toView(client);
  }

  async remove(id: string): Promise<void> {
    await this.getOrThrow(id);
    await this.prisma.serviceClient.update({
      where: { id },
      data: { status: ServiceClientStatus.CANCELLED },
    });
  }

  async list(query: QueryClientsDto): Promise<{ items: ClientView[]; meta: { hasNext: boolean; cursor?: string } }> {
    const where: Prisma.ServiceClientWhereInput = {};
    if (query.status) where.status = query.status as ServiceClientStatus;
    if (query.serviceTypeId) where.serviceTypeId = query.serviceTypeId;
    if (query.expiringInDays !== undefined) {
      const limit = new Date(Date.now() + query.expiringInDays * DAY_MS);
      where.endDate = { lte: limit, gte: new Date() };
    }
    const limit = 30;
    const rows = await this.prisma.serviceClient.findMany({
      where,
      include: { serviceType: true },
      take: limit + 1,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      skip: query.cursor ? 1 : 0,
      orderBy: { endDate: 'asc' },
    });
    const hasNext = rows.length > limit;
    const trimmed = hasNext ? rows.slice(0, limit) : rows;
    return {
      items: trimmed.map((r) => this.toView(r)),
      meta: { hasNext, cursor: trimmed.at(-1)?.id },
    };
  }

  async stats(): Promise<{ total: number; active: number; expiring: number; expired: number }> {
    const soon = new Date(Date.now() + 7 * DAY_MS);
    const [total, active, expiring, expired] = await Promise.all([
      this.prisma.serviceClient.count({ where: { status: { not: ServiceClientStatus.CANCELLED } } }),
      this.prisma.serviceClient.count({ where: { endDate: { gt: soon } } }),
      this.prisma.serviceClient.count({
        where: { endDate: { lte: soon, gte: new Date() }, status: { not: ServiceClientStatus.CANCELLED } },
      }),
      this.prisma.serviceClient.count({ where: { endDate: { lt: new Date() } } }),
    ]);
    return { total, active, expiring, expired };
  }

  /** Telefon bo'yicha aktiv xizmatlar (bot uchun). */
  async findByPhone(phone: string): Promise<ClientView[]> {
    const phoneHash = this.crypto.hash(phone);
    const rows = await this.prisma.serviceClient.findMany({
      where: { phoneHash, status: { not: ServiceClientStatus.CANCELLED } },
      include: { serviceType: true },
      orderBy: { endDate: 'asc' },
    });
    return rows.map((r) => this.toView(r));
  }

  private computeStatus(endDate: Date): ServiceClientStatus {
    const daysLeft = Math.ceil((endDate.getTime() - Date.now()) / DAY_MS);
    if (daysLeft < 0) return ServiceClientStatus.EXPIRED;
    if (daysLeft <= 7) return ServiceClientStatus.EXPIRING;
    return ServiceClientStatus.ACTIVE;
  }

  private async getOrThrow(id: string): Promise<ServiceClient> {
    const c = await this.prisma.serviceClient.findUnique({ where: { id } });
    if (!c) throw new BusinessException('E2001', 'Mijoz topilmadi');
    return c;
  }

  private toView(row: ServiceClient & { serviceType: { id: string; name: string; slug: string } }): ClientView {
    const daysLeft = Math.ceil((row.endDate.getTime() - Date.now()) / DAY_MS);
    return {
      id: row.id,
      fullName: row.fullName,
      phone: this.crypto.maskPhone(this.crypto.decrypt(row.phoneEnc)),
      serviceType: { id: row.serviceType.id, name: row.serviceType.name, slug: row.serviceType.slug },
      carInfo: row.carInfo,
      plateNumber: row.plateNumber,
      amount: row.amount ? row.amount.toString() : null,
      startDate: row.startDate,
      endDate: row.endDate,
      daysLeft,
      status: row.status,
      note: row.note,
      createdAt: row.createdAt,
    };
  }

  private fmt(d: Date): string {
    return d.toISOString().slice(0, 10);
  }
}
