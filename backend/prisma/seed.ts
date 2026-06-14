import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createCipheriv, createHash, randomBytes } from 'crypto';

// ── .env ni qo'lda yuklash (ts-node to'g'ridan-to'g'ri chaqirilganda) ──
function loadEnv(): void {
  const path = join(__dirname, '..', '.env');
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function encKey(): Buffer {
  const hex = process.env.CONFIG_ENC_KEY ?? '';
  return hex.length === 64 ? Buffer.from(hex, 'hex') : createHash('sha256').update(hex).digest();
}

function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encKey(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64'), tag.toString('base64'), data.toString('base64')].join('.');
}

loadEnv();
const prisma = new PrismaClient();

async function setIfAbsent(
  key: string,
  value: string | undefined,
  opts: { encrypted: boolean; category: string },
): Promise<void> {
  if (!value) return;
  const existing = await prisma.setting.findUnique({ where: { key } });
  if (existing) return;
  await prisma.setting.create({
    data: {
      key,
      value: opts.encrypted ? encrypt(value) : value,
      encrypted: opts.encrypted,
      category: opts.category,
    },
  });
  console.log(`  ✓ setting bootstrap: ${key}`);
}

async function main(): Promise<void> {
  console.log('AUTOBAZAR seed boshlandi...');

  // 1) Superadmin
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@autobazar.uz';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!';
  const existing = await prisma.user.findFirst({ where: { email } });
  if (!existing) {
    const hash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: { email, password: hash, name: 'Super Admin', role: Role.SUPERADMIN },
    });
    console.log(`  ✓ superadmin yaratildi: ${email}`);
  } else {
    console.log(`  • superadmin mavjud: ${email}`);
  }

  // 2) Telegram api_id / api_hash bootstrap (bot token EMAS — u dashboarddan)
  await setIfAbsent('telegram.apiId', process.env.TELEGRAM_API_ID, {
    encrypted: false,
    category: 'telegram',
  });
  await setIfAbsent('telegram.apiHash', process.env.TELEGRAM_API_HASH, {
    encrypted: true,
    category: 'telegram',
  });
  await setIfAbsent('telegram.channelId', process.env.TELEGRAM_CHANNEL_ID, {
    encrypted: false,
    category: 'telegram',
  });
  await setIfAbsent('payment.cardNumber', process.env.PAYMENT_CARD_NUMBER, {
    encrypted: false,
    category: 'payment',
  });
  await setIfAbsent('payment.cardHolder', process.env.PAYMENT_CARD_HOLDER, {
    encrypted: false,
    category: 'payment',
  });

  // 3) Default feature flaglar (kill-switch) — yoqilgan holda
  for (const key of [
    'scraper.enabled',
    'sms.enabled',
    'growth.enabled',
    'publish.enabled',
    'bot.enabled',
  ]) {
    await prisma.featureFlag.upsert({
      where: { key },
      update: {},
      create: { key, enabled: true },
    });
  }
  console.log('  ✓ feature flaglar tayyor');

  // 4) Namuna xizmat turlari (online xizmatlar CRM)
  const serviceTypes = [
    { name: 'Avto sug‘urta (OSAGO)', slug: 'osago', defaultDays: 365, reminderDays: [14, 7, 3, 1], smsTemplate: 'Hurmatli {name}! OSAGO sug‘urtangiz {days} kundan so‘ng ({date}) tugaydi. Yangilash uchun bog‘laning.' },
    { name: 'Ishonchnoma', slug: 'ishonchnoma', defaultDays: 365, reminderDays: [7, 3, 1] },
    { name: 'Tanirovka ruxsatnoma', slug: 'tanirovka', defaultDays: 365, reminderDays: [7, 3, 1] },
    { name: 'Tex ko‘rik', slug: 'texkorik', defaultDays: 365, reminderDays: [14, 7, 1] },
  ];
  for (const st of serviceTypes) {
    const exists = await prisma.serviceType.findUnique({ where: { slug: st.slug } });
    if (!exists) {
      await prisma.serviceType.create({
        data: {
          name: st.name,
          slug: st.slug,
          defaultDays: st.defaultDays,
          reminderDays: st.reminderDays,
          smsTemplate: st.smsTemplate,
        },
      });
      console.log(`  ✓ xizmat turi: ${st.name}`);
    }
  }

  console.log('Seed tugadi.');
}

main()
  .catch((err) => {
    console.error('Seed xatosi:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
