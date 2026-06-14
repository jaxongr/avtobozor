import { Body, Controller, Get, Header, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { Roles } from '@common/decorators/roles.decorator';
import { BusinessException } from '@common/errors/business-exception';
import { PrismaService } from '@common/prisma/prisma.service';
import { RidesService } from './rides.service';
import { LeadsService } from './leads.service';
import { MonitoringWorker } from './monitoring.worker';

@ApiTags('monitoring')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN, Role.OPERATOR)
@Controller('monitoring')
export class MonitoringController {
  constructor(
    private readonly rides: RidesService,
    private readonly leads: LeadsService,
    private readonly worker: MonitoringWorker,
    private readonly prisma: PrismaService,
  ) {}

  // ── Real-time monitoring boshqaruvi ──
  @Get('status')
  @ApiOperation({ summary: 'Real-time monitoring holati (ulangmi, nechta guruh)' })
  status() {
    return this.worker.status();
  }

  @Post('start')
  @ApiOperation({ summary: 'Real-time monitoringni (qayta) ishga tushirish' })
  start() {
    return this.worker.restart();
  }

  // ── Rides (taksi e'lonlari) ──
  @Get('rides')
  @ApiOperation({ summary: 'Taksi e‘lonlari (qayerdan→qayerga, vaqt, mashina)' })
  listRides(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.rides.list({ from, to, cursor });
  }

  @Get('rides/stats')
  @ApiOperation({ summary: 'Taksi statistikasi + top marshrutlar' })
  ridesStats() {
    return this.rides.stats();
  }

  @Get('rides/:id')
  @ApiOperation({ summary: 'Bitta taksi e‘loni (to‘liq matn bilan)' })
  rideOne(@Param('id') id: string) {
    return this.rides.getOne(id);
  }

  // ── Leads (yig'ilgan kontaktlar) ──
  @Get('leads')
  @ApiOperation({ summary: 'Yig‘ilgan raqamlar (segment filtri: from/to/car/joined)' })
  listLeads(
    @Query('fromCity') fromCity?: string,
    @Query('toCity') toCity?: string,
    @Query('carModel') carModel?: string,
    @Query('joined') joined?: string,
  ) {
    return this.leads.list(200, {
      fromCity,
      toCity,
      carModel,
      joined: joined === 'true' ? true : joined === 'false' ? false : undefined,
    });
  }

  @Get('leads/stats')
  @ApiOperation({ summary: 'Lead statistikasi (jami / a‘zo / opt-out / reklama yuborilgan)' })
  leadsStats() {
    return this.leads.stats();
  }

  @Get('leads/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="leads.csv"')
  @ApiOperation({ summary: 'Yig‘ilgan raqamlarni CSV qilib yuklab olish (to‘liq raqam)' })
  async exportLeads(@Res() res: Response): Promise<void> {
    const csv = await this.leads.exportCsv();
    res.send('﻿' + csv); // BOM — Excel kirill/UTF-8 to'g'ri ochishi uchun
  }

  @Post('leads/:id/send-ad')
  @ApiOperation({ summary: 'Leadga reklama SMS yuborish (qo‘lda, cooldown tekshiriladi)' })
  async sendAd(@Param('id') id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new BusinessException('E2001', 'Lead topilmadi');
    return this.leads.maybeSendAd(lead);
  }

  @Post('leads/bulk-ad')
  @ApiOperation({ summary: 'Ommaviy/segment reklama — tanlangan marshrut/mashina leadlariga SMS' })
  bulkAd(
    @Body()
    body: {
      templateId: string;
      limit?: number;
      fromCity?: string;
      toCity?: string;
      carModel?: string;
    },
  ) {
    return this.leads.bulkSendAd(body.templateId, body.limit, {
      fromCity: body.fromCity,
      toCity: body.toCity,
      carModel: body.carModel,
    });
  }

  @Patch('leads/:id/joined-group')
  @ApiOperation({ summary: 'Leadni guruhga a‘zo deb belgilash' })
  setJoinedGroup(@Param('id') id: string, @Body() body: { joined: boolean }) {
    return this.leads.setJoinedGroup(id, body.joined);
  }
}
