import { Injectable } from '@nestjs/common';
import { RedisService } from '@common/redis/redis.service';

export type FsmStep =
  | 'make'
  | 'model'
  | 'year'
  | 'price'
  | 'region'
  | 'phone'
  | 'search';

export interface FsmState {
  step: FsmStep;
  data: Record<string, string | number>;
}

const TTL = 1800; // 30 daqiqa

/** Bot ko'p qadamli oqimi holati — Redis'da (stateless instance). */
@Injectable()
export class BotFsm {
  constructor(private readonly redis: RedisService) {}

  private key(telegramId: string): string {
    return `bot:fsm:${telegramId}`;
  }

  get(telegramId: string): Promise<FsmState | null> {
    return this.redis.get<FsmState>(this.key(telegramId));
  }

  async set(telegramId: string, state: FsmState): Promise<void> {
    await this.redis.set(this.key(telegramId), state, TTL);
  }

  async clear(telegramId: string): Promise<void> {
    await this.redis.del(this.key(telegramId));
  }
}
