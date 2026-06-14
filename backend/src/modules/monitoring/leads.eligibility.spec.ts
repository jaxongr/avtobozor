import { Lead } from '@prisma/client';
import { LeadsService } from './leads.service';

/** Reklama yuborish qoidasi: opt-out / a'zo / 2 kunlik cooldown. */
describe('LeadsService.eligibleForAd', () => {
  const settings = { getValue: jest.fn() };
  const service = new LeadsService(
    {} as never, // prisma — bu testda ishlatilmaydi
    {} as never, // crypto
    settings as never,
    {} as never, // sms
  );

  const baseLead = (over: Partial<Lead>): Lead =>
    ({
      id: 'l1',
      phoneEnc: 'x',
      phoneHash: 'h',
      name: null,
      lastFromCity: null,
      lastToCity: null,
      carModel: null,
      ridePostCount: 1,
      sourceRef: null,
      joinedBot: false,
      joinedGroup: false,
      optOut: false,
      lastAdSmsAt: null,
      adSmsCount: 0,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
      createdAt: new Date(),
      ...over,
    }) as Lead;

  beforeEach(() => settings.getValue.mockResolvedValue('2')); // cooldown 2 kun

  it('yangi lead (lastAdSmsAt yo‘q) — loyiq', async () => {
    expect(await service.eligibleForAd(baseLead({}))).toBe(true);
  });

  it('botga a‘zo — loyiq emas', async () => {
    expect(await service.eligibleForAd(baseLead({ joinedBot: true }))).toBe(false);
  });

  it('guruhga a‘zo — loyiq emas', async () => {
    expect(await service.eligibleForAd(baseLead({ joinedGroup: true }))).toBe(false);
  });

  it('opt-out — loyiq emas', async () => {
    expect(await service.eligibleForAd(baseLead({ optOut: true }))).toBe(false);
  });

  it('1 kun oldin yuborilgan — cooldown ichida, loyiq emas', async () => {
    const oneDayAgo = new Date(Date.now() - 24 * 3600_000);
    expect(await service.eligibleForAd(baseLead({ lastAdSmsAt: oneDayAgo }))).toBe(false);
  });

  it('3 kun oldin yuborilgan — cooldown o‘tdi, loyiq', async () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 3600_000);
    expect(await service.eligibleForAd(baseLead({ lastAdSmsAt: threeDaysAgo }))).toBe(true);
  });
});
