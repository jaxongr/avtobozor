export interface ConfigField {
  key: string;
  label: string;
  placeholder: string;
  secret?: boolean;
  help?: string;
}

export interface ConfigGroup {
  category: string;
  title: string;
  fields: ConfigField[];
}

export const CONFIG_GROUPS: ConfigGroup[] = [
  {
    category: 'telegram',
    title: 'Telegram',
    fields: [
      {
        key: 'telegram.botToken',
        label: 'Bot Token',
        placeholder: '1234567890:AA...',
        secret: true,
        help: 'BotFather’dan olingan token. Saqlangach "Botni tekshirish" bilan sinab ko‘ring.',
      },
      { key: 'telegram.channelId', label: 'Kanal ID', placeholder: '@autobazar yoki -100...' },
      { key: 'telegram.apiId', label: 'API ID', placeholder: '1234567' },
      { key: 'telegram.apiHash', label: 'API Hash', placeholder: 'abcdef...', secret: true },
    ],
  },
  {
    category: 'proxy',
    title: 'Telegram Proxy (bloklansa)',
    fields: [
      {
        key: 'telegram.proxyEnabled',
        label: 'Proxy yoqilgan',
        placeholder: 'true yoki false',
        help: 'Telegram bloklansa monitoring uzilmasligi uchun. "true" deb yozing.',
      },
      { key: 'telegram.proxyType', label: 'Turi', placeholder: 'mtproxy yoki socks5' },
      { key: 'telegram.proxyHost', label: 'Host (IP)', placeholder: '1.2.3.4' },
      { key: 'telegram.proxyPort', label: 'Port', placeholder: '443' },
      { key: 'telegram.proxySecret', label: 'Secret / parol', placeholder: 'ee...', secret: true },
    ],
  },
  {
    category: 'payment',
    title: 'To‘lov (karta-kartaga)',
    fields: [
      {
        key: 'payment.cardNumber',
        label: 'Karta raqami',
        placeholder: '8600 1234 5678 9012',
        help: 'Foydalanuvchilar shu kartaga o‘tkazma qiladi.',
      },
      { key: 'payment.cardHolder', label: 'Karta egasi', placeholder: 'ISM FAMILIYA' },
      { key: 'payment.listingPrice', label: 'E‘lon narxi (so‘m)', placeholder: '20000' },
    ],
  },
  {
    category: 'sms',
    title: 'SMS Gateway (o‘z gateway)',
    fields: [
      { key: 'sms.gatewayUrl', label: 'Gateway URL', placeholder: 'https://...' },
      { key: 'sms.login', label: 'Login', placeholder: 'login' },
      { key: 'sms.password', label: 'Parol', placeholder: '••••••', secret: true },
      { key: 'sms.sender', label: 'Sender ID', placeholder: 'AUTOBAZAR' },
    ],
  },
];
