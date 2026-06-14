import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@common/prisma/prisma.service';
import { RedisService } from '@common/redis/redis.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { EVENTS, ConfigUpdatedEvent } from '@common/events/events';
import { ENCRYPTED_KEYS, KEY_CATEGORY } from './settings.constants';

export interface SettingView {
  key: string;
  value: string | null; // maxfiy bo'lsa maskirovka qilinadi
  encrypted: boolean;
  category: string;
  isSet: boolean;
  updatedAt: Date | null;
}

const CACHE_PREFIX = 'setting:';

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly crypto: CryptoService,
    private readonly events: EventEmitter2,
  ) {}

  /** Ochiq qiymatni qaytaradi (ichki foydalanish uchun — bot token, karta va h.k.). */
  async getValue(key: string): Promise<string | null> {
    const cached = await this.redis.get<string>(`${CACHE_PREFIX}${key}`);
    if (cached !== null) {
      return cached === '' ? null : cached;
    }
    const row = await this.prisma.setting.findUnique({ where: { key } });
    if (!row || row.value === null) {
      await this.redis.set(`${CACHE_PREFIX}${key}`, '', 300);
      return null;
    }
    const plain = row.encrypted ? this.crypto.decrypt(row.value) : row.value;
    await this.redis.set(`${CACHE_PREFIX}${key}`, plain, 300);
    return plain;
  }

  /** Qiymat o'rnatish (maxfiy bo'lsa shifrlanadi). */
  async setValue(key: string, value: string): Promise<void> {
    const encrypted = ENCRYPTED_KEYS.has(key);
    const stored = encrypted ? this.crypto.encrypt(value) : value;
    const category = KEY_CATEGORY[key] ?? 'general';
    await this.prisma.setting.upsert({
      where: { key },
      update: { value: stored, encrypted, category },
      create: { key, value: stored, encrypted, category },
    });
    await this.redis.del(`${CACHE_PREFIX}${key}`);
    this.events.emit(EVENTS.CONFIG_UPDATED, { key } satisfies ConfigUpdatedEvent);
    this.logger.log(`Setting yangilandi: ${key}${encrypted ? ' (encrypted)' : ''}`);
  }

  /** Faqat mavjud bo'lmasa o'rnatadi (env bootstrap uchun). */
  async setIfAbsent(key: string, value: string): Promise<boolean> {
    const existing = await this.prisma.setting.findUnique({ where: { key } });
    if (existing) {
      return false;
    }
    await this.setValue(key, value);
    return true;
  }

  /** Dashboard ko'rinishi — maxfiy qiymatlar maskirovka qilinadi. */
  async list(): Promise<SettingView[]> {
    const rows = await this.prisma.setting.findMany({ orderBy: { category: 'asc' } });
    return rows.map((row) => {
      const isSet = row.value !== null && row.value !== '';
      let view: string | null = null;
      if (isSet) {
        view = row.encrypted ? '••••••••' : (row.value as string);
      }
      return {
        key: row.key,
        value: view,
        encrypted: row.encrypted,
        category: row.category,
        isSet,
        updatedAt: row.updatedAt,
      };
    });
  }
}
