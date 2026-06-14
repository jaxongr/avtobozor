import { dedupeHash, parseListing, parseMileage, parsePrice, parseYear } from './listing-parser';

describe('listing-parser', () => {
  describe('parsePrice', () => {
    it('should parse USD with $ suffix', () => {
      expect(parsePrice('Narxi 12 500$')).toEqual({ amount: 12500, currency: 'USD' });
    });
    it('should parse USD with у.е', () => {
      expect(parsePrice('12500 у.е')).toEqual({ amount: 12500, currency: 'USD' });
    });
    it('should parse mln so‘m', () => {
      expect(parsePrice('150 mln so‘m')).toEqual({ amount: 150_000_000, currency: 'UZS' });
    });
    it('should return null when no price', () => {
      expect(parsePrice('Sotiladi yaxshi mashina')).toBeNull();
    });
  });

  describe('parseYear', () => {
    it('should extract a valid year', () => {
      expect(parseYear('Cobalt 2021 yil')).toBe(2021);
    });
    it('should ignore invalid year', () => {
      expect(parseYear('1200 km yurgan')).toBeUndefined();
    });
  });

  describe('parseMileage', () => {
    it('should parse km', () => {
      expect(parseMileage('45 000 km')).toBe(45000);
    });
  });

  describe('parseListing', () => {
    it('should parse a full listing with high confidence', () => {
      const text = 'Chevrolet Cobalt 2021, 45000 km, Toshkent. Narxi: 12 500$';
      const r = parseListing(text);
      expect(r.make).toBe('Chevrolet');
      expect(r.year).toBe(2021);
      expect(r.price).toBe(12500);
      expect(r.currency).toBe('USD');
      expect(r.region).toBe('Toshkent');
      expect(r.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it('should give low confidence for vague text', () => {
      const r = parseListing('Mashina sotiladi, qiziqqanlar yozsin');
      expect(r.confidence).toBeLessThan(0.5);
    });
  });

  describe('dedupeHash', () => {
    it('should be stable for normalized text', () => {
      const a = dedupeHash('Cobalt 2021  Toshkent', '+998901234567');
      const b = dedupeHash('cobalt 2021 toshkent', '+998901234567');
      expect(a).toBe(b);
    });
    it('should differ for different phones', () => {
      const a = dedupeHash('Cobalt 2021', '+998901234567');
      const b = dedupeHash('Cobalt 2021', '+998907654321');
      expect(a).not.toBe(b);
    });
  });
});
