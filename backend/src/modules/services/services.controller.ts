import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '@common/decorators/current-user.decorator';
import { ServiceTypesService } from './service-types.service';
import { ServiceClientsService } from './service-clients.service';
import {
  CreateServiceClientDto,
  CreateServiceTypeDto,
  QueryClientsDto,
  UpdateServiceClientDto,
  UpdateServiceTypeDto,
} from './dto/services.dto';

@ApiTags('services')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN, Role.OPERATOR)
@Controller('services')
export class ServicesController {
  constructor(
    private readonly types: ServiceTypesService,
    private readonly clients: ServiceClientsService,
  ) {}

  // ── Xizmat turlari ──
  @Get('types')
  @ApiOperation({ summary: 'Xizmat turlari (sug‘urta, ishonchnoma...)' })
  listTypes() {
    return this.types.list();
  }

  @Post('types')
  createType(@Body() dto: CreateServiceTypeDto) {
    return this.types.create(dto);
  }

  @Patch('types/:id')
  updateType(@Param('id') id: string, @Body() dto: UpdateServiceTypeDto) {
    return this.types.update(id, dto);
  }

  @Delete('types/:id')
  async removeType(@Param('id') id: string) {
    await this.types.remove(id);
    return { success: true };
  }

  // ── Mijozlar ──
  @Get('clients')
  @ApiOperation({ summary: 'Mijozlar (filtr: status, tugashiga N kun)' })
  listClients(@Query() query: QueryClientsDto) {
    return this.clients.list(query);
  }

  @Get('clients/stats')
  @ApiOperation({ summary: 'Mijoz statistikasi (aktiv/tugayotgan/tugagan)' })
  clientStats() {
    return this.clients.stats();
  }

  @Post('clients')
  @ApiOperation({ summary: 'Yangi mijoz kiritish (telefon shifrlanadi)' })
  createClient(@Body() dto: CreateServiceClientDto, @CurrentUser() user: AuthUser) {
    return this.clients.create(dto, user.id);
  }

  @Patch('clients/:id')
  updateClient(@Param('id') id: string, @Body() dto: UpdateServiceClientDto) {
    return this.clients.update(id, dto);
  }

  @Post('clients/:id/renew')
  @ApiOperation({ summary: 'Xizmat muddatini uzaytirish' })
  renewClient(@Param('id') id: string, @Body() body: { days?: number }) {
    return this.clients.renew(id, body.days);
  }

  @Delete('clients/:id')
  async removeClient(@Param('id') id: string) {
    await this.clients.remove(id);
    return { success: true };
  }
}
