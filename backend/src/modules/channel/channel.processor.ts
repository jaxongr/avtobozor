import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Worker } from 'bullmq';
import { BULL_CONNECTION, QUEUES } from '@common/queue/queue.constants';
import type { BullConnection } from '@common/queue/queue.module';
import { EVENTS, ListingApprovedEvent, ListingSoldEvent } from '@common/events/events';
import { FeatureFlagsService } from '../settings/feature-flags.service';
import { FEATURE_FLAGS } from '../settings/settings.constants';
import { ChannelService } from './channel.service';

@Injectable()
export class ChannelProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChannelProcessor.name);
  private worker?: Worker;

  constructor(
    @Inject(BULL_CONNECTION) private readonly connection: BullConnection,
    private readonly channel: ChannelService,
    private readonly flags: FeatureFlagsService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(
      QUEUES.PUBLISH,
      async (job) => {
        const enabled = await this.flags.isEnabled(FEATURE_FLAGS.PUBLISH);
        if (!enabled) {
          this.logger.warn('Publish kill-switch OFF — o‘tkazib yuborildi');
          return;
        }
        const { listingId } = job.data as { listingId: string };
        await this.channel.doPublish(listingId);
      },
      {
        connection: this.connection,
        // Telegram kanal rate-limit: burst yo'q
        limiter: { max: 20, duration: 60_000 },
        concurrency: 1,
      },
    );
    this.worker.on('failed', (job, err) => {
      this.logger.error(`Publish job ${job?.id} xato: ${err.message}`);
    });
    this.logger.log('Publish worker ishga tushdi');
  }

  @OnEvent(EVENTS.LISTING_APPROVED)
  async onListingApproved(payload: ListingApprovedEvent): Promise<void> {
    await this.channel.enqueue(payload.listingId);
  }

  @OnEvent(EVENTS.LISTING_SOLD)
  async onListingSold(payload: ListingSoldEvent): Promise<void> {
    await this.channel.markSold(payload.listingId);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
