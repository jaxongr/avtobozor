/** Dashboarddan boshqariladigan config kalitlari. */
export const SETTING_KEYS = {
  TELEGRAM_BOT_TOKEN: 'telegram.botToken',
  TELEGRAM_CHANNEL_ID: 'telegram.channelId',
  TELEGRAM_API_ID: 'telegram.apiId',
  TELEGRAM_API_HASH: 'telegram.apiHash',
  PAYMENT_CARD_NUMBER: 'payment.cardNumber',
  PAYMENT_CARD_HOLDER: 'payment.cardHolder',
  PAYMENT_LISTING_PRICE: 'payment.listingPrice',
  SMS_GATEWAY_URL: 'sms.gatewayUrl',
  SMS_LOGIN: 'sms.login',
  SMS_PASSWORD: 'sms.password',
  SMS_SENDER: 'sms.sender',
  // Taksi-lead reklama kampaniyasi
  AD_TEMPLATE_ID: 'ad.templateId', // qaysi SMS shabloni reklama sifatida yuboriladi
  AD_COOLDOWN_DAYS: 'ad.cooldownDays', // bir raqamga necha kunda bir marta (default 2)
  // Telegram MTProxy (monitoring barqarorligi — Telegram bloklansa)
  TG_PROXY_ENABLED: 'telegram.proxyEnabled', // 'true' | 'false'
  TG_PROXY_TYPE: 'telegram.proxyType', // 'mtproxy' | 'socks5'
  TG_PROXY_HOST: 'telegram.proxyHost',
  TG_PROXY_PORT: 'telegram.proxyPort',
  TG_PROXY_SECRET: 'telegram.proxySecret', // MTProxy secret yoki socks5 parol
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

/** Shifrlanishi shart bo'lgan (maxfiy) kalitlar. */
export const ENCRYPTED_KEYS: ReadonlySet<string> = new Set<string>([
  SETTING_KEYS.TELEGRAM_BOT_TOKEN,
  SETTING_KEYS.TELEGRAM_API_HASH,
  SETTING_KEYS.SMS_PASSWORD,
]);

/** Kategoriya mapping (dashboard guruhlash uchun). */
export const KEY_CATEGORY: Record<string, string> = {
  [SETTING_KEYS.TELEGRAM_BOT_TOKEN]: 'telegram',
  [SETTING_KEYS.TELEGRAM_CHANNEL_ID]: 'telegram',
  [SETTING_KEYS.TELEGRAM_API_ID]: 'telegram',
  [SETTING_KEYS.TELEGRAM_API_HASH]: 'telegram',
  [SETTING_KEYS.PAYMENT_CARD_NUMBER]: 'payment',
  [SETTING_KEYS.PAYMENT_CARD_HOLDER]: 'payment',
  [SETTING_KEYS.PAYMENT_LISTING_PRICE]: 'payment',
  [SETTING_KEYS.SMS_GATEWAY_URL]: 'sms',
  [SETTING_KEYS.SMS_LOGIN]: 'sms',
  [SETTING_KEYS.SMS_PASSWORD]: 'sms',
  [SETTING_KEYS.SMS_SENDER]: 'sms',
  [SETTING_KEYS.AD_TEMPLATE_ID]: 'ad',
  [SETTING_KEYS.AD_COOLDOWN_DAYS]: 'ad',
  [SETTING_KEYS.TG_PROXY_ENABLED]: 'telegram',
  [SETTING_KEYS.TG_PROXY_TYPE]: 'telegram',
  [SETTING_KEYS.TG_PROXY_HOST]: 'telegram',
  [SETTING_KEYS.TG_PROXY_PORT]: 'telegram',
  [SETTING_KEYS.TG_PROXY_SECRET]: 'telegram',
};

/** Kill-switch / feature flag kalitlari. */
export const FEATURE_FLAGS = {
  SCRAPER: 'scraper.enabled',
  SMS: 'sms.enabled',
  GROWTH: 'growth.enabled',
  PUBLISH: 'publish.enabled',
  BOT: 'bot.enabled',
} as const;

export type FeatureFlagKey = (typeof FEATURE_FLAGS)[keyof typeof FEATURE_FLAGS];
