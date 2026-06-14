// Integration test — haqiqiy Postgres bilan taksi monitoring oqimi.
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:5432/autobazar?schema=public';
process.env.CONFIG_ENC_KEY =
  process.env.CONFIG_ENC_KEY ?? '3a7f9c1e5b2d8f4a6c0e3a7f9c1e5b2d8f4a6c0e3a7f9c1e5b2d8f4a6c0e3a7f';

import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@common/prisma/prisma.service';
import { CryptoService } from '@common/crypto/crypto.service';
import { LeadsService } from './leads.service';
import { RidesService } from './rides.service';
import { rideDedupeHash } from './ride-parser';

describe('Monitoring ingest (integration)', () => {
  let prisma: PrismaService;
  let crypto: CryptoService;
  let rides: RidesService;
  const enqueue = jest.fn().mockResolvedValue({ queued: true });
  const TEXT = "Toshkent - Samarqand 4 o'rin bor 14:00 Cobalt 901234599";
  const phone = '+998901234599';
  let templateId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    crypto = new CryptoService({ get: (k: string) => (k === 'configEncKey' ? process.env.CONFIG_ENC_KEY : undefined) } as unknown as ConfigService);

    const tpl = await prisma.smsTemplate.create({
      data: { name: `ad_test_${Date.now()}`, text: 'Sug‘urta xizmati! Test', active: true },
    });
    templateId = tpl.id;

    const settings = {
      getValue: jest.fn(async (key: string) => {
        if (key === 'ad.templateId') return templateId;
        if (key === 'ad.cooldownDays') return '2';
        return null;
      }),
    };
    const sms = { enqueue } as unknown as { enqueue: jest.Mock };
    const leads = new LeadsService(prisma, crypto, settings as never, sms as never);
    rides = new RidesService(prisma, crypto, leads);
  });

  afterAll(async () => {
    const hash = rideDedupeHash(TEXT, 'Toshkent', 'Samarqand', phone);
    await prisma.ridePost.deleteMany({ where: { dedupeHash: hash } });
    await prisma.lead.deleteMany({ where: { phoneHash: crypto.hash(phone) } });
    await prisma.smsTemplate.deleteMany({ where: { id: templateId } });
    await prisma.$disconnect();
  });

  it('taksi e‘lonni parse qilib RidePost + Lead yaratadi va reklama yuboradi', async () => {
    const res = await rides.ingest({ text: TEXT, sourceRef: '@taksi_test' });

    expect(res.created).toBe(true);
    expect(res.leadCreated).toBe(true);
    expect(res.adSent).toBe(true);
    expect(enqueue).toHaveBeenCalledTimes(1);

    const lead = await prisma.lead.findUnique({ where: { phoneHash: crypto.hash(phone) } });
    expect(lead).not.toBeNull();
    expect(lead?.lastFromCity).toBe('Toshkent');
    expect(lead?.lastToCity).toBe('Samarqand');
    expect(lead?.carModel).toBe('Cobalt');
    expect(lead?.lastAdSmsAt).not.toBeNull();
  });

  it('takror e‘lon — dublikat, qayta yaratmaydi', async () => {
    const res = await rides.ingest({ text: TEXT, sourceRef: '@taksi_test' });
    expect(res.duplicate).toBe(true);
    expect(res.created).toBe(false);
  });
});
