import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ReminderChannel, ServiceClientStatus } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { SmsService } from '../sms/sms.service';
import { NotifyService } from '../bot/notify.service';

const DAY_MS = 86_400_000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // har 6 soatda tekshirish

/**
 * Xizmat muddati eslatmasi — har kuni tekshiradi: tugashiga reminderDays
 * (masalan 7/3/1 kun) qolgan mijozlarga SMS + bot xabar. Takror yubormaydi.
 */
@Injectable()
export class ReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly sms: SmsService,
    private readonly notify: NotifyService,
  ) {}

  onModuleInit(): void {
    // Startup'da 1 daqiqadan keyin, keyin har 6 soatda
    setTimeout(() => void this.run().catch(() => undefined), 60_000);
    this.timer = setInterval(() => void this.run().catch(() => undefined), CHECK_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Asosiy tekshiruv — barcha aktiv mijozlar bo'yicha eslatma. */
  async run(): Promise<{ checked: number; sent: number }> {
    const now = new Date();
    const horizon = new Date(now.getTime() + 30 * DAY_MS);

    const clients = await this.prisma.serviceClient.findMany({
      where: {
        status: { in: [ServiceClientStatus.ACTIVE, ServiceClientStatus.EXPIRING, ServiceClientStatus.RENEWED] },
        endDate: { lte: horizon, gte: now },
      },
      include: { serviceType: true, reminders: true },
    });

    let sent = 0;
    for (const client of clients) {
      const daysLeft = Math.ceil((client.endDate.getTime() - now.getTime()) / DAY_MS);
      const reminderDays = (client.serviceType.reminderDays as number[]) ?? [7, 3, 1];

      // Bugungi daysLeft reminderDays ro'yxatida bormi?
      if (!reminderDays.includes(daysLeft)) continue;

      const phone = this.crypto.decrypt(client.phoneEnc);
      const text = this.buildText(client.serviceType.smsTemplate, {
        name: client.fullName,
        service: client.serviceType.name,
        days: daysLeft,
        date: client.endDate.toISOString().slice(0, 10),
      });

      // SMS (takror bo'lmasa)
      if (!client.reminders.some((r) => r.channel === ReminderChannel.SMS && r.daysBefore === daysLeft)) {
        const res = await this.sms
          .enqueue({ phone, text, campaignId: `reminder_${client.id}_${daysLeft}` })
          .catch(() => ({ queued: false }));
        await this.logReminder(client.id, ReminderChannel.SMS, daysLeft, res.queued);
        if (res.queued) sent += 1;
      }

      // Bot xabar (foydalanuvchi botda bo'lsa)
      if (!client.reminders.some((r) => r.channel === ReminderChannel.BOT && r.daysBefore === daysLeft)) {
        const ok = await this.notify
          .notifyByPhone(phone, this.buildBotText(client.fullName, client.serviceType.name, daysLeft, client.endDate))
          .catch(() => false);
        await this.logReminder(client.id, ReminderChannel.BOT, daysLeft, ok);
        if (ok) sent += 1;
      }

      // Holatni yangilaymiz
      if (daysLeft <= 7 && client.status === ServiceClientStatus.ACTIVE) {
        await this.prisma.serviceClient.update({
          where: { id: client.id },
          data: { status: ServiceClientStatus.EXPIRING },
        });
      }
    }

    // Muddati o'tganlarni EXPIRED qilamiz
    await this.prisma.serviceClient.updateMany({
      where: { endDate: { lt: now }, status: { in: [ServiceClientStatus.ACTIVE, ServiceClientStatus.EXPIRING, ServiceClientStatus.RENEWED] } },
      data: { status: ServiceClientStatus.EXPIRED },
    });

    if (sent > 0) {
      this.logger.log(`Eslatma: ${clients.length} mijoz tekshirildi, ${sent} xabar yuborildi`);
    }
    return { checked: clients.length, sent };
  }

  private async logReminder(
    clientId: string,
    channel: ReminderChannel,
    daysBefore: number,
    success: boolean,
  ): Promise<void> {
    await this.prisma.reminderLog
      .create({ data: { clientId, channel, daysBefore, success } })
      .catch(() => undefined); // unique — takror bo'lsa e'tiborsiz
  }

  private buildText(template: string | null, vars: { name: string; service: string; days: number; date: string }): string {
    const def = `Hurmatli ${vars.name}! "${vars.service}" xizmatingiz ${vars.days} kundan so'ng (${vars.date}) tugaydi. Yangilash uchun bog'laning.`;
    if (!template) return def;
    return template
      .replace(/\{name\}/g, vars.name)
      .replace(/\{service\}/g, vars.service)
      .replace(/\{days\}/g, String(vars.days))
      .replace(/\{date\}/g, vars.date);
  }

  private buildBotText(name: string, service: string, days: number, end: Date): string {
    return (
      `⏰ <b>Eslatma</b>\n\n` +
      `Hurmatli ${name}!\n` +
      `<b>${service}</b> xizmatingiz <b>${days} kundan</b> so'ng (${end.toISOString().slice(0, 10)}) tugaydi.\n\n` +
      `Yangilash uchun biz bilan bog'laning.`
    );
  }
}
