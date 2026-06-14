# CLAUDE.md — Master Project Rules
# Loyiha: AUTOBAZAR — O'zbekiston bo'ylab avtomobil bozori platformasi
# Bu fayl Claude Code uchun — HAR SAFAR o'qiladi
# Yangi pattern/qoida qo'shilsa — DARHOL yangilang

---

## 🎯 LOYIHA NIMA QILADI (single source of truth)

AUTOBAZAR — O'zbekiston bo'ylab avtomobil e'lonlarini avtomatlashtiruvchi platforma.

```
1. AGGREGATOR   → Ochiq Telegram avto-bozor guruh/kanallaridan e'lonlarni
                  monitoring qiladi, mashina ma'lumotlarini chiqaradi (parse)
2. ANALYTICS    → Narx trendlari, talab, mashhur modellar, hudud bo'yicha tahlil
3. CRM / BASE   → E'lonlar + kontaktlar bazasi (rozilik asosida)
4. SMS ENGINE   → O'zimiz quradigan SMS tizimi — drip kampaniya (ketma-ketlik)
5. BOT          → Foydalanuvchi botga kirganda mashinasini ko'radi, rasm yuklaydi,
                  to'lov qiladi, e'lon tasdiqlangach KANALGA chiqadi, qidiruv
6. CHANNEL       → Avto-bozor kanali (avtomatik publish, formatlangan post)
7. GROWTH/SMM   → Haqiqiy, barqaror o'sish dvigateli (NAKRUTKA EMAS — pastga qara)
8. PAYMENTS     → Payme / Click / Uzum integratsiyasi
9. ADMIN        → Hamma narsani boshqarish paneli
```

**Asosiy oqim (user journey):**
`SMS reklama → user botga kiradi → mashinasi ma'lumoti chiqadi → kam savol →
rasm → to'lov → admin/avto tasdiq → kanalga publish → qidiruvda topiladi`

---

## ⚖️ HUQUQIY VA COMPLIANCE QOIDALARI (BUZILMAYDI — loyiha tirik qolishi shart)

Bu qoidalar mensimaslik = SMS raqami bloklanadi, kanal o'chiriladi, jarima.

```
✅ SMS faqat OPT-IN yoki qonuniy asosда — har SMSda STOP/bekor qilish imkoni
✅ Har SMS oxirida: "To'xtatish uchun STOP yuboring" (yoki ekvivalenti)
✅ unsubscribe ro'yxati — bir marta STOP degan raqamga BOSHQA SMS YO'Q
✅ Operator rate-limit hurmat qilinadi (anti-spam) — quyida PERFORMANCE'da
✅ Shaxsiy ma'lumot (telefon) — minimal saqlanadi, shifrlangan, TTL bilan
✅ Scraping faqat OCHIQ manbalardan; shaxsiy/yopiq guruh ma'lumoti YO'Q
✅ Telegram ToS hurmat qilinadi — soxta hisob, view-bot, spam TAQIQ

❌ Soxta prosmotr boti (view nakrutka) — TAQIQ. Sababi: Telegram darhol
   kanални shadow-ban / delete qiladi. O'rniga GROWTH moduli (pastga qara)
❌ Rozilik yo'q raqamlarga ommaviy SMS — TAQIQ (spam = raqam bloklanadi)
❌ Yopiq/shaxsiy chatdan ma'lumot olish — TAQIQ
```

> **MUHIM:** "prosmotr ko'paysin, haqiqiyga o'xshasin" talabini biz **haqiqiy
> engagement** orqali hal qilamiz — soxtalashtirib emas. GROWTH moduli barqaror,
> ban yemaydigan o'sish beradi. Bu uzoq muddatda ko'proq ishonch va prosmotr.

---

## 🏗️ TECH STACK

| Layer        | Stack                                                      |
|--------------|------------------------------------------------------------|
| Backend      | NestJS + Prisma + PostgreSQL + Redis                       |
| Bot          | grammY (yoki nestjs-telegraf) — TypeScript, NestJS module  |
| Queue/Jobs   | BullMQ (Redis) — scraping, SMS, publish, growth            |
| Scraper      | GramJS (Telegram MTProto client) — ochiq guruh monitoring  |
| Admin        | Vite + React + AntD + Styled-components + TS               |
| Analytics    | PostgreSQL + materialized views + Redis (hot metrics)      |
| Payments     | Payme + Click + Uzum (webhook + reconciliation)            |
| Auth         | JWT (access 15min + refresh 7d) + RBAC                     |
| Cache        | Redis (multi-level)                                        |
| Search       | PostgreSQL full-text + trigram (pg_trgm) — keyin Meilisearch|
| Docs         | Swagger (auto-generated)                                   |
| Observability| Winston + Sentry + Prometheus/Grafana                      |

---

## 🔴 UNIVERSAL TAQIQLAR — hamma joyda, istisnasiz

```
❌ TODO / FIXME / HACK komentar — darhol hal qil
❌ console.log / print — logger ishlatilsin
❌ Hardcoded secret, URL, credential, BOT TOKEN, API_HASH
❌ any tipi (TypeScript) — MUTLAQ TAQIQ
❌ Mock data production codeda
❌ N+1 query — Prisma include/select ishlatilsin
❌ Untested critical path (to'lov, publish, SMS) — test yozilsin
❌ offset-based pagination — cursor-based ishlatilsin
❌ Bloking I/O bot handlerда — har og'ir ish QUEUE'ga
❌ Telegram API'ga to'g'ridan-to'g'ri spam — rate-limit + queue MAJBURIY
```

## ✅ UNIVERSAL MAJBURIYLAR

```
✅ Conventional commits: feat/fix/refactor/chore/docs/test
✅ Har yangi funksiya — Swagger yoki docstring
✅ Error har doim typed (custom Error class)
✅ Environment variables — .env.example yangilansin
✅ Har yangi endpoint — integration test
✅ Coverage minimum: 70% (to'lov/publish/SMS oqimi: 90%)
✅ Har tashqi I/O (Telegram, SMS, payment) — idempotent + retry + DLQ
✅ Har pul/publish operatsiyasi — audit log
```

---

## 📡 API CONTRACT

### Endpoint format
```
GET    /api/v1/{resource}
POST   /api/v1/{resource}
PATCH  /api/v1/{resource}/:id
DELETE /api/v1/{resource}/:id
```

### Response format — BARCHA endpointlar
```typescript
// Muvaffaqiyatli
{ data: T | T[], meta?: { total: number, cursor?: string, hasNext: boolean } }
// Xato
{ error: { code: string, message: string, details?: object } }
```

### Error kodlar
```
E1001 — Unauthorized           E2001 — Resource not found
E1002 — Forbidden (RBAC)       E2002 — Already exists
E1003 — Token expired          E2003 — Business logic violation
E3001 — Validation error       E5001 — Internal server error
— Domain-specific —
E4001 — Payment failed         E4101 — SMS send failed
E4002 — Payment pending        E4102 — Recipient opted-out (STOP)
E4003 — Insufficient balance   E4201 — Listing not ready to publish
E4010 — Listing already paid   E4202 — Channel publish failed
```

### Pagination — cursor-based (offset TAQIQ)
```
GET /api/v1/listings?cursor=<last_id>&limit=20&direction=next
```

---

## 🔐 SECURITY STANDARTLARI

```
- Access token:  15 daqiqa
- Refresh token: 7 kun, HttpOnly cookie
- RBAC:          @Roles() decorator har protected endpointda
- Validation:    class-validator har DTO da majburiy
- Rate limiting: /auth/* → 5 req/min | global → 100 req/min
- CORS:          whitelist only      | Helmet: majburiy
- Secrets:       Vault / env — kodda HECH QACHON
- Telefon raqam: shifrlangan (at-rest), maskirovka logda (+99890***1234)
- Webhook:       imzo tekshirish (Payme/Click signature, Telegram secret_token)
- Idempotency:   to'lov/publish/SMS — idempotency-key MAJBURIY
```

### RBAC rollar
```
SUPERADMIN — hamma narsa
ADMIN      — moderatsiya, publish tasdiqlash, analytics
OPERATOR   — SMS kampaniya, support
USER       — bot foydalanuvchisi (e'lon beruvchi / qidiruvchi)
```

---

## 📊 PERFORMANCE & RATE BUDGETLAR

```
API response time:      < 200ms (p95)
DB query time:          < 50ms  (p95)
Redis cache hit rate:   > 80%
Bot handler response:   < 1s (og'ir ish → queue + "⏳ yuklanmoqda")
Admin bundle size:      < 500KB (gzipped)

— Telegram limitlar (BUZMA, queue orqali throttling) —
Bot → bir foydalanuvchi:   < 1 msg/sec
Bot → global broadcast:    < 30 msg/sec
Kanalga post:              gap bilan (burst emas)
Scraper (MTProto):         hisob bo'yicha sekin, FloodWait hurmat

— SMS operator limit (sozlanadigan, .env'da) —
Bir raqamga kuniga:        SMS_MAX_PER_NUMBER_DAY (default 1)
Provider throughput:       SMS_TPS (default operator bilan kelishilgan)
```

---

## 📝 COMMIT FORMAT
```
feat(bot): add car-info preview on /start
fix(sms): respect STOP opt-out before send
refactor(scraper): extract price parser
feat(payments): payme webhook reconciliation
docs(api): swagger for listings publish
test(payments): idempotent webhook test
```

## 🌍 ENVIRONMENT
```
Muhitlar: development | staging | production
Har yangi env: 1) .env.example  2) config/configuration.ts  3) README

Kritik env'lar:
TELEGRAM_BOT_TOKEN, TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_SESSION,
CHANNEL_ID, SMS_PROVIDER_URL, SMS_LOGIN, SMS_PASSWORD, SMS_SENDER,
PAYME_MERCHANT_ID, PAYME_KEY, CLICK_*, UZUM_*, DATABASE_URL, REDIS_URL
```

## 🧪 TEST STANDARTLARI
```
Unit:        har service/usecase
Integration: har endpoint + har bot handler
E2E:         kritik flow — start→preview→pay→publish, sms drip, search
Naming: describe('ServiceName') > it('should do X when Y')
To'lov/publish/SMS oqimida coverage 90%+
```

---
---

# ═══════════════════════════════════
# BACKEND CORE — NestJS + Prisma + Redis
# ═══════════════════════════════════

## 🏗️ MODUL STRUKTURASI

```
src/
├── modules/
│   ├── bot/            ← Telegram bot (grammY) — handlers, scenes, keyboards
│   ├── scraper/        ← MTProto monitoring + parsing + dedupe
│   ├── listings/       ← E'lon CRUD, status machine, publish
│   ├── sms/            ← SMS engine: templates, sequences, sender, opt-out
│   ├── payments/       ← Payme/Click/Uzum + reconciliation
│   ├── analytics/      ← Narx/talab/hudud tahlili, dashboardlar
│   ├── growth/         ← SMM: cross-promo, scheduling, engagement (legal)
│   ├── channel/        ← Kanal publisher (format + queue + rate-limit)
│   └── users/          ← User + RBAC
├── common/
│   ├── filters/        ← GlobalExceptionFilter
│   ├── guards/         ← JwtAuthGuard, RolesGuard
│   ├── decorators/     ← @CurrentUser(), @Roles()
│   ├── interceptors/   ← Logging, Transform
│   ├── queue/          ← BullMQ producers/consumers, DLQ
│   └── pipes/          ← ValidationPipe
├── config/
└── prisma/             ← PrismaService, migrations
```

## 📐 LAYER QOIDASI (qattiq)
```
Controller / Bot handler → faqat I/O (validation, auth, response). Biznes YO'Q
Service                  → biznes logika
Repository               → Prisma queries (cursor, select, index)
Queue consumer           → og'ir/tashqi ish (scrape, sms, publish, payment-verify)
```

## ⚙️ SERVICE — cache pattern
```typescript
@Injectable()
export class ListingsService {
  async findAll(query: PaginationDto, user: UserEntity) {
    const key = `listings:${user.id}:${query.cursor ?? 'first'}`;
    const cached = await this.redis.get(key);
    if (cached) return JSON.parse(cached);
    const data = await this.listingsRepository.findMany(query, user);
    await this.redis.setex(key, 300, JSON.stringify(data));
    return data;
  }
}
```

## 🗄️ REPOSITORY (Prisma)
```typescript
// ✅ cursor-based, ✅ faqat kerakli field, ✅ index'li filter, ❌ select *
async findMany(query: PaginationDto, user: UserEntity) {
  return this.prisma.listing.findMany({
    where: { status: 'PUBLISHED' },
    select: {
      id: true, make: true, model: true, year: true, price: true,
      region: true, mileage: true, createdAt: true,
      photos: { select: { url: true }, take: 1 },
    },
    take: query.limit + 1,
    cursor: query.cursor ? { id: query.cursor } : undefined,
    orderBy: { createdAt: 'desc' },
  });
}
```

## 🗄️ PRISMA / DATABASE
```
✅ Index: FK (userId, listingId), filter (status, region, make, createdAt),
   composite (region+make+status), price range
✅ Migration naming: YYYYMMDD_description
✅ Soft delete: deletedAt | Timestamps: createdAt, updatedAt | UUID id
✅ Telefon raqam: shifrlangan ustun + hash (dedupe uchun)
❌ Raw SQL (extreme case), ❌ select *, ❌ N+1
```

### Asosiy modellar (minimal sxema)
```
User(id, telegramId, phone[enc], role, optOutAt?, createdAt)
Listing(id, userId?, source, make, model, year, price, currency, region,
        mileage, description, status, paidAt?, publishedAt?, channelMsgId?,
        rawText, dedupeHash, createdAt)
Photo(id, listingId, url, order)
Payment(id, listingId, provider, amount, status, externalId, idempotencyKey)
SmsTemplate(id, name, text, order)           // 10xil SMS — order bilan
SmsSequence(id, name, steps[Json])           // qaysi birinchi/ikkinchi...
SmsLog(id, phone[hash], templateId, status, sentAt, error?)
OptOut(id, phoneHash, reason, createdAt)     // STOP yuborganlar
GrowthTask(id, channelMsgId, type, status, scheduledAt)
ScrapeSource(id, type, ref, lastSeenMsgId, active)
```

## ⚠️ GLOBAL EXCEPTION FILTER
```
Barcha xatolar → { error: { code, message, details? } }
Custom: throw new BusinessException('E4201', 'Listing not ready to publish');
Tashqi I/O xatosi → typed (PaymentError, SmsError, TelegramError) + retry policy
```

## 🔴 REDIS CACHE
```
Key: {module}:{userId|scope}:{variant}
TTL: listings list 300s | listing detail 600s | user 1800s | analytics 600s
     bot preview 120s | search 60s
Invalidation: await redis.del(`listings:${userId}:*`) publish/edit'da
```

## 📊 LOGGING
```typescript
private readonly logger = new Logger(ListingsService.name);
this.logger.log(`Listing published: ${id} → msg ${channelMsgId}`);
this.logger.warn(`Slow scrape: ${ms}ms src=${src}`);
this.logger.error(`Payment verify failed`, err.stack);
// Telefon log'da maskirovka: +99890***1234   // ❌ console.log
```

---
---

# ═══════════════════════════════════
# BOT MODULE — grammY (Telegram)
# ═══════════════════════════════════

## 🤖 BOT QOIDALARI
```
✅ Handler faqat I/O — biznes service'da, og'ir ish queue'da
✅ Scene/Conversation: ko'p qadamli oqim (e'lon yaratish) uchun
✅ FSM holati Redis'da (stateless instance, horizontal scale)
✅ Har javob < 1s; uzoq ish → darhol "⏳..." + keyin tahrirlash (editMessageText)
✅ Idempotent callback (double-tap himoyasi — callback_query dedupe)
✅ Inline keyboard — barcha asosiy harakatlar
✅ i18n tayyor (uz/ru) — hardcoded matn YO'Q → i18n kalit
❌ Bloking handler, ❌ global broadcast throttlingsiz, ❌ token kodda
```

## 🔄 USER JOURNEY (asosiy oqim — qat'iy)
```
/start (deep-link ?ref=sms_<campaignId>)
  → telegramId/raqam bo'yicha BAZADAN mashinasini topadi (scraper aggregated)
  → "Sizning mashinangiz: Cobalt 2021 ..." PREVIEW ko'rsatadi
  → "Tasdiqlash / Tahrirlash" tugmasi

E'lon yaratish (minimal savol):
  1. Bazada bor ma'lumotni AVTOTO'LDIR (make, model, year, narx)
  2. Faqat YETISHMAYOTGANINI so'ra (rasm, holat, aloqa)
  3. Rasm yuklash (1..10 ta, validatsiya: format/size)
  4. Preview → "To'lov qilish"
  5. To'lov (Payme/Click/Uzum) → webhook tasdiq
  6. status: PENDING_REVIEW → (avto yoki admin) APPROVED
  7. channel.publish() → status PUBLISHED, channelMsgId saqlanadi
  8. Foydalanuvchiga "✅ E'loningiz kanalda" + havola

Qidiruv:
  /search yoki "🔍 Qidirish" → make/model/narx oralig'i/hudud filtri
  → cursor paginatsiya, inline natija, "Bog'lanish" tugmasi
```

## 🧾 LISTING STATUS MACHINE (buzilmaydi)
```
DRAFT → PENDING_PAYMENT → PAID → PENDING_REVIEW → APPROVED → PUBLISHED
                              ↘ REJECTED            ↘ ARCHIVED
                              ↘ PAYMENT_FAILED
— Faqat PAID + APPROVED → channelга chiqadi (E4201 aks holda)
— Har o'tish audit log + idempotent
```

---
---

# ═══════════════════════════════════
# SCRAPER MODULE — MTProto monitoring
# ═══════════════════════════════════

## 🛰️ SCRAPER QOIDALARI (ochiq manba, qonuniy)
```
✅ FAQAT ochiq guruh/kanal (ScrapeSource jadvalida boshqariladi)
✅ MTProto FloodWait/rate-limit hurmat — sekin, queue, backoff
✅ Idempotent: lastSeenMsgId — qayta o'qimaslik
✅ Parsing → strukturaviy (make/model/year/price/region/phone?)
✅ Dedupe: dedupeHash (matn normalize + phone) — takror e'lon YO'Q
✅ Noaniq parse → "review" queue, admin tekshiradi (mock emas)
❌ Yopiq/shaxsiy guruh, ❌ FloodWait e'tiborsiz, ❌ bir akkountni o'ldirish
```

## 🔎 PARSER QOIDASI
```
✅ Layered: regex/ruleset → fallback ML/NER (keyin)
✅ Narx normalizatsiya: "12 500$" / "12500 у.е" / "150 mln so'm" → {amount, currency}
✅ Region detektsiya: shahar lug'ati + telefon kod
✅ Telefon: faqat e'londa ochiq berilgan bo'lsa, shifrlab saqlanadi
✅ Har yangi pattern → parser test (fixtures bilan)
```

---
---

# ═══════════════════════════════════
# SMS MODULE — o'z SMS dvigatelimiz
# ═══════════════════════════════════

## 📲 SMS ENGINE QOIDALARI (compliance-first)
```
✅ Provider abstraksiya: SmsProvider interface (Eskiz/Playmobile/o'z gateway)
✅ Queue (BullMQ) — TPS throttling, retry, DLQ
✅ Idempotent: (phoneHash + templateId + campaignId) — takror yuborilmaydi
✅ OPT-OUT tekshiruv HAR yuborishdan oldin — OptOut bo'lsa E4102, yuborilmaydi
✅ Har SMS oxirida STOP imkoni (yoki bot deep-link orqali bekor qilish)
✅ Bir raqamga kuniga limit (SMS_MAX_PER_NUMBER_DAY) — hurmat
✅ Telefon: hash bo'yicha ishlash, raw raqam shifrlangan
❌ Rozilik yo'q ommaviy spam, ❌ STOP'ni mensimaslik, ❌ throttlingsiz burst
```

## 🔢 10 XIL SMS — KETMA-KETLIK (talab bo'yicha)
Bitta raqamga 10 xil SMS, qaysi biri 1-, qaysi biri 2- ketishini boshqarish:

```typescript
// SmsSequence — drip campaign (qaysi shablon, qachon, qaysi tartibda)
{
  name: "bot_reklama_drip",
  steps: [
    { order: 1, templateId: "t_welcome",  delayHours: 0,  condition: "always" },
    { order: 2, templateId: "t_reminder", delayHours: 48, condition: "not_joined_bot" },
    { order: 3, templateId: "t_discount", delayHours: 96, condition: "not_paid" },
    // ... 10 tagacha
  ],
  stopOn: ["joined_bot+paid", "opt_out"], // maqsadga yetsa to'xtaydi
}
```
```
✅ Har qadam SHARTLI (condition) — foydasiz SMS yubormaydi (anti-spam + tejamkor)
✅ Maqsadga yetsa (botga kirdi/to'ladi) — keyingi qadamlar bekor (stopOn)
✅ Har qadam Scheduler (BullMQ delayed job) bilan
✅ A/B test: templateId variantlari, conversion o'lchanadi
✅ Admin paneldan: sequence tahrirlash, tartibni drag-drop, preview
✅ Har yuborishdan oldin opt-out + kunlik limit qayta tekshiriladi
```

## 🧱 SMS PROVIDER ABSTRAKSIYA
```typescript
interface SmsProvider {
  send(to: string, text: string, opts?: SendOpts): Promise<SmsResult>;
  balance(): Promise<number>;
}
// O'z gateway / Eskiz / Playmobile — almashtiriladigan adapter
// Sender ID, narx, status callback (DLR) — har provider uchun mapping
```

---
---

# ═══════════════════════════════════
# CHANNEL MODULE — avto publisher
# ═══════════════════════════════════

## 📢 PUBLISH QOIDALARI
```
✅ Post format SHABLON: rasm(lar) + caption (make/year/narx/region/aloqa)
✅ MediaGroup (1..10 rasm) — album sifatida
✅ Queue + rate-limit (burst YO'Q) — Telegram limitга rioya
✅ channelMsgId saqlanadi (keyin edit/o'chirish/statistika uchun)
✅ Faqat PAID+APPROVED listing (E4201 aks holda)
✅ Idempotent: bir listing bir marta publish (publishedAt guard)
✅ Sotilgan → "🔴 SOTILDI" edit yoki arxiv (avtomatik)
✅ "Globalga olib chiqish": ko'p kanal/hudud routing (region → tegishli kanal)
❌ Throttlingsiz spam-publish, ❌ takror post
```

---
---

# ═══════════════════════════════════
# GROWTH / SMM MODULE — HALOL O'SISH (nakrutka EMAS)
# ═══════════════════════════════════

> Maqsad: "post chiqqach prosmotr asta-sekin, haqiqiyga o'xshab ko'paysin" —
> buni **soxta bot bilan emas, haqiqiy tarqatish bilan** beramiz. Soxta view
> Telegram tomonidan aniqlanadi va kanal o'chiriladi. Quyidagilar ban yemaydi
> va aslida ko'proq, ishonchli prosmotr beradi:

## 🌱 HALOL O'SISH MEXANIZMLARI
```
✅ Smart scheduling: post eng faol soatlarda (audience analytics asosida)
✅ Cross-posting: hududiy kanallar + bot foydalanuvchilariga distribution
✅ Botdan kanalga organic funnel: har user e'loni → o'z auditoriyasiga ulashadi
✅ Reshare incentive: "ulashsang — e'loning yuqorida" (real reach)
✅ Pinned/boost rotation: yangi/issiq e'lonlar pin (real ko'rinish)
✅ Telegram Ads / hududiy kanal reklama integratsiyasi (haqiqiy reach)
✅ SEO/hashtag/kategoriya — qidiruvdan organic kirish
✅ Engagement: reaction/comment so'rovi, so'rovnoma (haqiqiy faollik)
✅ Referral: do'st taklif → bonus (real yangi auditoriya)
✅ Analytics: qaysi format/soat ko'p reach beradi → optimizatsiya (avto)
```
```
❌ Soxta view bot, ❌ soxta a'zo, ❌ soxta reaction — TAQIQ (ban + ishonch yo'qoladi)
```
> **Avtomatik rejim:** GROWTH moduli post chiqishi bilan eng samarali HALOL
> kanallarni AVTO tanlaydi (analytics asosida) va distributionни o'zi
> boshqaradi — foydalanuvchiga ko'rinmaydi, lekin hammasi haqiqiy reach.

---
---

# ═══════════════════════════════════
# PAYMENTS MODULE — Payme / Click / Uzum
# ═══════════════════════════════════

## 💳 TO'LOV QOIDALARI
```
✅ Webhook imzo tekshirish (provider signature) — MAJBURIY
✅ Idempotent (idempotencyKey + externalId) — double-charge YO'Q
✅ Status machine: CREATED→PENDING→PAID | FAILED | CANCELLED | REFUNDED
✅ Reconciliation job: provider bilan kunlik solishtirish
✅ To'lov tasdiqlangach → listing PAID → publish pipeline (event-driven)
✅ Audit log har pul harakatiga | Refund: faqat ADMIN + log
❌ To'lovni clientga ishonish, ❌ webhook'siz "muvaffaqiyatli" deb hisoblash
```

---
---

# ═══════════════════════════════════
# ANALYTICS MODULE
# ═══════════════════════════════════

## 📈 ANALITIKA
```
✅ Narx trendi: make/model/year/region bo'yicha (vaqt qatori)
✅ Talab: ko'p qidirilgan model/hudud, e'lon↔sotilish vaqti
✅ Bozor: o'rtacha narx, outlier (juda arzon/qimmat) detektsiya
✅ Funnel: SMS→bot→to'lov→publish konversiyasi (har bosqich)
✅ SMM: post reach/CTR/qaysi soat — GROWTH optimizatsiyasi uchun
✅ Materialized view (og'ir agregat) + Redis (hot metric) | nightly refresh
✅ Admin dashboard: chart, filter, export (csv/xlsx)
```

---
---

# ═══════════════════════════════════
# DASHBOARD — Admin bosh sahifa (real-time)
# ═══════════════════════════════════

## 🖥️ DASHBOARD QOIDALARI
```
✅ Bitta sahifada loyihaning "yuragi" — KPI + grafik + jonli oqim
✅ Ma'lumot: React Query (staleTime qisqa) + WebSocket/SSE jonli yangilanish
✅ Og'ir agregat: backend materialized view → /api/v1/dashboard/* (cache 60s)
✅ Har KPI'da: qiymat + trend (% o'sish/kamayish) + sparkline
✅ Date range filter (bugun/7kun/30kun/custom) — barcha widget'ga ta'sir
✅ Skeleton loading har widget, Empty/Error har blok alohida (bir blok yiqilsa
   butun sahifa yiqilmasin — error boundary per-widget)
✅ Real-time bloklar SSE orqali (yangi e'lon, yangi to'lov, SMS DLR)
❌ Bitta og'ir endpointда hamma narsa — har widget alohida, parallel yuklanadi
```

## 📊 DASHBOARD WIDGETLAR (bloklar)
```
— Yuqori KPI qatori (kartalar + trend + sparkline) —
1. Bugungi daromad (so'm) + kechagiga nisbatan %
2. Yangi e'lonlar (bugun) + holat bo'yicha breakdown
3. Botga kirgan userlar (bugun) + SMS→bot konversiya %
4. Kanalga chiqqan postlar (bugun) + o'rtacha reach
5. Aktiv to'lovlar / kutilayotgan / muvaffaqiyatsiz
6. SMS yuborildi / yetkazildi (DLR) / opt-out (bugun)

— Grafiklar —
7. Daromad grafigi (kunlik/haftalik, provider bo'yicha stacked)
8. FUNNEL: SMS yuborildi → bot kirdi → e'lon yaratdi → to'ladi → publish
   (har bosqich % va drop-off ko'rinadi)
9. Narx trendi (top-5 model bo'yicha line chart)
10. Hudud bo'yicha issiqlik (region → e'lon/talab) — xarita yoki bar
11. GROWTH reach: post bo'yicha reach o'sishi (vaqt) — HALOL metrika

— Jonli oqim (real-time list) —
12. So'nggi e'lonlar (live) — preview + tez approve/reject tugma
13. So'nggi to'lovlar (live) — status badge
14. Scraper holati: har manba — oxirgi o'qish, parse success %, review queue soni
15. Queue salomatligi: scrape/sms/publish/growth — pending/failed/DLQ soni

— Tezkor harakat (quick actions) —
16. Kutilayotgan moderatsiya (N ta) → bir klik moderatsiya sahifasiga
17. Kill-switch panel: scrape/sms/growth/publish — ON/OFF toggle (audit log)
18. Tizim salomatligi: API p95, DB p95, Redis hit %, Sentry oxirgi xato
```

## 🔌 DASHBOARD API
```
GET /api/v1/dashboard/kpi?range=today            → yuqori kartalar
GET /api/v1/dashboard/revenue?range=30d&group=provider
GET /api/v1/dashboard/funnel?range=7d            → konversiya bosqichlari
GET /api/v1/dashboard/price-trends?models=...    → narx line
GET /api/v1/dashboard/regions?range=30d          → hudud agregat
GET /api/v1/dashboard/queues                     → queue health (live)
GET /api/v1/dashboard/system                     → p95, cache, errors
SSE /api/v1/dashboard/stream                     → live: listing/payment/sms
— Har endpoint: RBAC (ADMIN+), cache 60s (live'lardan tashqari) —
```

## 🎨 DASHBOARD UI
```
✅ Grid layout (AntD Row/Col yoki react-grid) — responsive
✅ Chart: AntD Charts yoki Recharts (theme token rangi)
✅ KPI karta: katta raqam + ↑/↓ trend (yashil/qizil) + mini sparkline
✅ Live blok: yangi qator yuqoridan keladi (smooth), max 20 ko'rsatadi
✅ Auto-refresh: KPI 60s, live SSE, qolgan widget React Query
✅ Rang: AppTheme token (colorPrimary #6B46C1) — inline style YO'Q
```

---
---

# ═══════════════════════════════════
# ADMIN PANEL — React + Vite + AntD
# ═══════════════════════════════════

## 🏗️ STRUKTURA
```
src/
├── api/{client.ts, endpoints/}     ← Axios + interceptors (token refresh)
├── components/{common, layout}/
├── pages/{listings, payments, sms, scraper, analytics, growth, users}/
├── hooks/                          ← React Query hooks
├── store/                          ← Zustand (minimal)
├── styles/theme.ts                 ← AntD theme tokens
├── types/  └── utils/
```

## 🎨 STYLING
```typescript
// ✅ Styled-components + AntD tokens | ❌ inline style, ❌ !important
const theme = { token: {
  colorPrimary: '#6B46C1', colorSuccess: '#16A34A',
  colorError: '#EF4444', colorWarning: '#F59E0B',
  borderRadius: 8, fontFamily: 'Outfit, sans-serif',
}};
```

## 🔄 REACT QUERY — BARCHA API calls shu pattern
```typescript
export const useListings = (p: ListingsParams) =>
  useQuery({ queryKey: ['listings', p], queryFn: () => listingsApi.getAll(p),
    staleTime: 5*60*1000 });

export const useApproveListing = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: listingsApi.approve,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['listings'] });
      toast.success('Tasdiqlandi'); },
    onError: (e: ApiError) => toast.error(e.message) });
};
// ❌ useEffect+fetch, ❌ manual loading/error state
```

## 📋 KOMPONENT QOIDALARI
```
✅ Typed props | default export (pages) | named export (components/hooks/utils)
✅ Loading: Skeleton | Empty: Empty | Error: Result | memo/useCallback/useMemo
❌ any | props drilling 3+ (Context/Zustand) | import * from 'antd' | moment.js
❌ alert() (→toast) | console.log (→logger)
```

## 🛠️ ADMIN ASOSIY EKRANLAR
```
- Listings moderatsiya: preview, approve/reject, publish holati, channel havola
- SMS Studio: shablon (10ta), sequence drag-drop tartib, A/B, opt-out ro'yxati
- Scraper: manbalar boshqaruvi, parse review queue, dedupe ko'rinishi
- Payments: tranzaksiya, reconciliation, refund (audit)
- Analytics: narx/talab/funnel dashboard, export
- Growth: jadval, distribution ko'rinishi, reach analytics (HALOL)
```

## ⚡ PERFORMANCE
```
✅ React.lazy()+Suspense har sahifa | bundle < 500KB gzip
✅ Virtualization: react-window (10000+ row — listings/sms log)
```

---
---

# ═══════════════════════════════════
# QUEUES — BullMQ (Redis) markaziy
# ═══════════════════════════════════
```
scrape.queue     → manba o'qish, parse, dedupe
sms.queue        → drip step, opt-out check, send, DLR
publish.queue    → channel post (rate-limit)
growth.queue     → distribution/schedule (delayed jobs)
payment.queue    → webhook verify, reconciliation
notify.queue     → bot foydalanuvchiga xabar

✅ Har queue: retry (exp backoff) + DLQ + metrics + idempotency
✅ Throttling: Telegram/SMS limitga moslab concurrency cheklash
```

---
---

# ═══════════════════════════════════
# INFRASTRUCTURE & DEVOPS
# ═══════════════════════════════════
```
✅ CI/CD: test + lint + build + deploy (staging→prod)
✅ Docker Compose / k8s ready, stateless API (horizontal scale)
✅ DB: indexing, pooling, read replica (analytics), backup + DR
✅ Multi-level cache + invalidation + warming
✅ Monitoring: Winston + Sentry + Prometheus/Grafana + health checks
✅ Secrets: env/Vault | ESLint, Prettier, Husky
✅ Docs: Swagger + README per module + ADR
✅ Scale target: 50K+ user, 100K+ listing — modular, queue-driven
```

---

## 🧠 ARXITEKTOR SIFATIDA QO'SHIMCHA G'OYALAR (men boshqarganimda)
```
1. DEDUPE birinchi navbatda — bir mashina 5 guruhda bo'lsa, 1 ta e'lon
2. NARX REVISION tarixi — "bu mashina 2 oy narxi tushgan" → bozor signali
3. FRAUD detektsiya — bir xil rasm/VIN qayta sotilsa flag (firibgarlik)
4. AVTO-NARX taklifi — modelga o'xshash bozor narxi (analytics) → userga
5. "MOSHINANGIZNI SOTAMIZ" funnel — scraperdan topilgan → SMS → tayyor e'lon
6. SUBSCRIPTION/TARIF — bepul 1 e'lon, top/pin/tezkor sotuv = pulli
7. SOTUVCHI REYTINGI — ishonch, qayta sotuvchi/diler belgisi
8. LEAD bog'lash — qidiruvchi ↔ sotuvchi match (talab signali)
9. WEBHOOK-driven event bus — modullar bir-biriga loose-coupled
10. KILL-SWITCH — har avto-jarayon (scrape/sms/growth) bitta toggle bilan
    to'xtaydi (incident/compliance uchun) — ADMIN panelda
```

> Eslatma: SMS opt-out, scraping faqat ochiq manba, va halol o'sish — bular
> "cheklov" emas, loyiha **uzoq yashashi va ban yemasligi**ning kafolati.