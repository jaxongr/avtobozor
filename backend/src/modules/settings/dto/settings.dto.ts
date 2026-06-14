import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { TelegramSessionPurpose } from '@prisma/client';

export class UpdateSettingDto {
  @ApiProperty({ example: 'payment.cardNumber' })
  @IsString()
  key!: string;

  @ApiProperty({ example: '8600 1234 5678 9012' })
  @IsString()
  value!: string;
}

export class ToggleFlagDto {
  @ApiProperty({ example: 'scraper.enabled' })
  @IsString()
  key!: string;

  @ApiProperty({ example: false })
  @IsBoolean()
  enabled!: boolean;
}

export class CreateTelegramSessionDto {
  @ApiProperty({ example: 'Taksi monitoring akkaunt' })
  @IsString()
  label!: string;

  @ApiProperty({ example: '+998901234567' })
  @IsString()
  @MinLength(9)
  phone!: string;

  @ApiPropertyOptional({ enum: TelegramSessionPurpose, default: TelegramSessionPurpose.GENERAL })
  @IsOptional()
  @IsEnum(TelegramSessionPurpose)
  purpose?: TelegramSessionPurpose;
}

export class ConfirmTelegramCodeDto {
  @ApiProperty({ example: '12345' })
  @IsString()
  code!: string;
}

export class ConfirmTelegramPasswordDto {
  @ApiProperty({ example: 'cloud-password', description: '2FA paroli (agar yoqilgan bo‘lsa)' })
  @IsString()
  password!: string;
}
