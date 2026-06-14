import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { SmsStatus } from '@prisma/client';
import { Worker } from 'bullmq';
import { CryptoService } from '@common/crypto/crypto.service';
import { BULL_CONNECTION, QUEUES } from '@common/queue/queue.constants';
import type { BullConnection } from '@common/queue/queue.module';
import { FeatureFlagsService } from '../settings/feature-flags.service';
import { FEATURE_FLAGS } from '../settings/settings.constants';
import { SmsService, SmsJobData } from './sms.service';
import { SMS_PROVIDER, SmsProvider } from './provider/sms-provider.interface';

const SMS_TPS = parseInt(process.env.SMS_TPS ?? '5', 10);

@Injectable()
export class SmsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SmsProcessor.name);
  private worker?: Worker;

  constructor(
    @Inject(BULL_CONNECTION) private readonly connection: BullConnection,
    @Inject(SMS_PROVIDER) private readonly provider: SmsProvider,
    private readonly sms: SmsService,
    private readonly crypto: CryptoService,
    private readonly flags: FeatureFlagsService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(
      QUEUES.SMS,
      async (job) => {
        const data = job.data as SmsJobData;
        if (!(await this.flags.isEnabled(FEATURE_FLAGS.SMS))) {
          this.logger.warn('SMS kill-switch OFF — o‘tkazib yuborildi');
          return;
        }
        // Yuborishdan oldin OPT-OUT qayta tekshiriladi (vaqt o'tgan bo'lishi mumkin)
        const phoneHash = this.crypto.hash(data.phone);
        if (await this.sms.isOptedOut(phoneHash)) {
          await this.sms.markStatus(data.smsLogId, SmsStatus.OPTED_OUT);
          return;
        }
        const result = await this.provider.send(data.phone, data.text);
        if (result.success) {
          await this.sms.markStatus(data.smsLogId, SmsStatus.SENT);
        } else {
          await this.sms.markStatus(data.smsLogId, SmsStatus.FAILED, result.error);
          throw new Error(result.error ?? 'SMS yuborilmadi');
        }
      },
      {
        connection: this.connection,
        limiter: { max: SMS_TPS, duration: 1000 },
        concurrency: SMS_TPS,
      },
    );
    this.worker.on('failed', (job, err) =>
      this.logger.error(`SMS job ${job?.id} xato: ${err.message}`),
    );
    this.logger.log(`SMS worker ishga tushdi (TPS=${SMS_TPS})`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
