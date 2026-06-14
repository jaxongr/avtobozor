import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Prisma, SmsStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';
import { BULL_CONNECTION, DEFAULT_JOB_OPTS, QUEUES } from '@common/queue/queue.constants';
import type { BullConnection } from '@common/queue/queue.module';

const STOP_FOOTER = '\n\nTo‘xtatish: STOP';

export interface SmsJobData {
  phone: string;
  text: string;
  templateId?: string;
  campaignId?: string;
  smsLogId: string;
}

export interface SequenceStep {
  order: number;
  templateId: string;
  delayHours: number;
  condition?: string;
}

@Injectable()
export class SmsService implements OnModuleDestroy {
  private readonly logger = new Logger(SmsService.name);
  private readonly queue: Queue;
  private readonly maxPerDay: number;

  constructor(
    @Inject(BULL_CONNECTION) connection: BullConnection,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {
    this.queue = new Queue(QUEUES.SMS, { connection });
    this.maxPerDay = parseInt(process.env.SMS_MAX_PER_NUMBER_DAY ?? '1', 10);
  }

  /** Bitta SMS navbatga — opt-out + kunlik limit + idempotency tekshiriladi. */
  async enqueue(params: {
    phone: string;
    text: string;
    templateId?: string;
    campaignId?: string;
    delayMs?: number;
  }): Promise<{ queued: boolean; reason?: string }> {
    const { phone, text, templateId, campaignId, delayMs } = params;
    const phoneHash = this.crypto.hash(phone);

    if (await this.isOptedOut(phoneHash)) {
      throw new BusinessException('E4102', 'Qabul qiluvchi STOP yuborgan');
    }
    if (!(await this.withinDailyLimit(phoneHash))) {
      return { queued: false, reason: 'Kunlik SMS limiti' };
    }

    // Idempotency: (phoneHash, templateId, campaignId) noyob
    try {
      const log = await this.prisma.smsLog.create({
        data: {
          phoneHash,
          templateId: templateId ?? null,
          campaignId: campaignId ?? null,
          status: SmsStatus.QUEUED,
        },
      });
      await this.queue.add(
        'send',
        { phone, text: text + STOP_FOOTER, templateId, campaignId, smsLogId: log.id } satisfies SmsJobData,
        { ...DEFAULT_JOB_OPTS, delay: delayMs },
      );
      return { queued: true };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { queued: false, reason: 'Allaqachon yuborilgan (idempotent)' };
      }
      throw err;
    }
  }

  /** Drip sequence — har qadam shartli + kechikishli job. */
  async startSequence(phone: string, sequenceId: string, campaignId: string): Promise<number> {
    const sequence = await this.prisma.smsSequence.findUnique({ where: { id: sequenceId } });
    if (!sequence || !sequence.active) {
      throw new BusinessException('E2001', 'Sequence topilmadi yoki nofaol');
    }
    const steps = (sequence.steps as unknown as SequenceStep[]).sort((a, b) => a.order - b.order);
    let scheduled = 0;
    for (const step of steps) {
      const template = await this.prisma.smsTemplate.findUnique({ where: { id: step.templateId } });
      if (!template) continue;
      const res = await this.enqueue({
        phone,
        text: template.text,
        templateId: step.templateId,
        campaignId,
        delayMs: step.delayHours * 3600_000,
      }).catch(() => ({ queued: false }));
      if (res.queued) scheduled += 1;
    }
    this.logger.log(`Sequence ${sequence.name} → ${this.crypto.maskPhone(phone)}: ${scheduled} qadam`);
    return scheduled;
  }

  async optOut(phone: string, reason?: string): Promise<void> {
    const phoneHash = this.crypto.hash(phone);
    await this.prisma.optOut.upsert({
      where: { phoneHash },
      update: {},
      create: { phoneHash, reason },
    });
    await this.prisma.user.updateMany({ where: { phoneHash }, data: { optOutAt: new Date() } });
    this.logger.warn(`Opt-out: ${this.crypto.maskPhone(phone)}`);
  }

  isOptedOut(phoneHash: string): Promise<boolean> {
    return this.prisma.optOut.findUnique({ where: { phoneHash } }).then((r) => !!r);
  }

  async markStatus(smsLogId: string, status: SmsStatus, error?: string): Promise<void> {
    await this.prisma.smsLog.update({
      where: { id: smsLogId },
      data: { status, error, sentAt: status === SmsStatus.SENT ? new Date() : undefined },
    });
  }

  async optOutList(): Promise<{ count: number }> {
    const count = await this.prisma.optOut.count();
    return { count };
  }

  /** SMS statistikasi (jami / yuborildi / yetkazildi / xato / opt-out / bugun). */
  async logStats(): Promise<{
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    optedOut: number;
    today: number;
  }> {
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const [total, sent, delivered, failed, optedOut, today] = await Promise.all([
      this.prisma.smsLog.count(),
      this.prisma.smsLog.count({ where: { status: SmsStatus.SENT } }),
      this.prisma.smsLog.count({ where: { status: SmsStatus.DELIVERED } }),
      this.prisma.smsLog.count({ where: { status: SmsStatus.FAILED } }),
      this.prisma.smsLog.count({ where: { status: SmsStatus.OPTED_OUT } }),
      this.prisma.smsLog.count({ where: { createdAt: { gte: startToday } } }),
    ]);
    return { total, sent, delivered, failed, optedOut, today };
  }

  /** Tekis loglar — shablon nomi + telefon (Lead orqali maskirovka). */
  async listLogs(limit = 200): Promise<
    {
      id: string;
      phone: string;
      templateName: string | null;
      campaignId: string | null;
      status: SmsStatus;
      error: string | null;
      sentAt: Date | null;
      createdAt: Date;
    }[]
  > {
    const logs = await this.prisma.smsLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
    });
    const names = await this.templateNameMap(logs.map((l) => l.templateId));
    // phoneHash → Lead.phoneEnc lookup (telefon ko'rsatish uchun)
    const hashes = [...new Set(logs.map((l) => l.phoneHash))];
    const leads = await this.prisma.lead.findMany({
      where: { phoneHash: { in: hashes } },
      select: { phoneHash: true, phoneEnc: true },
    });
    const phoneByHash = new Map(
      leads.map((l) => {
        try {
          return [l.phoneHash, this.crypto.maskPhone(this.crypto.decrypt(l.phoneEnc))];
        } catch {
          return [l.phoneHash, `#${l.phoneHash.slice(-6)}`];
        }
      }),
    );
    return logs.map((l) => ({
      id: l.id,
      phone: phoneByHash.get(l.phoneHash) ?? `#${l.phoneHash.slice(-6)}`,
      templateName: l.templateId ? (names.get(l.templateId) ?? null) : null,
      campaignId: l.campaignId,
      status: l.status,
      error: l.error,
      sentAt: l.sentAt,
      createdAt: l.createdAt,
    }));
  }

  /**
   * "Xarita" — har bir raqamga (hash) qaysi shablonlar, qaysi tartibda, qaysi
   * holatda yuborilgani/rejalashtirilgani.
   */
  async numberMap(limit = 50): Promise<
    {
      phoneRef: string;
      total: number;
      steps: { templateName: string | null; status: SmsStatus; sentAt: Date | null; at: Date }[];
    }[]
  > {
    const logs = await this.prisma.smsLog.findMany({
      orderBy: { createdAt: 'asc' },
      take: 1000,
    });
    const names = await this.templateNameMap(logs.map((l) => l.templateId));

    const grouped = new Map<string, { phoneRef: string; steps: typeof emptySteps }>();
    const emptySteps: {
      templateName: string | null;
      status: SmsStatus;
      sentAt: Date | null;
      at: Date;
    }[] = [];

    for (const l of logs) {
      const key = l.phoneHash;
      if (!grouped.has(key)) {
        grouped.set(key, { phoneRef: `#${key.slice(-6)}`, steps: [] });
      }
      grouped.get(key)!.steps.push({
        templateName: l.templateId ? (names.get(l.templateId) ?? null) : null,
        status: l.status,
        sentAt: l.sentAt,
        at: l.createdAt,
      });
    }

    return Array.from(grouped.values())
      .map((g) => ({ phoneRef: g.phoneRef, total: g.steps.length, steps: g.steps }))
      .slice(0, limit);
  }

  private async templateNameMap(ids: (string | null)[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((x): x is string => !!x))];
    if (unique.length === 0) return new Map();
    const templates = await this.prisma.smsTemplate.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(templates.map((t) => [t.id, t.name]));
  }

  private async withinDailyLimit(phoneHash: string): Promise<boolean> {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const count = await this.prisma.smsLog.count({
      where: {
        phoneHash,
        createdAt: { gte: since },
        status: { in: [SmsStatus.QUEUED, SmsStatus.SENT, SmsStatus.DELIVERED] },
      },
    });
    return count < this.maxPerDay;
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}
