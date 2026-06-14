import { parseCar, parseCarMileage, parseCarPhone, parseCarPrice } from './car-listing-parser';

const SAMPLE = `🚘Moshina modeli: #Bmw i4 40L
🔢Pozitsiya: E DRIVE (fuldan bir pas)
🔄Kraska: Oldi o'ng kriloda petno
♻️Rangi: NardaGray
📶Yil: 2022
🆙Probeg: 57.000 km
⛽️Electro
💲Narxi: 37,000$
📞Tel: +998914221012
🚩Toshkent
#Inomarka`;

const MERCEDES = `🚘Moshina modeli: #Mercedes Benz w210
📶Yil: 1998
🆙Probeg: 182.000 km
⛽️Benzin
💲Narxi: 6,700$ bo'lishi Srochno
📞Tel: +998900070008
🚩 Toshkent`;

describe('car-listing-parser', () => {
  describe('parseCarPrice', () => {
    it('vergulli USD', () => expect(parseCarPrice('Narxi: 16,500$')).toEqual({ amount: 16500, currency: 'USD' }));
    it('katta USD', () => expect(parseCarPrice('37,000$')).toEqual({ amount: 37000, currency: 'USD' }));
    it('mln so‘m', () => expect(parseCarPrice('150 mln')).toEqual({ amount: 150_000_000, currency: 'UZS' }));
  });

  describe('parseCarMileage', () => {
    it('nuqtali', () => expect(parseCarMileage('57.000 km')).toBe(57000));
    it('14.050', () => expect(parseCarMileage('14.050 km')).toBe(14050));
  });

  describe('parseCarPhone', () => {
    it('to‘liq 998', () => expect(parseCarPhone('Tel: +998914221012')).toBe('+998914221012'));
    it('Sotilmadi — telefon emas', () => expect(parseCarPhone('Tel: Sotilmadi')).toBeUndefined());
    it('#Sotildi — telefon emas', () => expect(parseCarPhone('Tel: #Sotildi')).toBeUndefined());
  });

  describe('parseCar — to‘liq strukturali', () => {
    it('BMW e‘lonini to‘liq yig‘adi', () => {
      const r = parseCar(SAMPLE);
      expect(r.make).toBe('BMW');
      expect(r.year).toBe(2022);
      expect(r.mileage).toBe(57000);
      expect(r.price).toBe(37000);
      expect(r.currency).toBe('USD');
      expect(r.phone).toBe('+998914221012');
      expect(r.region).toBe('Toshkent');
      expect(r.color).toMatch(/NardaGray/i);
      expect(r.fuelType).toBe('Elektro');
      expect(r.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it('Mercedes — narx 6700, probeg 182000', () => {
      const r = parseCar(MERCEDES);
      expect(r.make).toBe('Mercedes');
      expect(r.year).toBe(1998);
      expect(r.price).toBe(6700);
      expect(r.mileage).toBe(182000);
      expect(r.fuelType).toBe('Benzin');
      expect(r.phone).toBe('+998900070008');
    });

    it('Sotildi belgisini aniqlaydi', () => {
      expect(parseCar('Chery Arizo 2023\nTel: #Sotildi\n🚩Toshkent').isSold).toBe(true);
    });
  });

  describe('parseCar — KIRILL real namunalar', () => {
    const SPARK_KIRILL = `🔝 Спарк 4-позиция Фулл
♾️ Йили 2022
🛞 Юргани 47.572
🕹 Автомат
🏵 Ранги ок
⛽️ Бензин
💲 Нархи 8.600$
👁‍🗨 Тошкент
📲 +998900912525`;

    it('kirill Spark — make/yil/probeg/narx/region/yoqilgi', () => {
      const r = parseCar(SPARK_KIRILL);
      expect(r.make).toBe('Spark');
      expect(r.year).toBe(2022);
      expect(r.mileage).toBe(47572); // "Юргани 47.572" — km yo'q
      expect(r.price).toBe(8600);
      expect(r.region).toBe('Toshkent');
      expect(r.fuelType).toBe('Benzin');
      expect(r.transmission).toBe('Avtomat');
      expect(r.phone).toBe('+998900912525');
    });

    const MATIZ = `🚗Matiz best Sotiladi ‼️
🔘Rangi Seriy
📅Yili 2010
🔄Probeg 366000km
⛽️Gaz benzin
💰Narhi 2000$
☎️Tel +998991112213
🚩Fargona toshloqda`;

    it('Matiz — gaz/benzin, Fargona', () => {
      const r = parseCar(MATIZ);
      expect(r.make).toBe('Matiz');
      expect(r.year).toBe(2010);
      expect(r.mileage).toBe(366000);
      expect(r.price).toBe(2000);
      expect(r.region).toBe("Farg'ona");
      expect(r.fuelType).toBe('Gaz/Benzin');
      expect(r.phone).toBe('+998991112213');
    });

    it('Кобалт kirill make', () => {
      expect(parseCar('Кобалт 2020 +998901234567').make).toBe('Cobalt');
    });
    it('Нексия kirill make', () => {
      expect(parseCar('Нексия 3 2019 +998901234567').make).toBe('Nexia');
    });
  });
});
