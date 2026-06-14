import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** Cursor-based pagination (offset TAQIQ). */
export class PaginationDto {
  @ApiPropertyOptional({ description: 'Oxirgi element id (cursor)' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => parseInt(value as string, 10))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ enum: ['next', 'prev'], default: 'next' })
  @IsOptional()
  @IsIn(['next', 'prev'])
  direction: 'next' | 'prev' = 'next';
}

export interface CursorPage<T> {
  items: T[];
  meta: { cursor?: string; hasNext: boolean; total?: number };
}
