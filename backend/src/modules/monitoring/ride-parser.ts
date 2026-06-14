import { createHash } from 'crypto';

export type RideDirection = 'DRIVER_OFFER' | 'PASSENGER_REQUEST' | 'PARCEL' | 'UNKNOWN';

export interface ParsedRide {
  fromCity?: string;
  toCity?: string;
  departText?: string;
  departAt?: Date;
  carModel?: string;
  seats?: number;
  price?: number;
  currency?: string;
  phone?: string;
  direction: RideDirection;
  confidence: number; // 0..1
}

/** Shahar → variantlar (lotin/kirill, apostrof xilma-xilligi). */
const CITY_ALIASES: Record<string, string[]> = {
  Toshkent: ['toshkent', 'тошкент', 'tashkent', 'ташкент', 'tshknt', 'tosh'],
  Samarqand: ['samarqand', 'самарканд', 'samarkand', 'самарқанд', 'smarqand'],
  Buxoro: ['buxoro', 'бухоро', 'buxara', 'бухара'],
  Andijon: ['andijon', 'андижон', 'andijan', 'андижан'],
  "Farg'ona": ["farg'ona", 'fargona', 'фаргона', 'фергана', 'fergana', 'fargʻona'],
  Namangan: ['namangan', 'наманган'],
  Qarshi: ['qarshi', 'карши', 'қарши', 'karshi'],
  Nukus: ['nukus', 'нукус'],
  Urganch: ['urganch', 'урганч', 'urgench'],
  Xiva: ['xiva', 'хива', 'khiva'],
  Jizzax: ['jizzax', 'жиззах', 'jizzakh', 'джизак'],
  Navoiy: ['navoiy', 'навоий', 'navoi', 'навои'],
  Guliston: ['guliston', 'гулистон', 'gulistan'],
  Termiz: ['termiz', 'термиз', 'termez'],
  Sirdaryo: ['sirdaryo', 'сирдарё', 'сырдарья'],
  "Qo'qon": ["qo'qon", 'qoqon', 'кокон', 'қўқон', 'koqon'],
  "Marg'ilon": ["marg'ilon", 'margilon', 'маргилон'],
  Chirchiq: ['chirchiq', 'чирчик', 'chirchik'],
  Angren: ['angren', 'ангрен'],
  Bekobod: ['bekobod', 'бекабад', 'bekabad'],
  Olmaliq: ['olmaliq', 'алмалык', 'olmalik'],
  Shahrisabz: ['shahrisabz', 'шахрисабз', 'shaxrisabz'],
  Kattaqorgon: ["kattaqo'rg'on", 'kattaqorgon', 'каттакурган'],
  Denov: ['denov', 'денов'],
  Zarafshon: ['zarafshon', 'зарафшан'],
  Yangiyul: ["yangiyo'l", 'yangiyul', 'янгиюль'],
  Gazalkent: ['gazalkent', 'газалкент'],
};

/** Model → variantlar (lotin + kirill + xato yozilish). */
const MODEL_ALIASES: Record<string, string[]> = {
  Cobalt: ['cobalt', 'kobalt', 'кобальт', 'кобалт', 'кобал'],
  Nexia: ['nexia', 'neksia', 'neksiya', 'нексия', 'нексиа', 'нексa', 'некся'],
  Gentra: ['gentra', 'жентра', 'гентра'],
  Lacetti: ['lacetti', 'lasetti', 'лачетти', 'ласетти', 'лацетти'],
  Malibu: ['malibu', 'малибу', 'малибю'],
  Captiva: ['captiva', 'каптива'],
  Spark: ['spark', 'спарк'],
  Matiz: ['matiz', 'матиз'],
  Damas: ['damas', 'дамас', 'дамаз'],
  Labo: ['labo', 'лабо'],
  Onix: ['onix', 'оникс', 'оних'],
  Tracker: ['tracker', 'трекер'],
  Equinox: ['equinox', 'эквинокс'],
  Epica: ['epica', 'эпика'],
  Tahoe: ['tahoe', 'тахо'],
  Traverse: ['traverse', 'траверс'],
  Sonata: ['sonata', 'соната'],
  Elantra: ['elantra', 'элантра'],
  Tucson: ['tucson', 'туксон', 'тусон'],
  Sportage: ['sportage', 'спортейдж'],
  Camry: ['camry', 'камри'],
  Corolla: ['corolla', 'королла', 'королла'],
  Lasetti: ['lasetti'],
  Kia: ['kia', 'киа', 'кия'],
  Hyundai: ['hyundai', 'хундай', 'хёндай'],
  Mercedes: ['mercedes', 'мерседес', 'мерс'],
  Toyota: ['toyota', 'тойота'],
  Chery: ['chery', 'чери'],
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[`ʻʼ’]/g, "'").replace(/\s+/g, ' ');
}

interface CityHit {
  city: string;
  index: number;
}

/** Matndan shaharlarni tartib bo'yicha topadi (birinchi = from, ikkinchi = to). */
function findCities(norm: string): CityHit[] {
  const hits: CityHit[] = [];
  for (const [canonical, aliases] of Object.entries(CITY_ALIASES)) {
    for (const alias of aliases) {
      const idx = norm.indexOf(alias);
      if (idx !== -1) {
        hits.push({ city: canonical, index: idx });
        break;
      }
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

function detectDirection(norm: string): RideDirection {
  // YO'LOVCHI signali — kerak/qidiryapti (birinchi tekshiriladi: "bormoqchi" aniq)
  const passenger =
    /bormoqchi|бормокчи|ketmoqchi|кетмокчи|kerak|керак|izlayman|изла|kutyapman|кутяпман|нужен|надо|ищу|joy kerak/.test(
      norm,
    );
  // HAYDOVCHI signali — yuramiz, joy bor, olib ketaman, odam olamiz, yo'lovchilar bor...
  const driver =
    /yuramiz|юрамиз|yuram\b|boramiz|борамиз|joy bor\b|o'rin bor\b|orin bor\b|жой бор|урин бор|bo'sh joy|bosh joy|места|есть мест|свободн|olib ketaman|olib ketamiz|оламиз|оламан|олиб кетам|ketyapman|ketyapmiz|кетяпман|кетамиз|кетяпмиз|odam olamiz|одам олам|yo'lovchilar bor|yulovchilar bor|йуловчилар бор|пассажир бор|айдовчи|haydovchi|moshina bor\b|mashina bor\b/.test(
      norm,
    );

  if (passenger) return 'PASSENGER_REQUEST';
  if (driver) return 'DRIVER_OFFER';
  // Faqat SOF pochta (haydovchi/yo'lovchi signali yo'q)
  if (/pochta|почта|посылк|jo'natma|junatma|gruz|груз/.test(norm)) return 'PARCEL';
  return 'UNKNOWN';
}

function parseSeats(norm: string): number | undefined {
  const m = norm.match(/(\d+)\s*(o'rin|orin|joy|kishi|odam|пассажир|мест|место|жой|ta odam)/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (n > 0 && n <= 20) return n;
  }
  return undefined;
}

function parseDepartText(norm: string): string | undefined {
  const time = norm.match(/(\d{1,2}[:.]\d{2})/);
  if (time) return time[1].replace('.', ':');
  const soat = norm.match(/soat\s*(\d{1,2})/);
  if (soat) return `${soat[1]}:00`;
  if (/hozir|hoziroq|ҳозир|хозир|сейчас/.test(norm)) return 'hozir';
  if (/ertaga|эртага|завтра/.test(norm)) return 'ertaga';
  if (/kechqurun|кечқурун|кечкурун|вечером|kech\b/.test(norm)) return 'kechqurun';
  if (/ertalab|эрталаб|tong|утром/.test(norm)) return 'ertalab';
  return undefined;
}

export function parsePrice(text: string): { amount: number; currency: string } | null {
  const lower = normalize(text);
  const mln = lower.match(/(\d+[.,]?\d*)\s*(mln|млн)/);
  if (mln) return { amount: parseFloat(mln[1].replace(',', '.')) * 1_000_000, currency: 'UZS' };
  const usd = lower.match(/(\d[\d\s]{2,})\s*(\$|у\.?е|usd)/);
  if (usd) return { amount: parseInt(usd[1].replace(/\s/g, ''), 10), currency: 'USD' };
  const som = lower.match(/(\d[\d\s]{4,})\s*(so'm|сум|sum|минг|ming)/);
  if (som) {
    let amount = parseInt(som[1].replace(/\s/g, ''), 10);
    if (/ming|минг/.test(som[2])) amount *= 1000;
    return { amount, currency: 'UZS' };
  }
  return null;
}

export function parsePhone(text: string): string | undefined {
  const m = text.match(/(?:\+?998)?[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/);
  if (m) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 9) return `+998${digits.slice(-9)}`;
  }
  return undefined;
}

function findCar(text: string): string | undefined {
  const lower = normalize(text);
  for (const [model, aliases] of Object.entries(MODEL_ALIASES)) {
    if (aliases.some((a) => lower.includes(a))) return model;
  }
  return undefined;
}

export function parseRide(text: string): ParsedRide {
  const norm = normalize(text);
  const cities = findCities(norm);
  const fromCity = cities[0]?.city;
  const toCity = cities[1]?.city;
  const direction = detectDirection(norm);
  const seats = parseSeats(norm);
  const departText = parseDepartText(norm);
  const price = parsePrice(text) || null;
  const phone = parsePhone(text);
  const carModel = findCar(text);

  let score = 0;
  if (fromCity) score += 0.3;
  if (toCity) score += 0.3;
  if (phone) score += 0.2;
  if (departText) score += 0.1;
  if (seats || carModel) score += 0.1;

  return {
    fromCity,
    toCity,
    departText,
    carModel,
    seats,
    price: price?.amount,
    currency: price?.currency,
    phone,
    direction,
    confidence: Math.min(1, score),
  };
}

/** Dedupe: from+to+phone+normalize(text) — bir e'lon takror saqlanmaydi. */
export function rideDedupeHash(text: string, fromCity?: string, toCity?: string, phone?: string): string {
  const base = `${fromCity ?? ''}|${toCity ?? ''}|${phone ?? ''}|${normalize(text).slice(0, 160)}`;
  return createHash('sha256').update(base).digest('hex');
}
