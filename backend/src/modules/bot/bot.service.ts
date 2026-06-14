import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Bot, Context, Keyboard } from 'grammy';
import { ListingSource } from '@prisma/client';
import { EVENTS, ConfigUpdatedEvent } from '@common/events/events';
import { CryptoService } from '@common/crypto/crypto.service';
import { LeadsService } from '../monitoring/leads.service';
import { SettingsService } from '../settings/settings.service';
import { FeatureFlagsService } from '../settings/feature-flags.service';
import { SETTING_KEYS, FEATURE_FLAGS } from '../settings/settings.constants';
import { UsersService } from '../users/users.service';
import { ListingsService } from '../listings/listings.service';
import { PaymentsService } from '../payments/payments.service';
import { BotFsm, FsmStep } from './bot.fsm';
import { backToMenu, cancelKeyboard, mainMenu, paidKeyboard } from './bot.keyboards';

const WELCOME = `🚗 <b>AUTOBAZAR</b>ga xush kelibsiz!

Bu yerda avtomobilingizni soting yoki kerakli mashinani toping.

Quyidagilardan birini tanlang:`;

const STEP_PROMPTS: Record<Exclude<FsmStep, 'search'>, string> = {
  make: 'Avtomobil <b>markasi</b>ni kiriting (masalan: Chevrolet):',
  model: 'Avtomobil <b>modeli</b>ni kiriting (masalan: Cobalt):',
  year: 'Ishlab chiqarilgan <b>yili</b> (masalan: 2021):',
  price: 'Sotuv <b>narxi</b> (USD, masalan: 12500):',
  region: 'Joylashgan <b>hudud</b> (masalan: Toshkent):',
  phone: '<b>Telefon raqamingiz</b> (masalan: +998901234567):',
};

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);
  private bot: Bot | null = null;
  private runningToken: string | null = null;

  constructor(
    private readonly settings: SettingsService,
    private readonly flags: FeatureFlagsService,
    private readonly users: UsersService,
    private readonly listings: ListingsService,
    private readonly payments: PaymentsService,
    private readonly leads: LeadsService,
    private readonly crypto: CryptoService,
    private readonly fsm: BotFsm,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.launch().catch((err) => {
      this.logger.warn(`Bot ishga tushmadi: ${err instanceof Error ? err.message : err}`);
    });
  }

  /** Dashboarddagi token bilan botni ishga tushiradi (token o'zgarsa qayta chaqiriladi). */
  async launch(): Promise<{ started: boolean; reason?: string }> {
    const enabled = await this.flags.isEnabled(FEATURE_FLAGS.BOT);
    if (!enabled) {
      return { started: false, reason: 'Bot kill-switch OFF' };
    }
    const token = await this.settings.getValue(SETTING_KEYS.TELEGRAM_BOT_TOKEN);
    if (!token) {
      return { started: false, reason: 'Bot token sozlanmagan' };
    }
    if (this.bot && this.runningToken === token) {
      return { started: true };
    }
    await this.stop();

    const bot = new Bot(token);
    this.registerHandlers(bot);
    await bot.init();
    void bot.start({ drop_pending_updates: true, onStart: (me) => this.logger.log(`Bot ishga tushdi: @${me.username}`) });
    this.bot = bot;
    this.runningToken = token;
    return { started: true };
  }

  async stop(): Promise<void> {
    if (this.bot) {
      await this.bot.stop().catch(() => undefined);
      this.bot = null;
      this.runningToken = null;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }

  /** Dashboarddan bot token saqlansa — botni avtomatik (qayta) ishga tushiramiz. */
  @OnEvent(EVENTS.CONFIG_UPDATED)
  async onConfigUpdated(payload: ConfigUpdatedEvent): Promise<void> {
    if (payload.key === SETTING_KEYS.TELEGRAM_BOT_TOKEN) {
      const result = await this.launch().catch((err) => ({
        started: false,
        reason: err instanceof Error ? err.message : String(err),
      }));
      this.logger.log(`Bot token yangilandi → launch: ${JSON.stringify(result)}`);
    }
  }

  // ─────────────────────────────────────────────────────────────
  private registerHandlers(bot: Bot): void {
    bot.command('start', async (ctx) => {
      await this.ensureUser(ctx);
      await this.fsm.clear(this.tgId(ctx));
      await ctx.reply(WELCOME, { parse_mode: 'HTML', reply_markup: mainMenu() });
      // Raqam ulashish — a'zo bo'lsa reklama SMS yuborilmaydi
      await ctx.reply('📱 Raqamingizni ulashing — foydali takliflardan birinchi bo‘lib xabardor bo‘ling:', {
        reply_markup: {
          keyboard: new Keyboard().requestContact('📱 Raqamni ulashish').oneTime().build(),
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    });

    // Kontakt — a'zo belgilash + telefon bog'lash + mashina avto-preview
    bot.on('message:contact', async (ctx) => {
      const phone = ctx.message.contact.phone_number;
      const normalized = phone.startsWith('+') ? phone : `+${phone}`;
      const telegramId = this.tgId(ctx);

      await this.leads.markJoinedBot(normalized).catch(() => undefined);
      await this.users
        .attachPhone(telegramId, this.crypto.encrypt(normalized), this.crypto.hash(normalized))
        .catch(() => undefined);

      // Avto-preview: bazadan mashina ma'lumotini topib ko'rsatamiz
      const info = await this.leads.findByPhone(normalized).catch(() => null);
      if (info && (info.carModel || info.ridePostCount > 0)) {
        const lines = ['✅ Rahmat! Sizning ma‘lumotlaringiz topildi:\n'];
        if (info.carModel) lines.push(`🚗 Mashinangiz: <b>${info.carModel}</b>`);
        if (info.lastFromCity && info.lastToCity) {
          lines.push(`🛣 Oxirgi yo‘nalish: ${info.lastFromCity} → ${info.lastToCity}`);
        }
        lines.push(`\nMenyudan foydalaning:`);
        await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: mainMenu() });
      } else {
        await ctx.reply('✅ Rahmat! Endi menyudan foydalaning.', { reply_markup: mainMenu() });
      }
    });

    bot.callbackQuery('menu', async (ctx) => {
      await this.fsm.clear(this.tgId(ctx));
      await ctx.answerCallbackQuery();
      await ctx.reply(WELCOME, { parse_mode: 'HTML', reply_markup: mainMenu() });
    });

    bot.callbackQuery('cancel', async (ctx) => {
      await this.fsm.clear(this.tgId(ctx));
      await ctx.answerCallbackQuery('Bekor qilindi');
      await ctx.reply('Bekor qilindi.', { reply_markup: mainMenu() });
    });

    bot.callbackQuery('help', async (ctx) => {
      await ctx.answerCallbackQuery();
      await ctx.reply(
        'ℹ️ <b>Yordam</b>\n\n📝 E‘lon berish — avtomobilingizni soting\n🚗 Mening e‘lonlarim — holatini ko‘ring\n🔍 Qidiruv — mashina toping\n\nSavollar: @autobazar_support',
        { parse_mode: 'HTML', reply_markup: backToMenu() },
      );
    });

    bot.callbackQuery('create', async (ctx) => {
      await this.ensureUser(ctx);
      await this.fsm.set(this.tgId(ctx), { step: 'make', data: {} });
      await ctx.answerCallbackQuery();
      await ctx.reply(STEP_PROMPTS.make, { parse_mode: 'HTML', reply_markup: cancelKeyboard() });
    });

    bot.callbackQuery('my', async (ctx) => {
      await ctx.answerCallbackQuery();
      await this.showMyListings(ctx);
    });

    bot.callbackQuery('search', async (ctx) => {
      await this.fsm.set(this.tgId(ctx), { step: 'search', data: {} });
      await ctx.answerCallbackQuery();
      await ctx.reply('🔍 Qidiruv so‘zini kiriting (masalan: Cobalt yoki Nexia):', {
        reply_markup: cancelKeyboard(),
      });
    });

    bot.callbackQuery(/^paid:(.+)$/, async (ctx) => {
      const paymentId = ctx.match[1];
      await this.payments.claimTransfer(paymentId, `Bot user ${this.tgId(ctx)}`).catch(() => undefined);
      await ctx.answerCallbackQuery('Qabul qilindi');
      await ctx.reply(
        '✅ Rahmat! To‘lovingiz <b>tekshirilmoqda</b>. Tasdiqlangach e‘loningiz kanalga chiqadi.',
        { parse_mode: 'HTML', reply_markup: backToMenu() },
      );
    });

    bot.on('message:text', async (ctx) => this.handleText(ctx));
  }

  private async handleText(ctx: Context): Promise<void> {
    const telegramId = this.tgId(ctx);
    const state = await this.fsm.get(telegramId);
    if (!state) {
      await ctx.reply('Iltimos, menyudan tanlang:', { reply_markup: mainMenu() });
      return;
    }
    const text = ctx.message?.text?.trim() ?? '';

    if (state.step === 'search') {
      await this.fsm.clear(telegramId);
      await this.runSearch(ctx, text);
      return;
    }
    await this.advanceCreate(ctx, telegramId, state.step, text);
  }

  private async advanceCreate(
    ctx: Context,
    telegramId: string,
    step: FsmStep,
    text: string,
  ): Promise<void> {
    const state = (await this.fsm.get(telegramId))!;
    const order: Exclude<FsmStep, 'search'>[] = ['make', 'model', 'year', 'price', 'region', 'phone'];

    // Validatsiya
    if (step === 'year') {
      const y = parseInt(text, 10);
      if (Number.isNaN(y) || y < 1950 || y > 2100) {
        await ctx.reply('❌ To‘g‘ri yil kiriting (masalan: 2021):', { reply_markup: cancelKeyboard() });
        return;
      }
      state.data.year = y;
    } else if (step === 'price') {
      const p = parseFloat(text.replace(/[^0-9.]/g, ''));
      if (Number.isNaN(p) || p <= 0) {
        await ctx.reply('❌ To‘g‘ri narx kiriting (masalan: 12500):', { reply_markup: cancelKeyboard() });
        return;
      }
      state.data.price = p;
    } else {
      state.data[step] = text;
    }

    const idx = order.indexOf(step as Exclude<FsmStep, 'search'>);
    const next = order[idx + 1];
    if (next) {
      state.step = next;
      await this.fsm.set(telegramId, state);
      await ctx.reply(STEP_PROMPTS[next], { parse_mode: 'HTML', reply_markup: cancelKeyboard() });
      return;
    }

    // Yakun — listing + payment yaratish
    await this.finishCreate(ctx, telegramId, state.data);
  }

  private async finishCreate(
    ctx: Context,
    telegramId: string,
    data: Record<string, string | number>,
  ): Promise<void> {
    await this.fsm.clear(telegramId);
    const user = await this.ensureUser(ctx);
    const listing = await this.listings.create(
      {
        make: String(data.make),
        model: String(data.model),
        year: Number(data.year),
        price: Number(data.price),
        currency: 'USD',
        region: String(data.region),
        contactPhone: String(data.phone),
      },
      user.id,
      ListingSource.BOT,
    );

    try {
      const payment = await this.payments.create({ listingId: listing.id });
      const card = await this.settings.getValue(SETTING_KEYS.PAYMENT_CARD_NUMBER);
      const holder = await this.settings.getValue(SETTING_KEYS.PAYMENT_CARD_HOLDER);
      const amount = Number(payment.amount).toLocaleString('ru-RU');
      await ctx.reply(
        `✅ E‘lon tayyor!\n\n💳 <b>To‘lov uchun:</b>\nKarta: <code>${card}</code>${
          holder ? `\nEga: ${holder}` : ''
        }\nSumma: <b>${amount} so‘m</b>\n\nO‘tkazma qilgach <b>“To‘ladim”</b> tugmasini bosing.`,
        { parse_mode: 'HTML', reply_markup: paidKeyboard(payment.id) },
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await ctx.reply(`E‘lon saqlandi, lekin to‘lov yaratilmadi: ${msg}`, { reply_markup: backToMenu() });
    }
  }

  private async showMyListings(ctx: Context): Promise<void> {
    const user = await this.ensureUser(ctx);
    const list = await this.listings.findByUser(user.id);
    if (list.length === 0) {
      await ctx.reply('Sizda hali e‘lon yo‘q.', { reply_markup: mainMenu() });
      return;
    }
    const lines = list.map((l) => {
      const title = [l.make, l.model, l.year].filter(Boolean).join(' ');
      return `• ${title} — ${l.price ? Number(l.price).toLocaleString('ru-RU') : '—'} ${l.currency} [${l.status}]`;
    });
    await ctx.reply(`🚗 <b>Mening e‘lonlarim:</b>\n\n${lines.join('\n')}`, {
      parse_mode: 'HTML',
      reply_markup: backToMenu(),
    });
  }

  private async runSearch(ctx: Context, query: string): Promise<void> {
    const res = await this.listings.findAll({ q: query, status: 'PUBLISHED', limit: 5, direction: 'next' });
    if (res.items.length === 0) {
      await ctx.reply('Hech narsa topilmadi.', { reply_markup: mainMenu() });
      return;
    }
    const lines = res.items.map((l) => {
      const title = [l.make, l.model, l.year].filter(Boolean).join(' ');
      return `• <b>${title}</b> — ${l.price ? Number(l.price).toLocaleString('ru-RU') : '—'} ${l.currency} (${l.region ?? '—'})`;
    });
    await ctx.reply(`🔍 <b>Natijalar:</b>\n\n${lines.join('\n')}`, {
      parse_mode: 'HTML',
      reply_markup: backToMenu(),
    });
  }

  private async ensureUser(ctx: Context) {
    const from = ctx.from;
    const name = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || from?.username;
    return this.users.upsertTelegram(String(from?.id), name);
  }

  private tgId(ctx: Context): string {
    return String(ctx.from?.id);
  }
}
