import { Module } from '@nestjs/common';
import { SmsService } from './sms.service';
import { SmsProcessor } from './sms.processor';
import { SmsTemplatesService } from './sms-templates.service';
import { SmsController } from './sms.controller';
import { OwnGatewayAdapter } from './provider/own-gateway.adapter';
import { SMS_PROVIDER } from './provider/sms-provider.interface';

@Module({
  controllers: [SmsController],
  providers: [
    SmsService,
    SmsProcessor,
    SmsTemplatesService,
    { provide: SMS_PROVIDER, useClass: OwnGatewayAdapter },
  ],
  exports: [SmsService],
})
export class SmsModule {}
