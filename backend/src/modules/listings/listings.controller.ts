import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '@common/decorators/current-user.decorator';
import { ListingsService } from './listings.service';
import {
  CreateListingDto,
  QueryListingsDto,
  RejectListingDto,
  UpdateListingDto,
} from './dto/listing.dto';

@ApiTags('listings')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN, Role.OPERATOR)
@Controller('listings')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get()
  @ApiOperation({ summary: 'E‘lonlar ro‘yxati (cursor pagination + filtr)' })
  findAll(@Query() query: QueryListingsDto) {
    return this.listings.findAll(query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Holat bo‘yicha statistika' })
  stats() {
    return this.listings.stats();
  }

  @Get('price-analytics')
  @ApiOperation({ summary: 'Model bo‘yicha o‘rtacha/min/max bozor narxi (USD)' })
  priceAnalytics() {
    return this.listings.priceAnalytics();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Bitta e‘lon' })
  findOne(@Param('id') id: string) {
    return this.listings.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'E‘lon yaratish (admin)' })
  create(@Body() dto: CreateListingDto, @CurrentUser() user: AuthUser) {
    return this.listings.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'E‘lon tahrirlash' })
  update(@Param('id') id: string, @Body() dto: UpdateListingDto) {
    return this.listings.update(id, dto);
  }

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Moderatsiya: tasdiqlash' })
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.listings.approve(id, user.id);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Moderatsiya: rad etish' })
  reject(@Param('id') id: string, @Body() dto: RejectListingDto, @CurrentUser() user: AuthUser) {
    return this.listings.reject(id, dto.reason, user.id);
  }
}
