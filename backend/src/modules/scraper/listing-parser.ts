import { createHash } from 'crypto';

export interface ParsedListing {
  make?: string;
  model?: string;
  year?: number;
  price?: number;
  currency?: string;
  region?: string;
  mileage?: number;
  phone?: string;
  confidence: number; // 0..1 — past bo'lsa review queue'ga
}

const MAKES = [
  'Chevrolet',
  'Daewoo',
  'Lada',
  'Kia',
  'Hyundai',
  'Toyota',
  'Nexia',
  'Cobalt',
  'Spark',
  'Malibu',
  'Captiva',
  'Gentra',
  'Lacetti',
  'Matiz',
  'Damas',
  'Labo',
  'Tracker',
  'Onix',
  'Equinox',
  'BYD',
];

const REGIONS = [
  'Toshkent',
  'Samarqand',
  'Buxoro',
  'Andijon',
  'Farg‘ona',
  'Namangan',
  'Qarshi',
  'Nukus',
  'Urganch',
  'Jizzax',
  'Navoiy',
  'Guliston',
  'Termiz',
];

/** Narx normalizatsiya: "12 500$" / "12500 у.е" / "150 mln so'm" → {amount, currency}. */
export function parsePrice(text: string): { amount: number; currency: string } | null {
  const lower = text.toLowerCase().replace(/ /g, ' ');

  // mln so'm
  const mln = lower.match(/(\d+[.,]?\d*)\s*(mln|млн)\s*(so'?m|сум|sum)?/);
  if (mln) {
    const amount = parseFloat(mln[1].replace(',', '.')) * 1_000_000;
    return { amount, currency: 'UZS' };
  }

  // USD: $, у.е, ue, y.e
  const usd = lower.match(/(\d[\d\s]{2,})\s*(\$|у\.?е|у\.?e\.?|usd|y\.?e)/);
  if (usd) {
    const amount = parseInt(usd[1].replace(/\s/g, ''), 10);
    if (amount > 0) return { amount, currency: 'USD' };
  }
  const dollarPrefix = lower.match(/\$\s*(\d[\d\s]{2,})/);
  if (dollarPrefix) {
    return { amount: parseInt(dollarPrefix[1].replace(/\s/g, ''), 10), currency: 'USD' };
  }

  // so'm
  const som = lower.match(/(\d[\d\s]{5,})\s*(so'?m|сум|sum)/);
  if (som) {
    return { amount: parseInt(som[1].replace(/\s/g, ''), 10), currency: 'UZS' };
  }

  return null;
}

export function parseYear(text: string): number | undefined {
  const m = text.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (m) {
    const y = parseInt(m[1], 10);
    if (y >= 1950 && y <= new Date().getFullYear() + 1) return y;
  }
  return undefined;
}

export function parseMileage(text: string): number | undefined {
  const m = text.toLowerCase().match(/(\d[\d\s]{2,})\s*(km|км|ming|минг)/);
  if (m) {
    let val = parseInt(m[1].replace(/\s/g, ''), 10);
    if (/ming|минг/.test(m[2])) val *= 1000;
    if (val > 0 && val < 1_000_000) return val;
  }
  return undefined;
}

export function parsePhone(text: string): string | undefined {
  const m = text.match(/(?:\+?998)?[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
  if (m) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 9) {
      return `+998${digits.slice(-9)}`;
    }
  }
  return undefined;
}

function findFrom(text: string, list: string[]): string | undefined {
  const lower = text.toLowerCase();
  return list.find((item) => lower.includes(item.toLowerCase()));
}

export function parseListing(text: string): ParsedListing {
  const price = parsePrice(text);
  const year = parseYear(text);
  const make = findFrom(text, MAKES);
  const region = findFrom(text, REGIONS);
  const mileage = parseMileage(text);
  const phone = parsePhone(text);

  // Ishonch: asosiy maydonlar topilgani bo'yicha
  let score = 0;
  if (make) score += 0.35;
  if (price) score += 0.35;
  if (year) score += 0.2;
  if (region) score += 0.1;

  return {
    make,
    year,
    price: price?.amount,
    currency: price?.currency,
    region,
    mileage,
    phone,
    confidence: Math.min(1, score),
  };
}

/** Dedupe hash: normalize(matn) + telefon — takror e'lon oldini oladi. */
export function dedupeHash(text: string, phone?: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9а-я ']/giu, '')
    .trim()
    .slice(0, 200);
  return createHash('sha256').update(`${normalized}|${phone ?? ''}`).digest('hex');
}
