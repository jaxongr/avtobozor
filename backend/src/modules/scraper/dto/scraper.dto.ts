import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { ScrapeSourcePurpose, ScrapeSourceType } from '@prisma/client';

export class CreateSourceDto {
  @ApiProperty({ enum: ScrapeSourceType })
  @IsEnum(ScrapeSourceType)
  type!: ScrapeSourceType;

  @ApiPropertyOptional({ enum: ScrapeSourcePurpose, default: ScrapeSourcePurpose.CAR_SALE })
  @IsOptional()
  @IsEnum(ScrapeSourcePurpose)
  purpose?: ScrapeSourcePurpose;

  @ApiProperty({ example: '@taksi_toshkent', description: 'Ochiq guruh/kanal username yoki id' })
  @IsString()
  ref!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;
}

export class UpdateSourceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  lastSeenMsgId?: number;
}
