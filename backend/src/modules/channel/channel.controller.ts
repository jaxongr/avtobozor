import { Controller, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '@common/decorators/roles.decorator';
import { ChannelService } from './channel.service';

@ApiTags('channel')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN)
@Controller('channel')
export class ChannelController {
  constructor(private readonly channel: ChannelService) {}

  @Post('publish/:listingId')
  @ApiOperation({ summary: 'E‘lonni qo‘lda publish navbatiga qo‘shish' })
  async publish(@Param('listingId') listingId: string) {
    await this.channel.enqueue(listingId);
    return { queued: true };
  }
}
