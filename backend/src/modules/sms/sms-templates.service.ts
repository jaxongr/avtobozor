import { Injectable } from '@nestjs/common';
import { Prisma, SmsSequence, SmsTemplate } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { BusinessException } from '@common/errors/business-exception';
import {
  CreateSequenceDto,
  CreateTemplateDto,
  UpdateSequenceDto,
  UpdateTemplateDto,
} from './dto/sms.dto';

@Injectable()
export class SmsTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  listTemplates(): Promise<SmsTemplate[]> {
    return this.prisma.smsTemplate.findMany({ orderBy: { order: 'asc' } });
  }

  createTemplate(dto: CreateTemplateDto): Promise<SmsTemplate> {
    return this.prisma.smsTemplate.create({ data: dto });
  }

  async updateTemplate(id: string, dto: UpdateTemplateDto): Promise<SmsTemplate> {
    await this.getTemplate(id);
    return this.prisma.smsTemplate.update({ where: { id }, data: dto });
  }

  async deleteTemplate(id: string): Promise<void> {
    await this.getTemplate(id);
    await this.prisma.smsTemplate.delete({ where: { id } });
  }

  listSequences(): Promise<SmsSequence[]> {
    return this.prisma.smsSequence.findMany({ orderBy: { createdAt: 'desc' } });
  }

  createSequence(dto: CreateSequenceDto): Promise<SmsSequence> {
    return this.prisma.smsSequence.create({
      data: {
        name: dto.name,
        steps: dto.steps as unknown as Prisma.InputJsonValue,
        stopOn: (dto.stopOn ?? []) as Prisma.InputJsonValue,
      },
    });
  }

  async updateSequence(id: string, dto: UpdateSequenceDto): Promise<SmsSequence> {
    const existing = await this.prisma.smsSequence.findUnique({ where: { id } });
    if (!existing) throw new BusinessException('E2001', 'Sequence topilmadi');
    return this.prisma.smsSequence.update({
      where: { id },
      data: {
        name: dto.name,
        steps: dto.steps ? (dto.steps as unknown as Prisma.InputJsonValue) : undefined,
        stopOn: dto.stopOn ? (dto.stopOn as Prisma.InputJsonValue) : undefined,
        active: dto.active,
      },
    });
  }

  private async getTemplate(id: string): Promise<SmsTemplate> {
    const t = await this.prisma.smsTemplate.findUnique({ where: { id } });
    if (!t) throw new BusinessException('E2001', 'Shablon topilmadi');
    return t;
  }
}
