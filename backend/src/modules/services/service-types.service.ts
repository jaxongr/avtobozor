import { Injectable } from '@nestjs/common';
import { Prisma, ServiceType } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { BusinessException } from '@common/errors/business-exception';
import { CreateServiceTypeDto, UpdateServiceTypeDto } from './dto/services.dto';

@Injectable()
export class ServiceTypesService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<ServiceType[]> {
    return this.prisma.serviceType.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async create(dto: CreateServiceTypeDto): Promise<ServiceType> {
    const exists = await this.prisma.serviceType.findUnique({ where: { slug: dto.slug } });
    if (exists) {
      throw new BusinessException('E2002', 'Bu slug allaqachon mavjud');
    }
    return this.prisma.serviceType.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        defaultDays: dto.defaultDays ?? 365,
        price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
        reminderDays: (dto.reminderDays ?? [7, 3, 1]) as Prisma.InputJsonValue,
        smsTemplate: dto.smsTemplate,
      },
    });
  }

  async update(id: string, dto: UpdateServiceTypeDto): Promise<ServiceType> {
    await this.getOrThrow(id);
    return this.prisma.serviceType.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        defaultDays: dto.defaultDays,
        price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : undefined,
        reminderDays: dto.reminderDays
          ? (dto.reminderDays as Prisma.InputJsonValue)
          : undefined,
        smsTemplate: dto.smsTemplate,
        active: dto.active,
      },
    });
  }

  async remove(id: string): Promise<void> {
    await this.getOrThrow(id);
    const clientCount = await this.prisma.serviceClient.count({ where: { serviceTypeId: id } });
    if (clientCount > 0) {
      // Mijozi bor — o'chirmaymiz, nofaol qilamiz
      await this.prisma.serviceType.update({ where: { id }, data: { active: false } });
      return;
    }
    await this.prisma.serviceType.delete({ where: { id } });
  }

  private async getOrThrow(id: string): Promise<ServiceType> {
    const t = await this.prisma.serviceType.findUnique({ where: { id } });
    if (!t) throw new BusinessException('E2001', 'Xizmat turi topilmadi');
    return t;
  }
}
