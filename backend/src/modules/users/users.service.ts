import { Injectable } from '@nestjs/common';
import { Prisma, Role, User } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { email, deletedAt: null } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { id, deletedAt: null } });
  }

  findByTelegramId(telegramId: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { telegramId, deletedAt: null } });
  }

  create(data: Prisma.UserCreateInput): Promise<User> {
    return this.prisma.user.create({ data });
  }

  async upsertTelegram(telegramId: string, name?: string): Promise<User> {
    const existing = await this.findByTelegramId(telegramId);
    if (existing) {
      return existing;
    }
    return this.create({ telegramId, name, role: Role.USER });
  }

  /** Bot kontakt ulashganda — telegramId'ga telefon (enc+hash) bog'lash. */
  async attachPhone(telegramId: string, phoneEnc: string, phoneHash: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { telegramId },
      data: { phoneEnc, phoneHash },
    });
  }

  async ensureAdmin(email: string, passwordHash: string, name: string): Promise<User> {
    const existing = await this.findByEmail(email);
    if (existing) {
      return existing;
    }
    return this.create({ email, password: passwordHash, name, role: Role.SUPERADMIN });
  }
}
