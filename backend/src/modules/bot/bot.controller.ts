import { Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { BotService } from './bot.service';

@ApiTags('bot')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN)
@Controller('bot')
export class BotController {
  constructor(private readonly bot: BotService) {}

  @Post('restart')
  @ApiOperation({ summary: 'Botni joriy token bilan qayta ishga tushirish' })
  restart() {
    return this.bot.launch();
  }
}
