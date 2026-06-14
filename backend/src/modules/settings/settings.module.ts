import { Global, Module } from '@nestjs/common';
import { CryptoService } from '@common/crypto/crypto.service';
import { SettingsService } from './settings.service';
import { FeatureFlagsService } from './feature-flags.service';
import { TelegramSessionService } from './telegram-session.service';
import { TelegramApiService } from './telegram-api.service';
import { SettingsController } from './settings.controller';

@Global()
@Module({
  controllers: [SettingsController],
  providers: [
    CryptoService,
    SettingsService,
    FeatureFlagsService,
    TelegramSessionService,
    TelegramApiService,
  ],
  exports: [
    CryptoService,
    SettingsService,
    FeatureFlagsService,
    TelegramSessionService,
    TelegramApiService,
  ],
})
export class SettingsModule {}
