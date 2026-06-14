import { Injectable, Logger } from '@nestjs/common';
import { join } from 'path';
import { mkdirSync, writeFileSync } from 'fs';
import { TelegramClient } from 'telegram';
import { Api } from 'telegram';
import { PrismaService } from '@common/prisma/prisma.service';

const UPLOADS_DIR = join(process.cwd(), 'uploads');

/** Telegram xabar rasmlarini yuklab, saqlab, Photo yozadi. */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(private readonly prisma: PrismaService) {
    mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  /** Xabarda rasm bor-yo'qligini tekshiradi. */
  hasPhoto(message: Api.Message): boolean {
    return !!message.photo || message.media instanceof Api.MessageMediaPhoto;
  }

  /** Rasmni yuklab, uploads/ ga saqlab, Photo yaratadi. URL qaytaradi. */
  async downloadAndAttach(
    client: TelegramClient,
    message: Api.Message,
    listingId: string,
    order = 0,
  ): Promise<string | null> {
    try {
      if (!this.hasPhoto(message)) return null;
      const buffer = (await client.downloadMedia(message, {})) as Buffer | undefined;
      if (!buffer || buffer.length === 0) return null;

      const filename = `${listingId}_${order}.jpg`;
      writeFileSync(join(UPLOADS_DIR, filename), buffer);
      const url = `/uploads/${filename}`;
      await this.prisma.photo.create({ data: { listingId, url, order } });
      return url;
    } catch (err) {
      this.logger.warn(`Rasm yuklashda xato: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }
}
