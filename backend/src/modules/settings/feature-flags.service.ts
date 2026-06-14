import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@common/prisma/prisma.service';
import { RedisService } from '@common/redis/redis.service';
import { FEATURE_FLAGS, FeatureFlagKey } from './settings.constants';

const CACHE_PREFIX = 'flag:';

@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async isEnabled(key: FeatureFlagKey): Promise<boolean> {
    const cached = await this.redis.get<boolean>(`${CACHE_PREFIX}${key}`);
    if (cached !== null) {
      return cached;
    }
    const row = await this.prisma.featureFlag.findUnique({ where: { key } });
    const enabled = row?.enabled ?? true;
    await this.redis.set(`${CACHE_PREFIX}${key}`, enabled, 60);
    return enabled;
  }

  async set(key: FeatureFlagKey, enabled: boolean): Promise<void> {
    await this.prisma.featureFlag.upsert({
      where: { key },
      update: { enabled },
      create: { key, enabled },
    });
    await this.redis.del(`${CACHE_PREFIX}${key}`);
    this.logger.warn(`Kill-switch: ${key} → ${enabled ? 'ON' : 'OFF'}`);
  }

  async list(): Promise<{ key: string; enabled: boolean }[]> {
    const defaults = Object.values(FEATURE_FLAGS);
    const rows = await this.prisma.featureFlag.findMany();
    const map = new Map(rows.map((r) => [r.key, r.enabled]));
    return defaults.map((key) => ({ key, enabled: map.get(key) ?? true }));
  }
}
