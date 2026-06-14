import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { ScraperService } from './scraper.service';
import { CreateSourceDto, UpdateSourceDto } from './dto/scraper.dto';

@ApiTags('scraper')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN)
@Controller('scraper')
export class ScraperController {
  constructor(private readonly scraper: ScraperService) {}

  @Get('sources')
  @ApiOperation({ summary: 'Scrape manbalari' })
  listSources() {
    return this.scraper.listSources();
  }

  @Post('sources')
  @ApiOperation({ summary: 'Ochiq guruh/kanal qo‘shish' })
  createSource(@Body() dto: CreateSourceDto) {
    return this.scraper.createSource(dto);
  }

  @Patch('sources/:id')
  updateSource(@Param('id') id: string, @Body() dto: UpdateSourceDto) {
    return this.scraper.updateSource(id, dto);
  }

  @Delete('sources/:id')
  async deleteSource(@Param('id') id: string) {
    await this.scraper.deleteSource(id);
    return { success: true };
  }

  @Get('review')
  @ApiOperation({ summary: 'Parse review queue (tekshirilmagan e‘lonlar)' })
  reviewQueue() {
    return this.scraper.reviewQueue();
  }

  @Post('run')
  @ApiOperation({ summary: 'Scrapeni qo‘lda ishga tushirish (aktiv sessiya kerak)' })
  run() {
    return this.scraper.runAll();
  }
}
