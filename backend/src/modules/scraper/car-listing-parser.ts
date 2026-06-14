import { createHash } from 'crypto';

export interface ParsedCar {
  make?: string;
  model?: string;
  year?: number;
  price?: number;
  currency?: string;
  mileage?: number;
  region?: string;
  color?: string;
  fuelType?: string;
  transmission?: string;
  position?: string;
  condition?: string;
  phone?: string;
  isSold: boolean;
  confidence: number;
}

/** Marka → barcha variantlar (lotin + kirill + xato yozilishlar). */
const MAKE_ALIASES: Record<string, string[]> = {
  // O'zbek bozori (ko'p uchraydigan)
  Spark: ['spark', 'спарк', 'спарка'],
  Cobalt: ['cobalt', 'kobalt', 'кобальт', 'кобалт'],
  Nexia: ['nexia', 'neksia', 'нексия', 'нексиа', 'нексия2', 'nexia3', 'нексия3'],
  Matiz: ['matiz', 'матиз'],
  Gentra: ['gentra', 'жентра', 'гентра'],
  Lacetti: ['lacetti', 'lasetti', 'лачетти', 'ласетти', 'лацетти'],
  Captiva: ['captiva', 'каптива'],
  Malibu: ['malibu', 'малибу', 'малибю'],
  Damas: ['damas', 'дамас', 'дамаз'],
  Labo: ['labo', 'лабо'],
  Tracker: ['tracker', 'трекер', 'трекёр'],
  Onix: ['onix', 'оникс', 'оних'],
  Tahoe: ['tahoe', 'тахо', 'тахоэ'],
  Traverse: ['traverse', 'траверс'],
  Equinox: ['equinox', 'эквинокс'],
  Epica: ['epica', 'эпика'],
  Monza: ['monza', 'монза'],
  Trailblazer: ['trailblazer', 'трейлблейзер', 'треилблеизер'],
  Lada: ['lada', 'лада', 'ваз', 'жигули', 'нива', 'niva', 'priora', 'приора', 'granta', 'гранта'],
  // Inomarka
  BYD: ['byd', 'бид', 'бйд'],
  BMW: ['bmw', 'бмв'],
  Mercedes: ['mercedes', 'мерседес', 'benz', 'бенз', 'mers', 'мерс'],
  Audi: ['audi', 'ауди'],
  Toyota: ['toyota', 'тойота', 'тоёта'],
  Honda: ['honda', 'хонда', 'хонд'],
  Hyundai: ['hyundai', 'хундай', 'хёндай', 'хюндай', 'hyndai'],
  Kia: ['kia', 'киа', 'кия'],
  Lexus: ['lexus', 'лексус'],
  Nissan: ['nissan', 'нисан', 'ниссан'],
  Mazda: ['mazda', 'мазда'],
  Volkswagen: ['volkswagen', 'фольксваген', 'vw', 'фолсваген'],
  Skoda: ['skoda', 'шкода'],
  Chery: ['chery', 'чери', 'черри'],
  Changan: ['changan', 'чанган'],
  Geely: ['geely', 'джили', 'жили'],
  Haval: ['haval', 'хавал', 'хавейл'],
  Zeekr: ['zeekr', 'зикр'],
  Tesla: ['tesla', 'тесла'],
  Ford: ['ford', 'форд'],
  Opel: ['opel', 'опель'],
  Renault: ['renault', 'рено'],
  Daewoo: ['daewoo', 'дэу', 'део'],
  Jetour: ['jetour', 'джетур'],
  Exeed: ['exeed', 'эксид'],
  Tank: ['tank ', 'танк'],
  Li: ['li auto', 'ли авто', 'li l', 'lixiang', 'ли л'],
  Voyah: ['voyah', 'воях'],
  Avatr: ['avatr', 'аватр'],
};

/** Shahar → variantlar (lotin + kirill). */
const CITY_ALIASES: Record<string, string[]> = {
  Toshkent: ['toshkent', 'тошкент', 'tashkent', 'ташкент', 'тошкен'],
  Samarqand: ['samarqand', 'самарканд', 'самарқанд', 'самарканда'],
  Buxoro: ['buxoro', 'бухоро', 'бухара'],
  Andijon: ['andijon', 'андижон', 'андижан'],
  "Farg'ona": ["farg'ona", 'fargona', 'фаргона', 'фергана', 'фарғона'],
  Namangan: ['namangan', 'наманган'],
  Qarshi: ['qarshi', 'карши', 'қарши'],
  Nukus: ['nukus', 'нукус'],
  Urganch: ['urganch', 'урганч', 'ургенч'],
  Xiva: ['xiva', 'хива'],
  Jizzax: ['jizzax', 'жиззах', 'джизак', 'jizzakh'],
  Navoiy: ['navoiy', 'навоий', 'навои'],
  Guliston: ['guliston', 'гулистон', 'гулистан'],
  Termiz: ['termiz', 'термиз', 'термез'],
  Sirdaryo: ['sirdaryo', 'сирдарё', 'сырдарья'],
  "Qo'qon": ["qo'qon", 'qoqon', 'кокон', 'қўқон', 'коканд'],
  "Marg'ilon": ["marg'ilon", 'margilon', 'маргилон'],
  Chirchiq: ['chirchiq', 'чирчик'],
  Angren: ['angren', 'ангрен'],
  Bekobod: ['bekobod', 'бекабад'],
  Olmaliq: ['olmaliq', 'алмалык', 'olmalik'],
  Shahrisabz: ['shahrisabz', 'шахрисабз', 'shaxrisabz'],
  Denov: ['denov', 'денов'],
  Zarafshon: ['zarafshon', 'зарафшан'],
  Yangiyul: ["yangiyo'l", 'yangiyul', 'янгиюль'],
  Chust: ['chust', 'чуст'],
  Kosonsoy: ['kosonsoy', 'косонсой', 'касансай'],
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[`ʻʼ’]/g, "'");
}

/** Telefon — emoji/matn ichidan. "Sotildi"/"Sotilmadi" telefon emas. */
export function parseCarPhone(text: string): string | undefined {
  const full = text.match(/\+?998[\s\-()]?\d{2}[\s\-()]?\d{3}[\s\-()]?\d{2}[\s\-()]?\d{2}/);
  if (full) {
    const d = full[0].replace(/\D/g, '');
    if (d.length >= 12) return `+${d.slice(0, 12)}`;
  }
  const local = text.match(/(?:^|[^\d+])((?:9[0-9]|8[78]|77|33|20|55)[\s\-()]?\d{3}[\s\-()]?\d{2}[\s\-()]?\d{2})(?:[^\d]|$)/);
  if (local) {
    const d = local[1].replace(/\D/g, '');
    if (d.length === 9) return `+998${d}`;
  }
  return undefined;
}

/** "16,500$" / "8.600$" / "150 mln" / "2000$" → {amount, currency}. */
export function parseCarPrice(text: string): { amount: number; currency: string } | null {
  const t = normalize(text);
  const mln = t.match(/(\d+[.,]?\d*)\s*(mln|млн|million|миллион)/);
  if (mln) return { amount: Math.round(parseFloat(mln[1].replace(',', '.')) * 1_000_000), currency: 'UZS' };

  const usd = t.match(/([\d][\d\s.,]{2,})\s*(\$|у\.?е|usd|долл)/) || t.match(/\$\s*([\d][\d\s.,]{2,})/);
  if (usd) {
    const amount = parseInt(usd[1].replace(/[\s.,]/g, ''), 10);
    if (amount >= 100 && amount < 100_000_000) return { amount, currency: 'USD' };
  }
  const som = t.match(/([\d][\d\s.,]{5,})\s*(so'm|сум|sum|сўм)/);
  if (som) {
    const amount = parseInt(som[1].replace(/[\s.,]/g, ''), 10);
    if (amount > 0) return { amount, currency: 'UZS' };
  }
  return null;
}

/** "80.000 km" / "47.572" / "366000km" → 80000. Label bilan ham (Probeg/Юргани). */
export function parseCarMileage(text: string): number | undefined {
  // 1) "km/км" bilan
  const withKm = text.match(/([\d][\d\s.,]{2,})\s*(km|км|килом)/i);
  if (withKm) {
    const val = parseInt(withKm[1].replace(/[\s.,]/g, ''), 10);
    if (val > 100 && val < 2_000_000) return val;
  }
  // 2) label bilan ("Probeg 47.572", "Юргани 47572", "Пробег")
  const labeled = text.match(/(probeg|пробег|юргани|yurgani|yurgan|босиб ўтган)\D{0,4}([\d][\d\s.,]{2,})/i);
  if (labeled) {
    const val = parseInt(labeled[2].replace(/[\s.,]/g, ''), 10);
    if (val > 100 && val < 2_000_000) return val;
  }
  return undefined;
}

function fieldValue(text: string, labels: string[]): string | undefined {
  for (const label of labels) {
    const re = new RegExp(`${label}\\s*[:\\-]?\\s*(.+)`, 'i');
    const m = text.match(re);
    if (m && m[1]) {
      const val = m[1].split('\n')[0].trim();
      if (val) return val;
    }
  }
  return undefined;
}

/** Marka aniqlash — kirill+lotin alias, word boundary. */
function detectMake(text: string): { make?: string; model?: string } {
  const norm = normalize(text);
  // Uzunroq aliaslar oldin (false-positive kam)
  const entries = Object.entries(MAKE_ALIASES).flatMap(([make, aliases]) =>
    aliases.map((a) => ({ make, alias: a })),
  );
  entries.sort((a, b) => b.alias.length - a.alias.length);

  for (const { make, alias } of entries) {
    const re = new RegExp(`(?:^|[^a-zа-яё0-9])${escapeRe(alias)}(?:[^a-zа-яё0-9]|$)`, 'i');
    if (re.test(norm)) {
      // model = alias'dan keyingi so'z(lar) (birinchi qatorda)
      const idx = norm.indexOf(alias);
      const after = text.slice(idx + alias.length).split('\n')[0].replace(/[#✅🔝🚗🏵♻️📶]/g, '').trim();
      const model = after.split(/[,.|]/)[0].trim().slice(0, 30) || undefined;
      return { make, model: model && model.length > 1 ? model : undefined };
    }
  }
  return {};
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detectFuel(text: string): string | undefined {
  const t = normalize(text);
  const hasElectro = /electro|elektr|электро|электр/.test(t);
  const hasBenzin = /benzin|бензин/.test(t);
  if (hasElectro && hasBenzin) return 'Gibrid';
  if (/gibrid|hybrid|гибрид/.test(t)) return 'Gibrid';
  if (hasElectro) return 'Elektro';
  if (/dizel|diesel|дизель|дизел/.test(t)) return 'Dizel';
  if (/metan|метан|propan|пропан|gaz\b|газ/.test(t) && hasBenzin) return 'Gaz/Benzin';
  if (/metan|метан|propan|пропан|gaz\b|газ/.test(t)) return 'Gaz';
  if (hasBenzin) return 'Benzin';
  return undefined;
}

function detectTransmission(text: string): string | undefined {
  const t = normalize(text);
  if (/avtomat|автомат|automat|акпп|at\b|tiptronik|типтроник|robot|робот|вариатор|variator|dsg/.test(t)) {
    return 'Avtomat';
  }
  if (/mexanik|механик|механика|мкпп|mt\b|qo'lda/.test(t)) return 'Mexanik';
  return undefined;
}

function detectRegion(text: string): string | undefined {
  const flag = text.match(/[🚩📍👁‍🗨🏙]\s*([^\n]+)/);
  const low = normalize(text);
  if (flag) {
    const fl = normalize(flag[1]);
    for (const [city, aliases] of Object.entries(CITY_ALIASES)) {
      if (aliases.some((a) => fl.includes(a))) return city;
    }
  }
  for (const [city, aliases] of Object.entries(CITY_ALIASES)) {
    if (aliases.some((a) => low.includes(a))) return city;
  }
  return undefined;
}

function parseYear(text: string): number | undefined {
  const yil = fieldValue(text, ['yil', 'йил', 'йили', 'yili', 'год', 'year', 'выпуск']);
  const target = yil ?? text;
  const m = target.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (m) {
    const y = parseInt(m[1], 10);
    if (y >= 1950 && y <= new Date().getFullYear() + 1) return y;
  }
  return undefined;
}

export function parseCar(text: string): ParsedCar {
  const isSold = /sotildi|сотилди|продан|sotilgan|#sotildi|sold|сотилган/i.test(text);

  const { make, model } = detectMake(text);
  const year = parseYear(text);
  const price = parseCarPrice(text);
  const mileage = parseCarMileage(text);
  const region = detectRegion(text);
  const color = fieldValue(text, ['rangi', 'rang', 'ранги', 'цвет', 'color', 'tusi']);
  const fuelType = detectFuel(text);
  const transmission = detectTransmission(text);
  const position = fieldValue(text, ['pozitsiya', 'pazitsiya', 'pozisiya', 'позиция', 'pazisiya', 'kompektatsiya', 'komplektatsiya', 'комплектация']);
  const condition = fieldValue(text, ['kraska', 'краска', 'holati', 'holat', 'состояние', 'кузов']);
  const phone = parseCarPhone(text);

  let score = 0;
  if (make) score += 0.25;
  if (year) score += 0.2;
  if (price) score += 0.25;
  if (phone) score += 0.2;
  if (region) score += 0.1;

  return {
    make,
    model,
    year,
    price: price?.amount,
    currency: price?.currency,
    mileage,
    region,
    color: color?.slice(0, 40),
    fuelType,
    transmission,
    position: position?.slice(0, 60),
    condition: condition?.slice(0, 80),
    phone,
    isSold,
    confidence: Math.min(1, score),
  };
}

export function carDedupeHash(text: string, phone?: string): string {
  const normalized = text.toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9а-я ]/giu, '').trim().slice(0, 200);
  return createHash('sha256').update(`${normalized}|${phone ?? ''}`).digest('hex');
}
