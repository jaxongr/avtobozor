import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module';
import { ChannelService } from './channel.service';
import { ChannelProcessor } from './channel.processor';
import { ChannelController } from './channel.controller';

@Module({
  imports: [ListingsModule],
  controllers: [ChannelController],
  providers: [ChannelService, ChannelProcessor],
  exports: [ChannelService],
})
export class ChannelModule {}
