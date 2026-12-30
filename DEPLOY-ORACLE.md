# Oracle Cloud Always Free VPS'ga 0 dan joylashtirish

Ushbu qo'llanma **Javohir portfolio + onlayn akademiya** saytini Oracle Cloud'ning bepul (Always Free) virtual serveriga (VPS) joylashtirishni noldan tushuntiradi. Natija: `https://130-61-10-20.sslip.io` kabi manzilda **24/7** ishlaydigan, HTTPS'li sayt. Domen sotib olish shart emas.

**Nima kerak bo'ladi:**
- Windows kompyuter (PowerShell yetarli)
- Bank kartasi (Oracle akkauntni tekshirish uchun; odatda karta vaqtincha tekshiriladi, obuna olinmaydi)
- Email va telefon raqami
- ~40–60 daqiqa vaqt

> Muhim: faqat **Always Free eligible** deb belgilangan resurslarni tanlang va "Upgrade" qilmang — shunda xarajat $0 bo'ladi.
>
> Buyruqlarda `<IP>` o'rniga VM ning public IP manzilini qo'ying (masalan `130.61.10.20`).

---

## 1-qadam. Oracle akkaunt ochish

1. https://www.oracle.com/cloud/free/ → **Start for free**.
2. Davlatni tanlang (Uzbekistan), emailni tasdiqlang.
3. Telefon raqamni tasdiqlang.
4. Karta ma'lumotlarini kiriting (Visa/Mastercard). Ba'zi mahalliy kartalar o'tmasligi mumkin — boshqa karta bilan urinib ko'ring.
5. **Home Region** ni tanlang — bu muhim, keyin o'zgartirib bo'lmaydi. O'zbekistonga yaqinlari: **Germany Central (Frankfurt)**, **Netherlands (Amsterdam)**, **Sweden (Stockholm)**, **France (Paris)**.
6. Akkaunt tayyor bo'lishini kuting (email keladi).

---

## 2-qadam. Virtual server (VM) yaratish

Oracle konsolida: **☰ → Compute → Instances → Create instance**.

- **Name:** `portfolio`
- **Image:** Edit → Canonical Ubuntu → **24.04** (22.04 ham bo'ladi)
- **Shape:** Edit → Ampere → **VM.Standard.A1.Flex**, OCPU: `1`, memory: `6 GB`. "Always Free eligible" yozuvi turishiga ishonch hosil qiling.
- **Networking:** Create new virtual cloud network; Create new public subnet; Assign a public IPv4 address: **Yes**
- **SSH keys:** **Generate a key pair for me** → private key yuklab olinadi (`ssh-key-2026-12-30.key` kabi). Uni yo'qotmang!
- **Boot volume:** standart sozlamalar qoldiring.
- **Create** ni bosing.

2–3 daqiqadan keyin holat yashil **Running** bo'ladi. **Public IP address** ustunidan IP ni yozib oling.

Agar **"Out of host capacity"** xatosi chiqsa: boshqa Availability Domain ni tanlab ko'ring yoki birozdan keyin qayta urining. Muqobil: Shape → AMD → **VM.Standard.E2.1.Micro** (Always Free, 1 GB RAM) — deyarli doim mavjud, lekin kam quvvatli (quyida swap haqida eslatma bor).

---

## 3-qadam. Windows'dan SSH bilan ulanish

PowerShell oching (`Win + X` → Terminal). Kalitni `.ssh` papkaga ko'chirib, ruxsatlarni tozalaymiz (fayl nomini o'zingiznikiga moslang):

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.ssh" | Out-Null
Move-Item "$env:USERPROFILE\Downloads\ssh-key-2026-12-30.key" "$env:USERPROFILE\.ssh\oracle.key"
icacls "$env:USERPROFILE\.ssh\oracle.key" /inheritance:r
icacls "$env:USERPROFILE\.ssh\oracle.key" /grant:r "$($env:USERNAME):R"
```

Serverga ulanamiz:

```powershell
ssh -i "$env:USERPROFILE\.ssh\oracle.key" ubuntu@<IP>
```

- Birinchi marta "Are you sure you want to continue connecting?" → `yes`.
- Foydalanuvchi nomi **ubuntu** (root emas).
- `ubuntu@...:~$` ko'rinsa — server ichidasiz.

---

## 4-qadam. Serverga Node.js o'rnatish

SSH oynasida (server ichida):

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v24.x chiqishi kerak (loyihaga 22.5+ kerak)
```

---

## 5-qadam. Loyihani serverga yuklash

**Yangi PowerShell oynasi** oching (o'z kompyuteringizda, SSH emas):

```powershell
cd "D:\Shaxsiy Portfolio"
$KEY = "$env:USERPROFILE\.ssh\oracle.key"
$IP  = "<IP>"

ssh -i $KEY ubuntu@$IP "mkdir -p /home/ubuntu/portfolio"
scp -i $KEY -C package.json package-lock.json index.html vite.config.js "ubuntu@${IP}:/home/ubuntu/portfolio/"
scp -i $KEY -C -r public src server scripts "ubuntu@${IP}:/home/ubuntu/portfolio/"
```

Bu `node_modules` va `dist` dan boshqa hamma narsani yuboradi — jumladan mavjud baza (`server/data`) va yuklamalar (`server/uploads`, ~420 MB). Yuklash bir necha daqiqa olishi mumkin.

> Lokal kompyuteringizda sayt ishlab turgan bo'lsa, avval to'xtatib qo'ying (Ctrl+C) — baza fayllari xotirjam ko'chirilsin.
>
> Faqat demo ma'lumotlar bilan toza boshlamoqchi bo'lsangiz, `server/data` va `server/uploads` ni yubormasangiz ham bo'ladi — server birinchi ishga tushganda bazani o'zi yaratadi.

Endi SSH oynasiga (serverga) qaytib:

```bash
cd /home/ubuntu/portfolio
npm ci
npm run build
```

`npm ci` 1–2 daqiqa, `npm run build` ~20–40 soniya. Xatosiz tugasa `dist/` papkasi yaratiladi.

---

## 6-qadam. `.env` fayli va admin paroli

Serverda:

```bash
cd /home/ubuntu/portfolio
openssl rand -hex 32
nano .env
```

Chiqqan uzun tasodifiy matnni `JWT_SECRET` ga qo'ying:

```ini
PORT=5174
JWT_SECRET=bu-yerga-openssl-natijasini-qo-ying
ADMIN_EMAIL=admin@javohir.dev
ADMIN_PASSWORD=BuYergaYangiKuchliParol!
```

Saqlash: `Ctrl+O` → `Enter` → `Ctrl+X`. Keyin:

```bash
chmod 600 .env
```

**Muhim:** mavjud baza ko'chirib kelingani uchun admin paroli bazada avvalgidek qolgan (`Javohir2026!`). `.env` dagi `ADMIN_PASSWORD` faqat baza **birinchi marta** yaratilayotganda ishlatiladi. Mavjud admin parolini almashtirish uchun:

```bash
node scripts/set-admin-password.mjs admin@javohir.dev "YangiKuchliParol123!"
```

---

## 7-qadam. systemd — doimiy ishlaydigan xizmat

Server qulasa yoki VM qayta yuklansa, sayt o'zi ko'tarilishi uchun:

```bash
sudo tee /etc/systemd/system/portfolio.service > /dev/null <<'EOF'
[Unit]
Description=Javohir Portfolio (Express + SQLite)
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/portfolio
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server/index.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now portfolio
sudo systemctl status portfolio --no-pager
curl -s http://localhost:5174/api/health
```

Oxirgi buyruq `{"ok":true,...}` qaytarsa — server ishlayapti.

```bash
sudo systemctl restart portfolio   # qayta ishga tushirish
sudo journalctl -u portfolio -f    # loglarni jonli ko'rish (chiqish: Ctrl+C)
```

---

## 8-qadam. Saytni internetga chiqarish (bepul HTTPS)

Domen sotib olmasdan, `sslip.io` xizmatidan foydalanamiz: IP manzildan host yasaladi. Masalan, IP `130.61.10.20` bo'lsa → manzil `https://130-61-10-20.sslip.io` (nuqtalar chiziqchaga almashtiriladi).

### 8.1. Oracle Security List — 80 va 443 portlarni ochish

Oracle konsolida: **☰ → Networking → Virtual Cloud Networks** → VCNingizni bosing → **Subnets** → public subnet → **Security Lists** → **Default Security List** → **Add Ingress Rules**. Ikkita qoida qo'shing:

| Source CIDR | IP Protocol | Destination Port Range |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

"Stateless" belgilanmagan bo'lsin.

### 8.2. Serverdagi firewall

SSH oynasida:

```bash
sudo apt install -y iptables-persistent
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

`iptables-persistent` o'rnatilayotganda "Save current IPv4/IPv6 rules?" deb so'rasa — **Yes**. Oxirida yana `save` qildik, qoidalar qayta ishga tushganda ham saqlanadi.

### 8.3. Caddy o'rnatish

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

### 8.4. Caddy sozlamasi

IPingizni nuqtalarini chiziqchaga almashtirib yozing:

```bash
sudo tee /etc/caddy/Caddyfile > /dev/null <<'EOF'
130-61-10-20.sslip.io {
    reverse_proxy 127.0.0.1:5174
}
EOF

sudo systemctl reload caddy
sudo journalctl -u caddy -n 30 --no-pager
```

Endi brauzerda `https://130-61-10-20.sslip.io` ni oching (birinchi ochilishda sertifikat olinayotganda 5–10 soniya kutish mumkin). `https://130-61-10-20.sslip.io/api/health` `{"ok":true,...}` qaytarsa — hammasi ishlayapti!

Admin panel: `https://130-61-10-20.sslip.io/admin` yoki saytda **Shift + T**.

---

## 9-qadam. Keyingi yangilanishlar

Lokalda o'zgartirish kiritgach (masalan `src/` yoki `server/`), PowerShell'da:

```powershell
cd "D:\Shaxsiy Portfolio"
$KEY = "$env:USERPROFILE\.ssh\oracle.key"
$IP  = "<IP>"

scp -i $KEY -C -r src server "ubuntu@${IP}:/home/ubuntu/portfolio/"
ssh -t -i $KEY ubuntu@$IP "cd /home/ubuntu/portfolio && npm ci && npm run build && sudo systemctl restart portfolio"
```

Faqat `server/` o'zgargan bo'lsa `npm run build` shart emas, lekin zarari yo'q.

---

## Foydali buyruqlar

```bash
sudo systemctl status portfolio        # holati
sudo systemctl restart portfolio       # qayta ishga tushirish
sudo journalctl -u portfolio -f        # loglar
df -h                                  # disk joyi
free -h                                # xotira
# Zaxira nusxa (baza + fayllar):
tar -czf ~/portfolio-backup-$(date +%F).tar.gz -C ~/portfolio server/data server/uploads
```

Zaxirani kompyuteringizga olish (PowerShell'da):

```powershell
scp -i $KEY "ubuntu@${IP}:/home/ubuntu/portfolio-backup-*.tar.gz" .
```

---

## Muammolar va yechimlar

- **"Out of host capacity"** (VM yaratishda): Ampere A1 uchun joy yo'q. Boshqa Availability Domain ni sinab ko'ring yoki keyinroq qayta urining. Muqobil — `VM.Standard.E2.1.Micro` (AMD, 1 GB RAM).
- **E2.1.Micro'da `npm run build` xotira yetmasligi**: 2 GB swap qo'shing:
  ```bash
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
  ```
- **SSH "Permission denied (publickey)"**: `ubuntu@` ishlatilganini, IP to'g'riligini va kalit fayl yo'lini tekshiring. Kalitni VM yaratishda yuklab olgansiz.
- **"UNPROTECTED PRIVATE KEY FILE"**: 3-qadamdagi `icacls` buyruqlarini bajaring.
- **Sayt ochilmayapti**: avval serverda `curl http://localhost:5174/api/health` ni tekshiring; ishlasa — Oracle Security List (80/443) va iptablesni tekshiring; Caddy logini ko'ring (`sudo journalctl -u caddy -n 50 --no-pager`).
- **Sertifikat olinmadi**: 80/443 portlar tashqaridan ochiq bo'lishi kerak. Brauzerdan `http://130-61-10-20.sslip.io` ni ochib ko'ring — HTTPS'ga avtomatik yo'naltirishi kerak.
- **Public IP o'zgarib qolsa**: Caddyfile'dagi hostni yangi IP bilan almashtirib `sudo systemctl reload caddy` qiling. Buni oldini olish uchun Oracle konsolida IP ni **Reserved public IP** qilib band qilish mumkin.
- **Admin panel "Server bilan aloqa bo'lmadi"**: `sudo systemctl status portfolio` va loglarni tekshiring; `.env` fayli joyidami?

---

## Xavfsizlik va xarajat

- **Xarajat $0 bo'lishi uchun** faqat "Always Free eligible" resurslardan foydalaning, "Upgrade" qilmang. Istasangiz Oracle'da Billing → Budgets orqali $1 limitli ogohlantirish sozlab qo'ying.
- Admin parolini `Javohir2026!` dan albatta almashtiring (6-qadam) va `JWT_SECRET` ni tasodifiy qilib qo'ying.
- `.env` faylini hech qayerga (masalan GitHub'ga) joylamang.
- **To'lovlar hozir demo**: Click/Payme tanlansa ham buyurtma darhol "paid" bo'ladi — haqiqiy pul qabul qilishdan oldin to'lov shlyuzini ulash kerak.
- Keyinchalik o'z domeningizni sotib olsangiz: domeningizni Oracle IP ga A-record qilib yo'naltiring va Caddyfile'da `130-61-10-20.sslip.io` o'rniga domeningizni yozing (`sudo systemctl reload caddy` — Caddy yangi sertifikatni o'zi oladi).
