import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { TelegramApiService } from '../settings/telegram-api.service';

/** Bot orqali foydalanuvchiga xabar yuborish (telefon yoki telegramId bo'yicha). */
@Injectable()
export class NotifyService {
  private readonly logger = new Logger(NotifyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly telegram: TelegramApiService,
  ) {}

  /** Telefon bo'yicha — agar user botda kontakt ulashgan bo'lsa. */
  async notifyByPhone(phone: string, text: string): Promise<boolean> {
    const phoneHash = this.crypto.hash(phone);
    const user = await this.prisma.user.findFirst({
      where: { phoneHash, telegramId: { not: null } },
    });
    if (!user?.telegramId) return false;
    return this.notifyTelegram(user.telegramId, text);
  }

  /** telegramId bo'yicha to'g'ridan-to'g'ri. */
  async notifyTelegram(telegramId: string, text: string): Promise<boolean> {
    try {
      const bot = await this.telegram.getBot();
      await bot.api.sendMessage(telegramId, text, { parse_mode: 'HTML' });
      return true;
    } catch (err) {
      this.logger.warn(`Bot xabar yuborilmadi (${telegramId}): ${err instanceof Error ? err.message : err}`);
      return false;
    }
  }
}
