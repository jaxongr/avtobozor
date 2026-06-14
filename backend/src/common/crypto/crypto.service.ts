import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';

/**
 * AES-256-GCM bilan dashboard sirlarini (bot token, sessiya, karta) shifrlash.
 * Format: base64(iv).base64(authTag).base64(ciphertext)
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const hex = config.get<string>('configEncKey') ?? '';
    // 64 hex belgi = 32 bayt. Aks holda sha256 bilan normalizatsiya qilamiz.
    this.key =
      hex.length === 64 ? Buffer.from(hex, 'hex') : createHash('sha256').update(hex).digest();
  }

  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [iv.toString('base64'), authTag.toString('base64'), ciphertext.toString('base64')].join(
      '.',
    );
  }

  decrypt(payload: string): string {
    const [ivB64, tagB64, dataB64] = payload.split('.');
    if (!ivB64 || !tagB64 || !dataB64) {
      throw new Error('Invalid encrypted payload format');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  }

  /** Telefon raqam dedupe/lookup uchun bir tomonlama hash */
  hash(value: string): string {
    return createHash('sha256')
      .update(`${value}:${this.key.toString('hex')}`)
      .digest('hex');
  }

  /** Maskirovka: +99890***1234 */
  maskPhone(phone: string): string {
    if (phone.length < 6) return '***';
    return `${phone.slice(0, 5)}***${phone.slice(-4)}`;
  }

  /** Karta maskirovkasi: 8600****1234 */
  maskCard(card: string): string {
    const digits = card.replace(/\D/g, '');
    if (digits.length < 8) return '****';
    return `${digits.slice(0, 4)}****${digits.slice(-4)}`;
  }
}
