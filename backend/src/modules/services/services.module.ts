import { Module } from '@nestjs/common';
import { SmsModule } from '../sms/sms.module';
import { BotModule } from '../bot/bot.module';
import { ServiceTypesService } from './service-types.service';
import { ServiceClientsService } from './service-clients.service';
import { ReminderService } from './reminder.service';
import { ServicesController } from './services.controller';

@Module({
  imports: [SmsModule, BotModule],
  controllers: [ServicesController],
  providers: [ServiceTypesService, ServiceClientsService, ReminderService],
  exports: [ServiceClientsService],
})
export class ServicesModule {}
