import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

// ── ServiceType ──
export class CreateServiceTypeDto {
  @ApiProperty({ example: "Avto sug'urta (OSAGO)" })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'osago' })
  @IsString()
  slug!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ default: 365 })
  @IsOptional()
  @IsInt()
  @Min(1)
  defaultDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  price?: number;

  @ApiPropertyOptional({ type: [Number], example: [7, 3, 1] })
  @IsOptional()
  @IsArray()
  reminderDays?: number[];

  @ApiPropertyOptional({ description: 'SMS matn: {name},{service},{days},{date}' })
  @IsOptional()
  @IsString()
  smsTemplate?: string;
}

export class UpdateServiceTypeDto extends PartialType(CreateServiceTypeDto) {
  @ApiPropertyOptional()
  @IsOptional()
  active?: boolean;
}

// ── ServiceClient ──
export class CreateServiceClientDto {
  @ApiProperty()
  @IsString()
  serviceTypeId!: string;

  @ApiProperty({ example: 'Aliyev Vali' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: '+998901234567' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ example: 'Chevrolet Cobalt 2021' })
  @IsOptional()
  @IsString()
  carInfo?: string;

  @ApiPropertyOptional({ example: '01A123BC' })
  @IsOptional()
  @IsString()
  plateNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  amount?: number;

  @ApiPropertyOptional({ description: 'Boshlanish (ISO). Default: bugun' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Tugash (ISO). Berilmasa defaultDays asosida' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateServiceClientDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class QueryClientsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  serviceTypeId?: string;

  @ApiPropertyOptional({ description: 'Tugashiga shu kun qolganlar' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  expiringInDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;
}
