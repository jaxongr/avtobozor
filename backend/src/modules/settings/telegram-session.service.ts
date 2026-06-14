import { Injectable, Logger } from '@nestjs/common';
import { TelegramSession, TelegramSessionPurpose, TelegramSessionStatus } from '@prisma/client';
import { TelegramClient, Api } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { computeCheck } from 'telegram/Password';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { BusinessException } from '@common/errors/business-exception';

export interface TelegramSessionView {
  id: string;
  label: string;
  phone: string;
  purpose: TelegramSessionPurpose;
  status: TelegramSessionStatus;
  active: boolean;
  lastError: string | null;
  createdAt: Date;
}

/**
 * MTProto sessiyalarni dashboarddan boshqarish (scraper uchun).
 * Login oqimi: create (kod yuboriladi) → confirmCode → (kerak bo'lsa) confirmPassword.
 * Login jarayonida ulanish holatini saqlash uchun TelegramClient in-memory map'da turadi.
 */
@Injectable()
export class TelegramSessionService {
  private readonly logger = new Logger(TelegramSessionService.name);
  /** Login jarayonidagi vaqtinchalik clientlar (sessionId → client). */
  private readonly pendingClients = new Map<string, TelegramClient>();
  /** sendCode natijasi (sessionId → phoneCodeHash). */
  private readonly pendingCodeHash = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async list(): Promise<TelegramSessionView[]> {
    const rows = await this.prisma.telegramSession.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((r) => this.toView(r));
  }

  /** Dashboarddan sozlangan MTProxy/SOCKS5 — Telegram bloklansa monitoring uchun. */
  async getProxyOptions(): Promise<Record<string, unknown> | undefined> {
    const enabled = await this.settingValue('telegram.proxyEnabled');
    if (enabled !== 'true') return undefined;
    const host = await this.settingValue('telegram.proxyHost');
    const portRaw = await this.settingValue('telegram.proxyPort');
    const port = portRaw ? parseInt(portRaw, 10) : NaN;
    if (!host || !port || Number.isNaN(port)) return undefined;
    const type = (await this.settingValue('telegram.proxyType')) ?? 'mtproxy';
    const secret = await this.settingValue('telegram.proxySecret');

    if (type === 'socks5') {
      return { ip: host, port, socksType: 5, ...(secret ? { password: secret } : {}) };
    }
    // MTProxy
    return { ip: host, port, MTProxy: true, secret: secret ?? '' };
  }

  private async settingValue(key: string): Promise<string | null> {
    const row = await this.prisma.setting.findUnique({ where: { key } });
    if (!row?.value) return null;
    return row.encrypted ? this.crypto.decrypt(row.value) : row.value;
  }

  /** Yangi sessiya: clientni ulab, telefon raqamiga kod yuboradi. */
  async start(
    label: string,
    phone: string,
    purpose: TelegramSessionPurpose = TelegramSessionPurpose.GENERAL,
  ): Promise<TelegramSessionView> {
    const apiId = await this.requireApiId();
    const apiHash = await this.requireApiHash();

    const proxy = await this.getProxyOptions();
    const client = new TelegramClient(new StringSession(''), apiId, apiHash, {
      connectionRetries: 8,
      timeout: 60,
      requestRetries: 8,
      ...(proxy ? { proxy: proxy as never } : {}),
    });
    await client.connect();

    const session = await this.prisma.telegramSession.create({
      data: {
        label,
        phone,
        purpose,
        apiId,
        apiHashEnc: this.crypto.encrypt(apiHash),
        status: TelegramSessionStatus.PENDING_CODE,
        active: false,
      },
    });

    try {
      const result = await client.sendCode({ apiId, apiHash }, phone);
      this.pendingClients.set(session.id, client);
      this.pendingCodeHash.set(session.id, result.phoneCodeHash);
      await this.prisma.telegramSession.update({
        where: { id: session.id },
        data: { phoneCodeHash: result.phoneCodeHash },
      });
      this.logger.log(`Telegram kod yuborildi: ${this.crypto.maskPhone(phone)}`);
      return this.toView({ ...session, phoneCodeHash: result.phoneCodeHash });
    } catch (err) {
      await client.disconnect().catch(() => undefined);
      const message = this.errMessage(err);
      await this.prisma.telegramSession.update({
        where: { id: session.id },
        data: { status: TelegramSessionStatus.ERROR, lastError: message },
      });
      throw new BusinessException('E4302', `Kod yuborishda xato: ${message}`);
    }
  }

  /** Kodni tasdiqlash. 2FA kerak bo'lsa status PENDING_PASSWORD bo'ladi. */
  async confirmCode(id: string, code: string): Promise<TelegramSessionView> {
    const session = await this.getOrThrow(id);
    const client = this.pendingClients.get(id);
    const phoneCodeHash = this.pendingCodeHash.get(id) ?? session.phoneCodeHash;
    if (!client || !phoneCodeHash) {
      throw new BusinessException('E4302', 'Login sessiyasi muddati o‘tgan, qaytadan boshlang');
    }
    try {
      await client.invoke(
        new Api.auth.SignIn({
          phoneNumber: session.phone,
          phoneCodeHash,
          phoneCode: code,
        }),
      );
      return this.finalize(id, client);
    } catch (err) {
      const message = this.errMessage(err);
      if (message.includes('SESSION_PASSWORD_NEEDED')) {
        await this.prisma.telegramSession.update({
          where: { id },
          data: { status: TelegramSessionStatus.PENDING_PASSWORD },
        });
        return this.toView({ ...session, status: TelegramSessionStatus.PENDING_PASSWORD });
      }
      await this.markError(id, message);
      throw new BusinessException('E4302', `Kod tasdiqlashda xato: ${message}`);
    }
  }

  /** 2FA parolini tasdiqlash (SRP). */
  async confirmPassword(id: string, password: string): Promise<TelegramSessionView> {
    const session = await this.getOrThrow(id);
    const client = this.pendingClients.get(id);
    if (!client) {
      throw new BusinessException('E4302', 'Login sessiyasi muddati o‘tgan, qaytadan boshlang');
    }
    try {
      const pwd = await client.invoke(new Api.account.GetPassword());
      const check = await computeCheck(pwd, password);
      await client.invoke(new Api.auth.CheckPassword({ password: check }));
      return this.finalize(id, client);
    } catch (err) {
      const message = this.errMessage(err);
      await this.markError(id, message);
      throw new BusinessException('E4302', `Parol tasdiqlashda xato: ${message}`);
    }
  }

  async setActive(id: string, active: boolean): Promise<TelegramSessionView> {
    await this.getOrThrow(id);
    const updated = await this.prisma.telegramSession.update({
      where: { id },
      data: { active },
    });
    return this.toView(updated);
  }

  async remove(id: string): Promise<void> {
    await this.getOrThrow(id);
    const client = this.pendingClients.get(id);
    if (client) {
      await client.disconnect().catch(() => undefined);
      this.pendingClients.delete(id);
      this.pendingCodeHash.delete(id);
    }
    await this.prisma.telegramSession.delete({ where: { id } });
  }

  /**
   * Scraper uchun: maqsadga mos aktiv sessiyaning shifrlangan stringini ochadi.
   * Avval aynan shu purpose, topilmasa GENERAL, u ham bo'lmasa istalgan aktiv.
   */
  async getActiveSessionString(
    purpose?: TelegramSessionPurpose,
  ): Promise<{ id: string; session: string; apiId: number; apiHash: string; label: string } | null> {
    const base = {
      active: true,
      status: TelegramSessionStatus.ACTIVE,
      sessionEnc: { not: null },
    } as const;

    let row = purpose
      ? await this.prisma.telegramSession.findFirst({ where: { ...base, purpose } })
      : null;
    if (!row && purpose) {
      row = await this.prisma.telegramSession.findFirst({
        where: { ...base, purpose: TelegramSessionPurpose.GENERAL },
      });
    }
    if (!row) {
      row = await this.prisma.telegramSession.findFirst({ where: base });
    }
    if (!row || !row.sessionEnc) {
      return null;
    }
    return {
      id: row.id,
      session: this.crypto.decrypt(row.sessionEnc),
      apiId: row.apiId,
      apiHash: this.crypto.decrypt(row.apiHashEnc),
      label: row.label,
    };
  }

  /** Sessiyaga ulangan guruh/kanallar ro'yxati — foydalanuvchi tanlash uchun. */
  async listDialogs(
    id: string,
  ): Promise<{ ref: string; title: string; type: 'GROUP' | 'CHANNEL'; participants?: number }[]> {
    const row = await this.getOrThrow(id);
    if (row.status !== TelegramSessionStatus.ACTIVE || !row.sessionEnc) {
      throw new BusinessException('E4302', 'Sessiya aktiv emas');
    }
    const apiHash = this.crypto.decrypt(row.apiHashEnc);
    const proxy = await this.getProxyOptions();
    const client = new TelegramClient(
      new StringSession(this.crypto.decrypt(row.sessionEnc)),
      row.apiId,
      apiHash,
      { connectionRetries: 8, timeout: 60, requestRetries: 8, ...(proxy ? { proxy: proxy as never } : {}) },
    );
    await client.connect();
    try {
      const dialogs = await client.getDialogs({ limit: 200 });
      const result: { ref: string; title: string; type: 'GROUP' | 'CHANNEL'; participants?: number }[] =
        [];
      for (const d of dialogs) {
        if (!d.isGroup && !d.isChannel) continue;
        const entity = d.entity as unknown as {
          username?: string;
          id?: { toString(): string };
          participantsCount?: number;
          broadcast?: boolean;
        };
        const username = entity?.username;
        const idStr = entity?.id?.toString();
        // Kanal/superguruh id -100 prefiks bilan
        const ref = username ? `@${username}` : idStr ? `-100${idStr}` : '';
        if (!ref) continue;
        result.push({
          ref,
          title: d.title ?? ref,
          type: d.isChannel && entity?.broadcast ? 'CHANNEL' : 'GROUP',
          participants: entity?.participantsCount,
        });
      }
      this.logger.log(`Sessiya ${row.label}: ${result.length} guruh/kanal topildi`);
      return result;
    } finally {
      await client.disconnect().catch(() => undefined);
    }
  }

  private async finalize(id: string, client: TelegramClient): Promise<TelegramSessionView> {
    const sessionString = client.session.save() as unknown as string;
    await client.disconnect().catch(() => undefined);
    this.pendingClients.delete(id);
    this.pendingCodeHash.delete(id);
    const updated = await this.prisma.telegramSession.update({
      where: { id },
      data: {
        sessionEnc: this.crypto.encrypt(sessionString),
        status: TelegramSessionStatus.ACTIVE,
        active: true,
        phoneCodeHash: null,
        lastError: null,
      },
    });
    this.logger.log(`Telegram sessiya aktivlashtirildi: ${updated.label}`);
    return this.toView(updated);
  }

  private async markError(id: string, message: string): Promise<void> {
    await this.prisma.telegramSession.update({
      where: { id },
      data: { status: TelegramSessionStatus.ERROR, lastError: message },
    });
  }

  private async getOrThrow(id: string): Promise<TelegramSession> {
    const row = await this.prisma.telegramSession.findUnique({ where: { id } });
    if (!row) {
      throw new BusinessException('E2001', 'Telegram sessiya topilmadi');
    }
    return row;
  }

  private async requireApiId(): Promise<number> {
    const fromEnv = process.env.TELEGRAM_API_ID;
    const setting = await this.prisma.setting.findUnique({ where: { key: 'telegram.apiId' } });
    const raw = setting?.value ?? fromEnv;
    const apiId = raw ? parseInt(raw, 10) : NaN;
    if (!apiId || Number.isNaN(apiId)) {
      throw new BusinessException('E4301', 'TELEGRAM_API_ID sozlanmagan');
    }
    return apiId;
  }

  private async requireApiHash(): Promise<string> {
    const setting = await this.prisma.setting.findUnique({ where: { key: 'telegram.apiHash' } });
    if (setting?.value) {
      return setting.encrypted ? this.crypto.decrypt(setting.value) : setting.value;
    }
    const fromEnv = process.env.TELEGRAM_API_HASH;
    if (!fromEnv) {
      throw new BusinessException('E4301', 'TELEGRAM_API_HASH sozlanmagan');
    }
    return fromEnv;
  }

  private errMessage(err: unknown): string {
    if (err && typeof err === 'object' && 'errorMessage' in err) {
      return String((err as { errorMessage: unknown }).errorMessage);
    }
    if (err instanceof Error) {
      return err.message;
    }
    return String(err);
  }

  private toView(row: TelegramSession): TelegramSessionView {
    return {
      id: row.id,
      label: row.label,
      phone: this.crypto.maskPhone(row.phone),
      purpose: row.purpose,
      status: row.status,
      active: row.active,
      lastError: row.lastError,
      createdAt: row.createdAt,
    };
  }
}
