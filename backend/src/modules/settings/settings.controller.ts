import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';
import { Bot } from 'grammy';
import { Roles } from '@common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '@common/decorators/current-user.decorator';
import { BusinessException } from '@common/errors/business-exception';
import { PrismaService } from '@common/prisma/prisma.service';
import { SettingsService } from './settings.service';
import { FeatureFlagsService } from './feature-flags.service';
import { TelegramSessionService } from './telegram-session.service';
import { SETTING_KEYS, FeatureFlagKey } from './settings.constants';
import {
  ConfirmTelegramCodeDto,
  ConfirmTelegramPasswordDto,
  CreateTelegramSessionDto,
  ToggleFlagDto,
  UpdateSettingDto,
} from './dto/settings.dto';

@ApiTags('settings')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPERADMIN)
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly flags: FeatureFlagsService,
    private readonly sessions: TelegramSessionService,
    private readonly prisma: PrismaService,
  ) {}

  // ── Config (key/value, maxfiy qiymatlar maskirovka) ──
  @Get()
  @ApiOperation({ summary: 'Barcha sozlamalar (maxfiylari maskirovka)' })
  list() {
    return this.settings.list();
  }

  @Patch()
  @ApiOperation({ summary: 'Sozlama o‘rnatish (bot token, karta, SMS va h.k.)' })
  async update(@Body() dto: UpdateSettingDto, @CurrentUser() user: AuthUser) {
    await this.settings.setValue(dto.key, dto.value);
    await this.audit(user.id, 'config.update', 'setting', dto.key);
    return { success: true };
  }

  @Post('telegram/test-bot')
  @ApiOperation({ summary: 'Saqlangan bot tokenni tekshirish (getMe)' })
  async testBot() {
    const token = await this.settings.getValue(SETTING_KEYS.TELEGRAM_BOT_TOKEN);
    if (!token) {
      throw new BusinessException('E4301', 'Bot token sozlanmagan');
    }
    try {
      const bot = new Bot(token);
      const me = await bot.api.getMe();
      return { ok: true, bot: { id: me.id, username: me.username, firstName: me.first_name } };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new BusinessException('E4302', `Bot token yaroqsiz: ${message}`);
    }
  }

  // ── Kill-switch / feature flags ──
  @Get('flags')
  @ApiOperation({ summary: 'Kill-switch holatlari' })
  listFlags() {
    return this.flags.list();
  }

  @Patch('flags')
  @ApiOperation({ summary: 'Kill-switch yoqish/o‘chirish' })
  async toggleFlag(@Body() dto: ToggleFlagDto, @CurrentUser() user: AuthUser) {
    await this.flags.set(dto.key as FeatureFlagKey, dto.enabled);
    await this.audit(user.id, 'killswitch.toggle', 'flag', dto.key, { enabled: dto.enabled });
    return { success: true };
  }

  // ── Telegram MTProto sessiyalar (scraper uchun) ──
  @Get('telegram/sessions')
  @ApiOperation({ summary: 'Telegram sessiyalar ro‘yxati' })
  listSessions() {
    return this.sessions.list();
  }

  @Post('telegram/sessions')
  @ApiOperation({ summary: 'Yangi sessiya: telefonga kod yuboradi' })
  async startSession(@Body() dto: CreateTelegramSessionDto, @CurrentUser() user: AuthUser) {
    const view = await this.sessions.start(dto.label, dto.phone, dto.purpose);
    await this.audit(user.id, 'telegram.session.start', 'telegramSession', view.id);
    return view;
  }

  @Post('telegram/sessions/:id/confirm-code')
  @ApiOperation({ summary: 'Kodni tasdiqlash' })
  confirmCode(@Param('id') id: string, @Body() dto: ConfirmTelegramCodeDto) {
    return this.sessions.confirmCode(id, dto.code);
  }

  @Post('telegram/sessions/:id/confirm-password')
  @ApiOperation({ summary: '2FA parolini tasdiqlash' })
  confirmPassword(@Param('id') id: string, @Body() dto: ConfirmTelegramPasswordDto) {
    return this.sessions.confirmPassword(id, dto.password);
  }

  @Patch('telegram/sessions/:id/active')
  @ApiOperation({ summary: 'Sessiyani aktiv/nofaol qilish' })
  setActive(@Param('id') id: string, @Body() body: { active: boolean }) {
    return this.sessions.setActive(id, body.active);
  }

  @Get('telegram/sessions/:id/dialogs')
  @ApiOperation({ summary: 'Sessiyaga ulangan guruh/kanallar ro‘yxati' })
  listDialogs(@Param('id') id: string) {
    return this.sessions.listDialogs(id);
  }

  @Delete('telegram/sessions/:id')
  @ApiOperation({ summary: 'Sessiyani o‘chirish' })
  async removeSession(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    await this.sessions.remove(id);
    await this.audit(user.id, 'telegram.session.remove', 'telegramSession', id);
    return { success: true };
  }

  private audit(
    actorId: string,
    action: string,
    entity: string,
    entityId: string,
    meta?: Record<string, unknown>,
  ) {
    return this.prisma.auditLog.create({
      data: { actorId, action, entity, entityId, meta: meta as Prisma.InputJsonValue | undefined },
    });
  }
}
