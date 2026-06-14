import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { PaymentStatus } from '@prisma/client';
import { PaginationDto } from '@common/dto/pagination.dto';

export class CreatePaymentDto {
  @ApiProperty({ description: 'To‘lov qilinadigan e‘lon id' })
  @IsString()
  listingId!: string;
}

export class SubmitReceiptDto {
  @ApiProperty({ description: 'Chek/skrinshot URL' })
  @IsString()
  receiptUrl!: string;

  @ApiPropertyOptional({ description: 'Yuboruvchi kartaning oxirgi 4 raqami' })
  @IsOptional()
  @IsString()
  @Length(4, 4)
  senderCardLast4?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payerNote?: string;
}

export class RejectPaymentDto {
  @ApiProperty()
  @IsString()
  reason!: string;
}

export class QueryPaymentsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;
}
