import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ListingsModule } from '../listings/listings.module';
import { PaymentsModule } from '../payments/payments.module';
import { MonitoringModule } from '../monitoring/monitoring.module';
import { BotService } from './bot.service';
import { BotController } from './bot.controller';
import { BotFsm } from './bot.fsm';
import { NotifyService } from './notify.service';

@Module({
  imports: [UsersModule, ListingsModule, PaymentsModule, MonitoringModule],
  controllers: [BotController],
  providers: [BotService, BotFsm, NotifyService],
  exports: [BotService, NotifyService],
})
export class BotModule {}
