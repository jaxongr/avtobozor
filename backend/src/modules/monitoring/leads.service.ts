import { Injectable, Logger } from '@nestjs/common';
import { Lead, Prisma } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';
import { SettingsService } from '../settings/settings.service';
import { SETTING_KEYS } from '../settings/settings.constants';
import { SmsService } from '../sms/sms.service';
import { ParsedRide } from './ride-parser';

const DEFAULT_COOLDOWN_DAYS = 2;

export interface LeadUpsertResult {
  lead: Lead;
  isNew: boolean;
}

export interface LeadFilter {
  fromCity?: string;
  toCity?: string;
  carModel?: string;
  joined?: boolean;
  notContactedDays?: number;
}

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly settings: SettingsService,
    private readonly sms: SmsService,
  ) {}

  /** Taksi e'londan kontakt yig'ish — mukammal profil (marshrut + mashina). */
  async upsertFromRide(phone: string, parsed: ParsedRide, sourceRef?: string): Promise<LeadUpsertResult> {
    const phoneHash = this.crypto.hash(phone);
    const optedOut = await this.prisma.optOut.findUnique({ where: { phoneHash } });
    const existing = await this.prisma.lead.findUnique({ where: { phoneHash } });

    if (existing) {
      const lead = await this.prisma.lead.update({
        where: { phoneHash },
        data: {
          lastFromCity: parsed.fromCity ?? existing.lastFromCity,
          lastToCity: parsed.toCity ?? existing.lastToCity,
          carModel: parsed.carModel ?? existing.carModel,
          ridePostCount: { increment: 1 },
          lastSeenAt: new Date(),
          sourceRef: sourceRef ?? existing.sourceRef,
          optOut: !!optedOut,
        },
      });
      return { lead, isNew: false };
    }

    const lead = await this.prisma.lead.create({
      data: {
        phoneEnc: this.crypto.encrypt(phone),
        phoneHash,
        lastFromCity: parsed.fromCity,
        lastToCity: parsed.toCity,
        carModel: parsed.carModel,
        ridePostCount: 1,
        sourceRef,
        optOut: !!optedOut,
      },
    });
    this.logger.log(`Yangi lead: ${this.crypto.maskPhone(phone)} (${parsed.fromCity}→${parsed.toCity})`);
    return { lead, isNew: true };
  }

  /** Reklama yuborishga loyiqmi? opt-out / a'zo / cooldown tekshiriladi. */
  async eligibleForAd(lead: Lead): Promise<boolean> {
    if (lead.optOut || lead.joinedBot || lead.joinedGroup) return false;
    const cooldownDays = await this.cooldownDays();
    if (lead.lastAdSmsAt) {
      const elapsed = Date.now() - lead.lastAdSmsAt.getTime();
      if (elapsed < cooldownDays * 86_400_000) return false;
    }
    return true;
  }

  /** Real vaqtda reklama SMS — loyiq bo'lsa yuboradi (2 kunda 1 marta). */
  async maybeSendAd(lead: Lead): Promise<{ sent: boolean; reason?: string }> {
    if (!(await this.eligibleForAd(lead))) {
      return { sent: false, reason: 'Loyiq emas (a‘zo/opt-out/cooldown)' };
    }
    const templateId = await this.settings.getValue(SETTING_KEYS.AD_TEMPLATE_ID);
    if (!templateId) {
      return { sent: false, reason: 'Reklama shabloni sozlanmagan (Sozlamalar → ad.templateId)' };
    }
    const template = await this.prisma.smsTemplate.findUnique({ where: { id: templateId } });
    if (!template || !template.active) {
      return { sent: false, reason: 'Reklama shabloni topilmadi/nofaol' };
    }

    const phone = this.crypto.decrypt(lead.phoneEnc);
    const cooldownDays = await this.cooldownDays();
    const bucket = Math.floor(Date.now() / (cooldownDays * 86_400_000));
    const res = await this.sms
      .enqueue({ phone, text: template.text, templateId, campaignId: `ad_${bucket}` })
      .catch((e: unknown) => ({ queued: false, reason: e instanceof Error ? e.message : 'xato' }));

    if (res.queued) {
      await this.prisma.lead.update({
        where: { id: lead.id },
        data: { lastAdSmsAt: new Date(), adSmsCount: { increment: 1 } },
      });
      this.logger.log(`Reklama SMS → ${this.crypto.maskPhone(phone)}`);
      return { sent: true };
    }
    return { sent: false, reason: res.reason };
  }

  /** Bot foydalanuvchisi telefon ulashganda — mos leadni a'zo deb belgilaymiz. */
  async markJoinedBot(phone: string): Promise<void> {
    const phoneHash = this.crypto.hash(phone);
    await this.prisma.lead.updateMany({ where: { phoneHash }, data: { joinedBot: true } });
  }

  /** Telefon bo'yicha yig'ilgan ma'lumot (bot avto-preview uchun). */
  async findByPhone(phone: string): Promise<{
    carModel: string | null;
    lastFromCity: string | null;
    lastToCity: string | null;
    ridePostCount: number;
  } | null> {
    const phoneHash = this.crypto.hash(phone);
    const lead = await this.prisma.lead.findUnique({ where: { phoneHash } });
    if (!lead) return null;
    return {
      carModel: lead.carModel,
      lastFromCity: lead.lastFromCity,
      lastToCity: lead.lastToCity,
      ridePostCount: lead.ridePostCount,
    };
  }

  async setJoinedGroup(leadId: string, joined: boolean): Promise<Lead> {
    return this.prisma.lead.update({ where: { id: leadId }, data: { joinedGroup: joined } });
  }

  /** Segmentatsiya filtri — marshrut/mashina/a'zolik bo'yicha. */
  private segmentWhere(f: LeadFilter): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = {};
    if (f.fromCity) where.lastFromCity = f.fromCity;
    if (f.toCity) where.lastToCity = f.toCity;
    if (f.carModel) where.carModel = { contains: f.carModel, mode: 'insensitive' };
    if (f.joined === true) where.OR = [{ joinedBot: true }, { joinedGroup: true }];
    if (f.joined === false) where.AND = [{ joinedBot: false }, { joinedGroup: false }];
    if (f.notContactedDays !== undefined) {
      const cutoff = new Date(Date.now() - f.notContactedDays * 86_400_000);
      where.OR = [{ lastAdSmsAt: null }, { lastAdSmsAt: { lt: cutoff } }];
    }
    return where;
  }

  async list(limit = 200, filter: LeadFilter = {}) {
    const leads = await this.prisma.lead.findMany({
      where: this.segmentWhere(filter),
      orderBy: { lastSeenAt: 'desc' },
      take: Math.min(limit, 500),
    });
    return leads.map((l) => ({
      id: l.id,
      phone: this.safeDecryptMask(l.phoneEnc),
      route: [l.lastFromCity, l.lastToCity].filter(Boolean).join(' → ') || '—',
      carModel: l.carModel,
      ridePostCount: l.ridePostCount,
      joinedBot: l.joinedBot,
      joinedGroup: l.joinedGroup,
      optOut: l.optOut,
      adSmsCount: l.adSmsCount,
      lastAdSmsAt: l.lastAdSmsAt,
      lastSeenAt: l.lastSeenAt,
    }));
  }

  /** CSV export — to'liq telefon (Excel UZ/RU uchun ';' ajratuvchi). */
  async exportCsv(): Promise<string> {
    const leads = await this.prisma.lead.findMany({ orderBy: { lastSeenAt: 'desc' } });
    const SEP = ';';
    const esc = (v: string): string => {
      const s = (v ?? '').replace(/"/g, '""');
      return /[;\n"]/.test(s) ? `"${s}"` : s;
    };
    const header = ['Telefon', 'Qayerdan', 'Qayerga', 'Mashina', 'Elon soni', 'Azo', 'Reklama yuborildi', 'Oxirgi korilgan'];
    const rows = leads.map((l) =>
      [
        esc(this.safeDecrypt(l.phoneEnc)),
        esc(l.lastFromCity ?? ''),
        esc(l.lastToCity ?? ''),
        esc(l.carModel ?? ''),
        String(l.ridePostCount),
        l.joinedBot || l.joinedGroup ? 'Ha' : 'Yoq',
        String(l.adSmsCount),
        l.lastSeenAt.toISOString().slice(0, 10),
      ].join(SEP),
    );
    return [header.join(SEP), ...rows].join('\r\n');
  }

  private safeDecrypt(enc: string): string {
    try {
      return this.crypto.decrypt(enc);
    } catch {
      return '';
    }
  }

  private safeDecryptMask(enc: string): string {
    const raw = this.safeDecrypt(enc);
    return raw ? this.crypto.maskPhone(raw) : '—';
  }

  /**
   * Ommaviy reklama — barcha loyiq leadlarga tanlangan SMS shabloni
   * (xizmat reklamasi: sug'urta, tanirovka...). "Pul topish" dvigateli.
   * 2 kunlik cooldown + a'zo/opt-out hurmat qilinadi.
   */
  async bulkSendAd(
    templateId: string,
    limit = 500,
    segment: LeadFilter = {},
  ): Promise<{ candidates: number; sent: number; skipped: number }> {
    const template = await this.prisma.smsTemplate.findUnique({ where: { id: templateId } });
    if (!template || !template.active) {
      throw new BusinessException('E2001', 'SMS shabloni topilmadi yoki nofaol');
    }
    const cooldownDays = await this.cooldownDays();
    const cooldownDate = new Date(Date.now() - cooldownDays * 86_400_000);

    // Majburiy: opt-out emas, a'zo emas, cooldown o'tgan + segment (marshrut/mashina)
    const where: Prisma.LeadWhereInput = {
      optOut: false,
      joinedBot: false,
      joinedGroup: false,
      OR: [{ lastAdSmsAt: null }, { lastAdSmsAt: { lt: cooldownDate } }],
    };
    if (segment.fromCity) where.lastFromCity = segment.fromCity;
    if (segment.toCity) where.lastToCity = segment.toCity;
    if (segment.carModel) where.carModel = { contains: segment.carModel, mode: 'insensitive' };

    const leads = await this.prisma.lead.findMany({
      where,
      take: limit,
      orderBy: { lastSeenAt: 'desc' },
    });

    let sent = 0;
    let skipped = 0;
    for (const lead of leads) {
      const phone = this.crypto.decrypt(lead.phoneEnc);
      const bucket = Math.floor(Date.now() / (cooldownDays * 86_400_000));
      const res = await this.sms
        .enqueue({ phone, text: template.text, templateId, campaignId: `bulk_${templateId}_${bucket}` })
        .catch(() => ({ queued: false }));
      if (res.queued) {
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: { lastAdSmsAt: new Date(), adSmsCount: { increment: 1 } },
        });
        sent += 1;
      } else {
        skipped += 1;
      }
    }
    this.logger.log(`Ommaviy reklama: ${leads.length} nomzod, ${sent} yuborildi`);
    return { candidates: leads.length, sent, skipped };
  }

  async stats() {
    const [total, joined, optedOut, adSent] = await Promise.all([
      this.prisma.lead.count(),
      this.prisma.lead.count({ where: { OR: [{ joinedBot: true }, { joinedGroup: true }] } }),
      this.prisma.lead.count({ where: { optOut: true } }),
      this.prisma.lead.count({ where: { adSmsCount: { gt: 0 } } }),
    ]);
    return { total, joined, optedOut, adSent };
  }

  private async cooldownDays(): Promise<number> {
    const raw = await this.settings.getValue(SETTING_KEYS.AD_COOLDOWN_DAYS);
    const n = raw ? parseInt(raw, 10) : NaN;
    return !n || Number.isNaN(n) ? DEFAULT_COOLDOWN_DAYS : n;
  }
}
