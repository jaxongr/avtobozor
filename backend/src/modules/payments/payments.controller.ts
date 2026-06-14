import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '@common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';
import {
  CreatePaymentDto,
  QueryPaymentsDto,
  RejectPaymentDto,
  SubmitReceiptDto,
} from './dto/payment.dto';

@ApiTags('payments')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN, Role.OPERATOR)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'To‘lovlar ro‘yxati (cursor pagination)' })
  findAll(@Query() query: QueryPaymentsDto) {
    return this.payments.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: 'E‘lon uchun to‘lov yaratish (karta + narx sozlamalardan)' })
  create(@Body() dto: CreatePaymentDto) {
    return this.payments.create(dto);
  }

  @Patch(':id/receipt')
  @ApiOperation({ summary: 'Chek yuklash → tasdiq kutiladi' })
  submitReceipt(@Param('id') id: string, @Body() dto: SubmitReceiptDto) {
    return this.payments.submitReceipt(id, dto);
  }

  @Patch(':id/confirm')
  @ApiOperation({ summary: 'Admin: to‘lovni tasdiqlash → e‘lon PAID' })
  confirm(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.payments.confirm(id, user.id);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Admin: to‘lovni rad etish' })
  reject(@Param('id') id: string, @Body() dto: RejectPaymentDto, @CurrentUser() user: AuthUser) {
    return this.payments.reject(id, dto.reason, user.id);
  }
}
