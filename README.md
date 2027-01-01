# Javohir — Shaxsiy portfolio va onlayn akademiya

O‘zbek tilidagi shaxsiy portfolio va kurslar sotuvchi to‘liq veb-sayt: 3D hero, “Venom” tugmalari, generativ fon musiqasi, ro‘yxatdan o‘tish/kirish, kurs sotib olish oqimi, video pleer, shaxsiy kutubxona va alohida admin panel.

## Texnologiyalar

- **Frontend:** React 19, Vite 7, React Router 7, Framer Motion, Three.js, Lucide ikonkalari, o‘z-o‘zida joylashgan shriftlar (Manrope + Instrument Serif)
- **Backend:** Express 5, `@libsql/client` (SQLite/libSQL), JWT, `scrypt` parol xeshlash, Multer fayl yuklash
- **Ma’lumotlar bazasi:** lokal SQLite (`server/data/app.db`) yoki **Turso Cloud** (libSQL) — birinchi ishga tushirishda avtomatik yaratiladi va namunaviy ma’lumotlar bilan to‘ldiriladi. `TURSO_DATABASE_URL` berilsa, baza va yuklangan fayllar Turso’da saqlanadi (Render redeploy’ida yo‘qolmaydi).

> Talab: **Node.js 20+**. Loyiha Node 26 bilan tekshirilgan.

## Ishga tushirish

```bash
npm install

# 1) Ishlab chiqish rejimi (API :5174 + Vite :5173, /api proxy bilan)
npm run dev

# 2) Production uchun yig‘ish va ishga tushirish
npm run build
npm start            # http://localhost:5174 — API ham, sayt ham shu portda
```

Ishlab chiqishda sayt: `http://localhost:5173`, API: `http://localhost:5174`.
`npm run build` dan keyin Express `dist/` papkasini o‘zi uzatadi, shuning uchun `npm start` bilan bitta port yetarli.

### Kirish ma’lumotlari (seed)

| Rol | Email | Parol |
| --- | --- | --- |
| Admin | `admin@javohir.dev` | `Javohir2026!` |
| Demo foydalanuvchi | `aziz@demo.uz` | `demo1234` |

Boshqa demo hisoblar: `malika@demo.uz`, `sardor@demo.uz`, `dilnoza@demo.uz`, `jasur@demo.uz` (parol bir xil — `demo1234`).

Parolni ochiq sayt interfeysida ko‘rsatmang; admin panelga `http://localhost:5174/admin` orqali kiriladi.

## Admin panel

- **Ochish:** klaviaturada **Shift + T** (sahifa istalgan joyida) yoki to‘g‘ridan-to‘g‘ri `/admin` manzili. Admin tizimga kirgach, profil menyusida “Admin panel” havolasi ham chiqadi. Ommaviy saytda admin havolasi ko‘rsatilmaydi.
- **Manzil:** `/admin`. Admin bo‘lmagan foydalanuvchi admin login sahifasini ko‘radi.
- **Bo‘limlar:**
  - **Boshqaruv paneli** — foydalanuvchilar soni, daromad, xaridlar soni, o‘rtacha chek, yuklab olishlar, 6 oylik daromad grafigi, eng ko‘p sotilgan kurslar, oxirgi xaridlar.
  - **Kurslar** — kurs qo‘shish/tahrirlash/o‘chirish (narx, eski narx, daraja, kategoriya, muqova, tavsif, natijalar, teglar, “tanlangan” va “nashrda” holatlari), video darslar va materiallarni qo‘shish/o‘chirish.
  - **Portfolio** — loyihalarni qo‘shish/tahrirlash/o‘chirish; har bir loyiha ikki turdan biri: **yuklab olinadigan** (fayl majburiy) yoki **faqat ko‘rish uchun** (qulflangan, fayl berilmaydi).
  - **Tekin darsliklar** — bepul darslarni qo‘shish/tahrirlash/o‘chirish, video (havola yoki yuklangan fayl) va material biriktirish, oldindan ko‘rish.
  - **Foydalanuvchilar** — ro‘yxatdan o‘tganlar, xaridlar soni va sarflangan summa, qidiruv, faqat xaridorlar filtri.

Barcha tahrirlash formalari o‘ng tomondan chiqadigan drawer’da ochiladi; o‘chirish amallari tasdiqlash oynasi bilan.

## Sayt imkoniyatlari

- **Hero:** interaktiv Three.js 3D kompozitsiya, animatsiyali sarlavha, suzuvchi kartalar, “Venom” tugmasi (kursorga cho‘ziluvchi qora goo paypaslar).
- **Musiqa:** brauzerda generativ ambient musiqa (Web Audio API) — foydalanuvchi bosishi bilan ijro etiladi, trek tanlash va ovoz balandligi bor.
- **Portfolio:** loyiha turlari bo‘yicha filtr, loyiha tafsilotlari modali; yuklab olinadigan loyihalar faylini yuklab olish, qulflanganlari esa faqat ko‘rish rejimida (server 403 qaytaradi).
- **Kurslar:** kurs kartalari, batafsil modal (dastur, natijalar, materiallar), ro‘yxatdan o‘tish talab qilinadigan xarid oqimi, “Mening kurslarim” kutubxonasi.
- **Pleer:** video darslarni tanlash, `Range` so‘rovlari bilan oqim (streaming), xarid qilinmagan darslar uchun qulf, materiallarni yuklab olish faqat xaridorlar uchun.
- **Tekin darsliklar:** ro‘yxatdan o‘tmasdan tomosha qilish va materialni yuklab olish.
- **Bog‘lanish:** Telegram [@Javohuzyt](https://t.me/Javohuzyt), nusxa olish tugmasi.
- **Moslashuvchanlik:** mobil va desktop uchun to‘liq responsive, `prefers-reduced-motion` qo‘llab-quvvatlanadi.

## Muhim eslatmalar

- **To‘lov demo:** haqiqiy to‘lov shlyuzi ulanmagan. Checkout’da Demo / Click / Payme / Uzum / Karta usullari tanlanadi, lekin to‘lov darhol “paid” deb yoziladi va `DEMO-...` referens raqami yaratiladi. Admin daromadi faqat to‘langan xaridlarni hisoblaydi.
- **Fayllar:** lokal rejimda yuklangan rasm/video/hujjatlar `server/uploads/` ichida saqlanadi. Turso rejimida fayllar 4 MB bo‘laklarga bo‘linib `stored_files`/`file_chunks` jadvallarida saqlanadi; katta fayllar brauzerdan ham bo‘laklab yuboriladi va Render diskiga to‘liq yozilmaydi. O‘qishda (yuklab olish/video oqimi) kerakli bo‘laklar Turso’dan oqim sifatida uzatiladi. Fayllar faqat API orqali (himoyalangan/oqimli) uzatiladi — to‘g‘ridan-to‘g‘ri statik havola yo‘q. Standart chegara: video/fayl 1 GB, rasm 12 MB (env orqali o‘zgartiriladi); Turso Free’da jami 5 GB joy bor.
- **Namunaviy videolar:** barcha seed dars videolari loyiha ichida (`server/seed-assets/videos/`, `scripts/make-seed-videos.mjs` bilan ffmpeg orqali yaratilgan qisqa brendlangan titul kliplari) — sayt to‘liq internetsiz ham ishlaydi. Admin panel orqali o‘z videolaringizni yuklashingiz yoki havola kiritishingiz mumkin.
- **Ma’lumotni tiklash:** `server/data/app.db` (va `-wal`/`-shm`) hamda `server/uploads/` papkasini o‘chirib, serverni qayta ishga tushirsangiz, baza namunaviy ma’lumotlar bilan qaytadan yaratiladi.

## Muhit o‘zgaruvchilari

`.env.example` ga qarang (`.env` faylini yaratib ishlatish mumkin):

| O‘zgaruvchi | Vazifasi | Standart |
| --- | --- | --- |
| `PORT` | Server porti | `5174` |
| `JWT_SECRET` | JWT imzolash kaliti | lokal maxfiy qiymat |
| `ADMIN_EMAIL` | Admin email (birinchi seed’da) | `admin@javohir.dev` |
| `ADMIN_PASSWORD` | Admin parol (birinchi seed’da) | `Javohir2026!` |
| `DB_FILE` | Lokal SQLite fayl yo‘li | `server/data/app.db` |
| `TURSO_DATABASE_URL` | Turso Cloud libSQL URL (`libsql://...`); berilsa baza Turso’da saqlanadi | — (lokal SQLite) |
| `TURSO_AUTH_TOKEN` | Turso auth token | — |
| `MAX_UPLOAD_MB` | Video va fayllar uchun umumiy yuklash chegarasi (MB) | `1024` |
| `MAX_VIDEO_MB` | Video uchun alohida chegara (MB) | `MAX_UPLOAD_MB` |
| `MAX_FILE_MB` | Material/loyiha fayli uchun alohida chegara (MB) | `MAX_UPLOAD_MB` |
| `MAX_IMAGE_MB` | Rasm uchun chegara (MB) | `12` |

## Serverga joylashtirish (bepul 24/7)

- **Render + GitHub + Turso (bank kartasi kerak emas, redeploy’da ma’lumot saqlanadi):** [`DEPLOY-RENDER.md`](./DEPLOY-RENDER.md) — Render Free’da doimiy disk yo‘q, shuning uchun baza va fayllar Turso Cloud’da saqlanadi.
- **Oracle Cloud Always Free VPS + Caddy (doimiy disk bilan):** [`DEPLOY-ORACLE.md`](./DEPLOY-ORACLE.md) — ro‘yxatdan o‘tishda karta tekshiruvi kerak.

Admin (yoki boshqa foydalanuvchi) parolini almashtirish (`.env` dagi `TURSO_*` yoki lokal baza hisobga olinadi):

```bash
node scripts/set-admin-password.mjs admin@javohir.dev "YangiParol123!"
```

## Papka tuzilishi

```
server/            Express API, SQLite sxemasi/seed, autentifikatsiya, uploads
  uploads/         Yuklangan fayllar (rasm, video, hujjat)
  seed-assets/     Seed uchun PDF/ZIP namunalar va videos/ dagi namunaviy dars kliplari
scripts/           make-seed-videos.mjs, set-admin-password.mjs
src/
  components/      Ommaviy sayt komponentlari
  components/admin Admin panel komponentlari
  context/         Auth va Toast kontekstlari
  lib/             API, formatlash, generativ musiqa
  pages/           HomePage, AdminPage
  styles/          base.css, site.css, admin.css
public/assets/img/ Mahalliy rasmlar
```
