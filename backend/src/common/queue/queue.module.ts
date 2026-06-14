import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BULL_CONNECTION } from './queue.constants';

export interface BullConnection {
  host: string;
  port: number;
  password?: string;
}

const connectionProvider = {
  provide: BULL_CONNECTION,
  inject: [ConfigService],
  useFactory: (config: ConfigService): BullConnection => ({
    host: config.get<string>('redis.host') ?? '127.0.0.1',
    port: config.get<number>('redis.port') ?? 6379,
    password: config.get<string>('redis.password'),
  }),
};

@Global()
@Module({
  providers: [connectionProvider],
  exports: [connectionProvider],
})
export class QueueModule {}
