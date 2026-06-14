import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { SmsService } from './sms.service';
import { SmsTemplatesService } from './sms-templates.service';
import {
  CreateSequenceDto,
  CreateTemplateDto,
  OptOutDto,
  SendSmsDto,
  StartSequenceDto,
  UpdateSequenceDto,
  UpdateTemplateDto,
} from './dto/sms.dto';

@ApiTags('sms')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN, Role.OPERATOR)
@Controller('sms')
export class SmsController {
  constructor(
    private readonly sms: SmsService,
    private readonly templates: SmsTemplatesService,
  ) {}

  // Templates
  @Get('templates')
  @ApiOperation({ summary: 'SMS shablonlar' })
  listTemplates() {
    return this.templates.listTemplates();
  }

  @Post('templates')
  createTemplate(@Body() dto: CreateTemplateDto) {
    return this.templates.createTemplate(dto);
  }

  @Patch('templates/:id')
  updateTemplate(@Param('id') id: string, @Body() dto: UpdateTemplateDto) {
    return this.templates.updateTemplate(id, dto);
  }

  @Delete('templates/:id')
  async deleteTemplate(@Param('id') id: string) {
    await this.templates.deleteTemplate(id);
    return { success: true };
  }

  // Sequences (drip)
  @Get('sequences')
  @ApiOperation({ summary: 'Drip sequencelar' })
  listSequences() {
    return this.templates.listSequences();
  }

  @Post('sequences')
  createSequence(@Body() dto: CreateSequenceDto) {
    return this.templates.createSequence(dto);
  }

  @Patch('sequences/:id')
  updateSequence(@Param('id') id: string, @Body() dto: UpdateSequenceDto) {
    return this.templates.updateSequence(id, dto);
  }

  @Post('sequences/start')
  @ApiOperation({ summary: 'Raqamga drip boshlash (opt-out + limit tekshiriladi)' })
  startSequence(@Body() dto: StartSequenceDto) {
    return this.sms.startSequence(dto.phone, dto.sequenceId, dto.campaignId);
  }

  // Send / opt-out
  @Post('send')
  @ApiOperation({ summary: 'Bitta SMS yuborish (opt-out + kunlik limit + idempotency)' })
  send(@Body() dto: SendSmsDto) {
    return this.sms.enqueue({ phone: dto.phone, text: dto.text, campaignId: dto.campaignId });
  }

  @Post('opt-out')
  @ApiOperation({ summary: 'Raqamni STOP ro‘yxatiga qo‘shish' })
  async optOut(@Body() dto: OptOutDto) {
    await this.sms.optOut(dto.phone, dto.reason);
    return { success: true };
  }

  @Get('opt-out')
  @ApiOperation({ summary: 'Opt-out statistikasi' })
  optOutList() {
    return this.sms.optOutList();
  }

  // Loglar + xarita
  @Get('logs')
  @ApiOperation({ summary: 'SMS loglar (shablon + telefon)' })
  logs() {
    return this.sms.listLogs(200);
  }

  @Get('logs/stats')
  @ApiOperation({ summary: 'SMS statistikasi (jami/yuborildi/yetkazildi/xato/bugun)' })
  logStats() {
    return this.sms.logStats();
  }

  @Get('map')
  @ApiOperation({ summary: 'Xarita — har bir raqamga qaysi SMS, qaysi tartibda, holati' })
  map() {
    return this.sms.numberMap(50);
  }
}
