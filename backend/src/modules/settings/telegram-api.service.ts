import { Injectable, Logger } from '@nestjs/common';
import { Bot } from 'grammy';
import { BusinessException } from '@common/errors/business-exception';
import { SettingsService } from './settings.service';
import { SETTING_KEYS } from './settings.constants';

/**
 * Dashboarddan kiritilgan bot token bilan grammY Bot instansini beradi.
 * Token o'zgarsa — yangi instans yaratiladi (token bo'yicha cache).
 */
@Injectable()
export class TelegramApiService {
  private readonly logger = new Logger(TelegramApiService.name);
  private cachedToken: string | null = null;
  private bot: Bot | null = null;

  constructor(private readonly settings: SettingsService) {}

  async getBot(): Promise<Bot> {
    const token = await this.settings.getValue(SETTING_KEYS.TELEGRAM_BOT_TOKEN);
    if (!token) {
      throw new BusinessException('E4301', 'Bot token sozlanmagan (Sozlamalar → Telegram)');
    }
    if (this.bot && this.cachedToken === token) {
      return this.bot;
    }
    this.bot = new Bot(token);
    this.cachedToken = token;
    this.logger.log('Telegram bot instansi yangilandi');
    return this.bot;
  }

  async getChannelId(): Promise<string> {
    const channel = await this.settings.getValue(SETTING_KEYS.TELEGRAM_CHANNEL_ID);
    if (!channel) {
      throw new BusinessException('E4301', 'Kanal ID sozlanmagan (Sozlamalar → Telegram)');
    }
    return channel;
  }
}
