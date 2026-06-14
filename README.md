# AUTOBAZAR

O'zbekiston bo'ylab avtomobil bozori platformasi — aggregator, bot, kanal publisher, SMS engine, karta-kartaga to'lov va admin dashboard.

Monorepo (pnpm workspace):

- **backend/** — NestJS + Prisma + PostgreSQL + Redis + BullMQ
- **admin/** — Vite + React + AntD (dashboard)

## Lokal ishga tushirish

### Talablar
- Node 20+, pnpm 9+
- PostgreSQL (ishlab turgan, `autobazar` DB)
- Redis (WSL'da: `redis-server --daemonize yes`)

### 1) O'rnatish
```bash
pnpm install
```

### 2) Backend sozlash
`backend/.env` faylini to'ldiring (`.env.example`dan nusxa). Asosiy:
```
DATABASE_URL=postgresql://postgres@127.0.0.1:5432/autobazar?schema=public
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
CONFIG_ENC_KEY=<64 hex belgi>   # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
> Bot token, kanal, karta raqami — `.env`da EMAS, **dashboarddan** kiritiladi (DB'da shifrlangan).

### 3) Migratsiya + seed
```bash
cd backend
npx prisma migrate dev
npx ts-node prisma/seed.ts     # superadmin + telegram api_id/api_hash bootstrap
```

### 4) Ishga tushirish
```bash
# Backend (terminal 1)
pnpm --filter @autobazar/backend dev      # http://localhost:3000/api/v1
# Admin (terminal 2)
pnpm --filter @autobazar/admin dev        # http://localhost:5173
```

### Kirish
- Admin: http://localhost:5173
- Email: `admin@autobazar.uz` / Parol: `Admin12345!` (`.env`dan)
- Swagger: http://localhost:3000/api/v1/docs

## Dashboarddan boshqariladi
- **Bot token** — Sozlamalar → Integratsiyalar → Telegram → Bot Token → "Botni tekshirish"
- **Telegram sessiya** (scraper) — Sozlamalar → Telegram sessiyalar → "Sessiya qo'shish" (telefon → kod → 2FA)
- **Karta raqami** (to'lov) — Sozlamalar → To'lov
- **SMS gateway** — Sozlamalar → SMS Gateway
- **Kill-switch** — Dashboard → har bir avto-jarayonni ON/OFF

## Holat (fazalar)
- [x] FAZA 0 — Monorepo skelet + infra (Prisma, JWT, RBAC, Redis, BullMQ, Swagger, exception filter)
- [x] FAZA 1 — Users + Auth + Settings/Integrations (shifrlangan config, kill-switch, Telegram sessiya login)
- [x] FAZA 2 — Admin: login, layout, dashboard, Settings UI
- [x] Listings — status machine, cursor pagination, search, moderatsiya (backend + UI)
- [x] Payments — karta-kartaga (chek + admin tasdiq), e2e tekshirilgan (backend + UI)
- [x] Channel — event-driven publisher (BullMQ worker, rate-limit, "SOTILDI" edit)
- [x] Bot — grammY (/start → e'lon berish → to'lov, mening e'lonlarim, qidiruv; token o'zgarsa avto-restart)
- [x] SMS — o'z gateway adapter, opt-out, kunlik limit, idempotency, drip sequence (worker)
- [x] Scraper — GramJS (aktiv sessiya bilan), parser (narx/yil/region/telefon) + dedupe, 11 test pass
- [x] Taksi monitoring — sessiya orqali taksi guruhlari → RidePost (from→to/vaqt/mashina) + Lead yig'ish
- [x] Real-vaqt reklama SMS — 2 kunda 1 marta, bot/guruhga a'zo bo'lsa skip (25 test pass)
- [x] SMS Studio + Taksi monitoring admin sahifalari, alohida sessiya (purpose)
- [ ] Growth — halol o'sish (cross-post, scheduling, reach analytics)
- [ ] Analytics — materialized view + 18 dashboard widget + SSE live
- [ ] Admin UI — SMS Studio + Scraper boshqaruv sahifalari
- [ ] Testlar — to'lov/sms/publish 90% coverage
