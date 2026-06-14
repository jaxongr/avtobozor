import { Injectable, Logger } from '@nestjs/common';
import { SettingsService } from '../../settings/settings.service';
import { SETTING_KEYS } from '../../settings/settings.constants';
import { SendOpts, SmsProvider, SmsResult } from './sms-provider.interface';

/**
 * O'z SMS gateway adapteri. Dashboarddan sozlanadi:
 *   sms.gatewayUrl, sms.login, sms.password, sms.sender.
 * Gateway HTTP JSON API deb faraz qilinadi: POST {login,password,phone,text,sender}.
 * Boshqa provider (Eskiz/Playmobile) uchun shu interfeysni implement qilib almashtiriladi.
 */
@Injectable()
export class OwnGatewayAdapter implements SmsProvider {
  private readonly logger = new Logger(OwnGatewayAdapter.name);

  constructor(private readonly settings: SettingsService) {}

  async send(to: string, text: string, opts?: SendOpts): Promise<SmsResult> {
    const url = await this.settings.getValue(SETTING_KEYS.SMS_GATEWAY_URL);
    const login = await this.settings.getValue(SETTING_KEYS.SMS_LOGIN);
    const password = await this.settings.getValue(SETTING_KEYS.SMS_PASSWORD);
    const sender = opts?.sender ?? (await this.settings.getValue(SETTING_KEYS.SMS_SENDER)) ?? undefined;

    if (!url || !login || !password) {
      return { success: false, error: 'SMS gateway sozlanmagan (Sozlamalar → SMS)' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password, phone: to, text, sender }),
      });
      if (!res.ok) {
        return { success: false, error: `Gateway HTTP ${res.status}` };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string };
      return { success: true, providerMessageId: data.id ?? data.messageId };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`SMS gateway xato: ${message}`);
      return { success: false, error: message };
    }
  }

  async balance(): Promise<number | null> {
    return null; // gateway balance endpoint mavjud bo'lsa shu yerda
  }
}
