# Render + GitHub + Turso — bepul, karta kerak emas, redeploy'da ma'lumot saqlanadi

Saytni **Render Free** (sayt + API) va **Turso Cloud** (baza + yuklangan fayllar) orqali joylashtiramiz. Ikkalasi ham **$0**, **bank kartasi talab qilinmaydi**. Endi har `git push` (avtomatik redeploy), restart yoki uyqudan uyg'onishda ham ro'yxatdan o'tgan foydalanuvchilar, xaridlar, admin o'zgarishlari, yuklangan rasm/video/hujjatlar **saqlanib qoladi**.

Natija: `https://javohir-portfolio-academy.onrender.com` kabi manzil.

## Qanday ishlaydi

```
Brauzer → Render (sayt + Express API) ↔ Turso Cloud (libSQL baza + fayl bo'laklari)
```

- Render'ning lokal fayl tizimi vaqtinchalik — u faqat kesh. Har build'da `dist/` qaytadan yig'iladi.
- Ma'lumotlar (SQLite jadvallari + yuklangan rasm/video/hujjatlar `stored_files` va `file_chunks` jadvallarida, 4 MB bo'laklarda) Turso'da turadi.
- Sayt birinchi marta Turso'ga ulanganda baza bo'sh bo'ladi va u avtomatik demo kontent bilan to'ldiriladi. Keyingi restart/redeploy'larda seed **qayta ishlamaydi** — hamma ma'lumot joyida qoladi.
- Katta fayllar brauzerdan 4 MB bo'laklab yuboriladi va to'g'ridan-to'g'ri Turso'ga yoziladi; o'qishda (yuklab olish/video oqimi) kerakli bo'laklar Turso'dan oqim sifatida uzatiladi.

## Avval bilib qo'yish kerak (cheklovlar)

- **Turso Free:** 100 ta baza, **5 GB** umumiy saqlash, oyiga 500 mln qator o'qish / 10 mln qator yozish. Karta kerak emas. Bu loyiha uchun yetarli.
- **Yuklanadigan fayl chegarasi:** standart bo'yicha bitta video yoki fayl (ZIP, PDF va h.k.) **1 GB** gacha, rasm **12 MB** gacha. Katta fayllar 4 MB bo'laklab yuklanadi — 80 MB/20 MB kabi eski cheklovlar olib tashlangan. Chegarani `MAX_UPLOAD_MB` (yoki alohida `MAX_VIDEO_MB` / `MAX_FILE_MB`, rasm uchun `MAX_IMAGE_MB`) env o'zgaruvchilari bilan o'zgartirish mumkin. Turso Free jami **5 GB** joy beradi — barcha yuklangan fayllar shunga sig'ishi kerak, shuning uchun cheksiz emas.
- Lokal `server/uploads/` dagi 2 ta 208 MB video GitHub'ga ham, Turso'ga ham tushmaydi — ular saytning asl demo kontenti bilan almashtiriladi.
- **Render Free:** 0.1 CPU / 512 MB RAM, 15 daqiqa harakat bo'lmasa uxlaydi (ping bilan uyg'oq tutamiz), oyiga 750 soat.
- To'lovlar hozircha demo — Click/Payme tanlansa ham darhol "paid" bo'ladi.

---

## 1. Git o'rnatish (Windows)

Hozir kompyuterda Git yo'q. PowerShell'da:

```powershell
winget install --id Git.Git -e --source winget
```

O'rnatgach PowerShell oynasini yopib, yangisini oching va tekshiring:

```powershell
git --version
git config --global user.name "Ismingiz"
git config --global user.email "sizning@email.uz"
```

## 2. GitHub'da bo'sh repo yaratish

1. https://github.com → kirish/ro'yxatdan o'tish.
2. **New repository**.
3. **Repository name:** `portfolio` (yoki boshqa nom).
4. Private yoki Public — farqi yo'q (Private bo'lsa Render'ga ruxsat berasiz).
5. "Add a README", ".gitignore", "license" checkbox'larini **belgilamang** — repo bo'sh bo'lsin.
6. **Create repository**.

## 3. Turso Cloud'da baza yaratish (bepul, kartasiz)

1. https://turso.tech → **Sign up / Get Started** (GitHub yoki email bilan; karta so'ralmaydi) → dashboard: https://app.turso.tech
2. **Create Database**:
   - **Name:** `javohir-portfolio`
   - **Engine / Turi:** **libSQL** (bu juda muhim — URL `libsql://...` bilan boshlanishi kerak; yangi "Turso Database" dvigateli `turso://` beradi va bizning kod u bilan ishlamaydi).
   - **Region:** Frankfurt yoki O'zbekistonga eng yaqin Yevropa hududi.
3. Baza sahifasida **Database URL** ni nusxa oling:
   ```
   libsql://javohir-portfolio-<org>.turso.io
   ```
4. **Auth token** yarating: baza sahifasida **Connect** yoki **Tokens** bo'limi → **Create Token** → nusxa oling (odatda `eyJ...` bilan boshlanadi). Bu maxfiy kalit — hech kimga ko'rsatmang va GitHub'ga qo'ymang.

> Agar `libsql://` URL yoki token tugmasi ko'rinmasa — menga yozing, birga topamiz. Dashboard'da "Turso" dvigateli tanlangan bo'lsa, **libSQL** dvigateli bilan qayta yarating.

## 4. Loyihani GitHub'ga yuborish

PowerShell'da (loyiha papkasida):

```powershell
cd "D:\Shaxsiy Portfolio"
git init -b main
git add .
git status
```

`git status` ro'yxatida `node_modules/`, `dist/`, `server/data/`, `server/uploads/`, `.env` **bo'lmasligi** kerak (ular `.gitignore` bilan chiqarib tashlangan). Keyin:

```powershell
git commit -m "Birinchi versiya: portfolio va akademiya"
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

`<username>` — GitHub foydalanuvchi nomingiz, `<repo>` — repo nomi (masalan `portfolio`).

Birinchi `git push` paytida brauzer/Git Credential Manager oynasi ochiladi — GitHub hisobingiz bilan kiring ("Sign in with your browser"). Keyingi safar parol so'ralmaydi.

## 5. Render'da deploy qilish

1. https://render.com → **Sign Up / Get Started** → **GitHub** bilan kiring (karta so'ramaydi).
2. **New +** → **Blueprint**.
3. GitHub repo'ngizni tanlang (ruxsat so'ralsa — Authorize/Install qiling).
4. Render repo ildizidagi `render.yaml` ni o'qiydi. Quyidagilar so'raladi:
   - **`ADMIN_PASSWORD`** — admin panel uchun kuchli parol (login: `admin@javohir.dev`).
   - **`TURSO_DATABASE_URL`** — 3-qadamdagi `libsql://...` URL.
   - **`TURSO_AUTH_TOKEN`** — 3-qadamdagi token (`eyJ...`).
5. **Apply / Deploy** ni bosing. Build: `npm ci` → `npm run build` → server ishga tushishi. Birinchi build 2–5 daqiqa.
6. Status **Live** bo'lgach, yuqorida havola chiqadi: masalan `https://javohir-portfolio-academy.onrender.com` (nom band bo'lsa oxiriga harflar qo'shiladi — aniq manzil Dashboard'da ko'rinadi).

**Tekshirish (eng muhimi):**

- `https://<manzil>/api/health` → shunday javob bo'lishi kerak:
  ```json
  {"ok":true,"time":"...","db":"turso","blobs":true}
  ```
  `"db":"turso"` va `"blobs":true` — Turso ulangan, ma'lumotlar endi redeploy'da yo'qolmaydi.
  Agar `"db":"local"` chiqsa — Turso URL/token yetib bormagan (nomi xato yoki bo'sh). Render → xizmat → **Environment** bo'limida tekshirib, **Save changes** qiling.
- Admin panel: `https://<manzil>/admin` yoki saytda **Shift + T**. Login: `admin@javohir.dev`, parol: siz kiritgan `ADMIN_PASSWORD`.
- **Persist test:** admin panelda biror narsani o'zgartiring (masalan, yangi loyiha qo'shing yoki rasm yuklang) → Render Dashboard → xizmatingiz → **Manual Deploy** → **Deploy latest commit** → tugagach sahifani yangilang: o'zgartirish joyida turishi kerak.

### Turso'ni keyinroq qo'shsangiz

Agar Blueprint paytida Turso qiymatlarini bo'sh qoldirgan bo'lsangiz: Render Dashboard → xizmatingiz → **Environment** → **Add Environment Variable** → `TURSO_DATABASE_URL` va `TURSO_AUTH_TOKEN` ni kiriting → **Save changes** (avtomatik redeploy bo'ladi). O'shanda Turso'da yangi (bo'sh) baza demo kontent bilan to'ldiriladi; Render'ning eski vaqtinchalik bazasidagi ma'lumotlar u yerga avtomatik ko'chmaydi.

### Agar Blueprint bilan muammo bo'lsa — qo'lda sozlash

Render'da **New + → Web Service** → repo tanlang, so'ng:

| Sozlama | Qiymat |
|---|---|
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `node server/index.js` |
| Instance Type | **Free** |
| Region | Frankfurt |
| Environment Variables | `NODE_VERSION`=`24.24.0`; `JWT_SECRET`=uzun tasodifiy matn; `ADMIN_EMAIL`=`admin@javohir.dev`; `ADMIN_PASSWORD`=kuchli parol; `TURSO_DATABASE_URL`=`libsql://...`; `TURSO_AUTH_TOKEN`=`eyJ...` |

→ **Create Web Service**.

## 6. 24/7 uyg'oq turishi uchun bepul ping

Render Free 15 daqiqa harakat bo'lmasa uxlab qoladi. Bepul monitoring xizmati har 10 daqiqada `/api/health` ga so'rov yuborib tursa, servis uyg'oq qoladi (bir vaqtda Turso ham "tirik" bo'lib turadi):

- **cron-job.org** (email bilan ro'yxatdan o'tish, karta kerak emas):
  - Create cronjob → URL: `https://<manzil>/api/health`
  - Schedule: `*/10 * * * *` (har 10 daqiqada) → Save.
- Yoki **UptimeRobot**: HTTP(s) monitor, interval 5 daqiqa, URL: `https://<manzil>/api/health`.

> 31 kunlik oy = 744 soat, Render oyiga 750 soat beradi — bitta xizmatga yetadi. Bir nechta Free web service yaratmang.

## 7. Keyingi yangilanishlar va admin parol

Kodni o'zgartirib push qilsangiz, Render avtomatik qayta deploy qiladi, **Turso'dagi ma'lumotlar joyida qoladi**:

```powershell
git add .
git commit -m "O'zgarish tavsifi"
git push
```

Render'dagi `ADMIN_PASSWORD` env faqat **birinchi seed**da ishlaydi (Turso bazasi bo'sh bo'lganda). Keyin admin parolini almashtirish uchun loyiha ildizida `.env` fayl yarating (GitHub'ga tushmaydi):

```
TURSO_DATABASE_URL=libsql://...
TURSO_AUTH_TOKEN=eyJ...
```

va ishga tushiring:

```powershell
node scripts/set-admin-password.mjs admin@javohir.dev "YangiParol123!"
```

Parol darhol Turso'da yangilanadi — redeploy shart emas.

## 8. Foydali

- **Render loglar:** Dashboard → xizmatingiz → **Logs**.
- **Env o'zgartirish:** Render Dashboard → **Environment** → tahrirlab **Save changes** (avtomatik redeploy; Turso ma'lumotlari saqlanadi).
- **Turso limitlari:** https://app.turso.tech → bazangiz → Usage (5 GB saqlash, oylik o'qish/yozish).
- **Zaxira nusxa:** Turso dashboard'dagi baza sahifasidan dump/backup olish mumkin yoki vaqti-vaqtiyla `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` bilan `turso db export` (WSL orqali).
- **To'xtatish/o'chirish:** Render Dashboard → **Settings** → Delete Web Service (GitHub repo qoladi); Turso'dagi bazani ham xohlasangiz o'chirasiz.
- **Lokal ishlatish:** `.env` da Turso qiymatlari bo'lmasa, sayt avvalgidek lokal `server/data/app.db` va `server/uploads/` bilan ishlaydi (lokal demo uchun qulay).
