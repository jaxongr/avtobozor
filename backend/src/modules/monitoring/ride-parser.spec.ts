import { parseRide, rideDedupeHash } from './ride-parser';

describe('ride-parser', () => {
  it('should parse a full driver-offer taxi post', () => {
    const r = parseRide("Toshkent - Samarqand 4 o'rin bor soat 14:00 Cobalt 50000 so'm 901234567");
    expect(r.fromCity).toBe('Toshkent');
    expect(r.toCity).toBe('Samarqand');
    expect(r.seats).toBe(4);
    expect(r.departText).toBe('14:00');
    expect(r.carModel).toBe('Cobalt');
    expect(r.phone).toBe('+998901234567');
    expect(r.direction).toBe('DRIVER_OFFER');
    expect(r.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it('should parse cyrillic route', () => {
    const r = parseRide('Тошкент Бухоро 3 жой бор хозир');
    expect(r.fromCity).toBe('Toshkent');
    expect(r.toCity).toBe('Buxoro');
    expect(r.seats).toBe(3);
    expect(r.departText).toBe('hozir');
  });

  it('should detect passenger request', () => {
    const r = parseRide("Toshkentdan Andijonga yo'lovchi bormoqchi, 1 kishi");
    expect(r.fromCity).toBe('Toshkent');
    expect(r.toCity).toBe('Andijon');
    expect(r.direction).toBe('PASSENGER_REQUEST');
  });

  it('should detect parcel', () => {
    const r = parseRide("Farg'ona Toshkent pochta bor 887766554433");
    expect(r.direction).toBe('PARCEL');
    expect(r.phone).toBe('+998887766554433'.slice(0, 13));
  });

  it('YURAMIZ + POCHTA HAM = DRIVER_OFFER (pochta emas)', () => {
    const r = parseRide('QARSHIDAN TOSHKENTGA YURAMIZ KOBALT POCHTA HAM OLAMIZ TEL 912112317');
    expect(r.direction).toBe('DRIVER_OFFER');
  });

  it('faqat pochta = PARCEL', () => {
    const r = parseRide("Toshkent Samarqand pochta jo'natma bor 998901234567");
    expect(r.direction).toBe('PARCEL');
  });

  it('should give low confidence for non-route text', () => {
    const r = parseRide('Assalomu alaykum hammaga');
    expect(r.confidence).toBeLessThan(0.5);
  });

  it('dedupe hash stable across spacing/case', () => {
    const a = rideDedupeHash('Toshkent  Samarqand', 'Toshkent', 'Samarqand', '+998901234567');
    const b = rideDedupeHash('toshkent samarqand', 'Toshkent', 'Samarqand', '+998901234567');
    expect(a).toBe(b);
  });
});
