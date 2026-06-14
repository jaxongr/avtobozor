import { Module } from '@nestjs/common';
import { SmsModule } from '../sms/sms.module';
import { RidesService } from './rides.service';
import { LeadsService } from './leads.service';
import { MediaService } from './media.service';
import { MonitoringWorker } from './monitoring.worker';
import { MonitoringController } from './monitoring.controller';

@Module({
  imports: [SmsModule],
  controllers: [MonitoringController],
  providers: [RidesService, LeadsService, MediaService, MonitoringWorker],
  exports: [RidesService, LeadsService, MonitoringWorker],
})
export class MonitoringModule {}
