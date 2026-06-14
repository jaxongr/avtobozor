import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) public readonly client: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, payload);
    } else {
      await this.client.set(key, payload);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /** Pattern bo'yicha o'chirish (invalidation: listings:userId:*) */
  async delByPattern(pattern: string): Promise<void> {
    const stream = this.client.scanStream({ match: pattern, count: 100 });
    const pipeline = this.client.pipeline();
    let found = 0;
    for await (const keys of stream) {
      for (const key of keys as string[]) {
        pipeline.del(key);
        found += 1;
      }
    }
    if (found > 0) {
      await pipeline.exec();
    }
  }

  onModuleDestroy(): void {
    this.client.disconnect();
  }
}

export const redisClientProvider = {
  provide: REDIS_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService): Redis => {
    const logger = new Logger('RedisClient');
    let warned = false;
    const client = new Redis({
      host: config.get<string>('redis.host'),
      port: config.get<number>('redis.port'),
      password: config.get<string>('redis.password'),
      maxRetriesPerRequest: null,
      family: 4,
      // Redis o'chsa — backend yiqilmaydi, doimiy qayta ulanadi (max 5s oraliq)
      retryStrategy: (times) => Math.min(times * 500, 5000),
      enableOfflineQueue: true,
      reconnectOnError: () => true,
    });
    client.on('connect', () => {
      logger.log('Redis connected');
      warned = false;
    });
    client.on('error', (err) => {
      // Takror xatolarni bosamiz (faqat birinchi marta log)
      if (!warned) {
        logger.error(`Redis error: ${err.message} — qayta ulanmoqda...`);
        warned = true;
      }
    });
    return client;
  },
};
