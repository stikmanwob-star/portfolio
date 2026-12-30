// Builds small, valid ZIP starter packs for the seeded library. Zero dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'server', 'seed-assets');
fs.mkdirSync(outDir, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const dosTime = 0x6000; // 12:00
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const [name, content] of Object.entries(entries)) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.from(content, 'utf8');
    const data = zlib.deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x031e, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += 30 + nameBuf.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

const zips = {
  'nova-market-source.zip': {
    'README.md': `# Nova Market — source starter

Next.js + Stripe + PostgreSQL asosidagi e-commerce platforma uchun boshlang'ich kod to'plami.

## Ishga tushirish
1. npm install
2. .env.example dan .env yasang
3. npm run dev

Muallif: Javohir (@Javohuzyt)`,
    'package.json': JSON.stringify({ name: 'nova-market', private: true, scripts: { dev: 'next dev', build: 'next build' }, dependencies: { next: '^15.0.0', react: '^19.0.0', 'react-dom': '^19.0.0' } }, null, 2),
    'app/page.jsx': `export default function Home() {
  return (
    <main style={{ padding: 48, fontFamily: 'sans-serif' }}>
      <h1>Nova Market</h1>
      <p>Minimal, tez va sotadigan e-commerce tajribasi.</p>
    </main>
  );
}`,
    'app/cart/page.jsx': `export default function Cart() {
  return (
    <main style={{ padding: 48, fontFamily: 'sans-serif' }}>
      <h1>Savat</h1>
      <p>Stripe checkout integratsiyasi uchun namuna sahifa.</p>
    </main>
  );
}`,
    '.env.example': 'DATABASE_URL=postgresql://user:pass@localhost:5432/nova\nSTRIPE_SECRET_KEY=sk_test_...',
  },
  'atlas-travel-ui-kit.zip': {
    'README.md': `# Atlas Travel — UI Kit

Sayohat platformasi uchun ranglar, tipografika va 12 ta tayyor ekran patterni.
To'liq Figma faylini Telegram orqali so'rashingiz mumkin: @Javohuzyt`,
    'tokens.json': JSON.stringify({ color: { ink: '#0F1B2D', sky: '#6BB8FF', sand: '#F4E9D8', coral: '#FF7A59' }, radius: { card: 24, pill: 999 }, font: { display: 'Manrope', body: 'Manrope' } }, null, 2),
    'screens.txt': ['01 Onboarding', '02 Search', '03 Destination detail', '04 Booking calendar', '05 Passenger form', '06 Payment', '07 Ticket', '08 Trips', '09 Profile', '10 Saved', '11 Reviews', '12 Empty states'].join('\n'),
  },
  'react-starter.zip': {
    'README.md': `# React Starter

Kurs davomida ishlatiladigan boshlang'ich loyiha.

- npm install
- npm run dev`,
    'package.json': JSON.stringify({ name: 'react-starter', private: true, type: 'module', scripts: { dev: 'vite', build: 'vite build' }, dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' }, devDependencies: { vite: '^7.0.0', '@vitejs/plugin-react': '^5.0.0' } }, null, 2),
    'index.html': '<!doctype html>\n<html lang="uz">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>React Starter</title>\n</head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.jsx"></script>\n</body>\n</html>',
    'src/main.jsx': `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
createRoot(document.getElementById('root')).render(<App />);`,
    'src/App.jsx': `import { useState } from 'react';
export default function App() {
  const [n, setN] = useState(0);
  return (
    <main style={{ padding: 48, fontFamily: 'sans-serif' }}>
      <h1>Salom, React!</h1>
      <button onClick={() => setN(n + 1)}>Bosildi: {n}</button>
    </main>
  );
}`,
  },
  'prompt-library.zip': {
    'README.md': `# AI Prompt Library

Kursda ishlatiladigan 20 ta tayyor prompt va baholash shabloni.`,
    'prompts.txt': [
      "1. SYSTEM: Sen tajribali produkt menejerisan. Quyidagi g'oyani 5 qadamli MVP rejasiga aylantir.",
      "2. SYSTEM: Berilgan matnni 3 xil ohangda qayta yoz: rasmiy, do'stona, qisqa.",
      "3. SYSTEM: Quyidagi kodni ko'rib chiq va xatolarni ustuvorlik bo'yicha sanab chiq.",
      "4. RAG: FAQAT berilgan kontekst asosida javob ber. Kontekstda yo'q bo'lsa 'Bilmayman' deb yoz.",
    ].join('\n\n'),
    'eval-template.json': JSON.stringify({ criteria: ['aniqlik', "to'liqlik", 'ohang', 'xavfsizlik'], scale: '1-5' }, null, 2),
  },
  'figma-starter.zip': {
    'README.md': `# Figma Starter

UI/UX kursi uchun tayyor ranglar, spacing va komponent tuzilmasi.`,
    'design-tokens.json': JSON.stringify({ spacing: [4, 8, 12, 16, 24, 32, 48, 64], radius: { sm: 8, md: 16, lg: 24, pill: 999 }, colors: { paper: '#F2EFE8', ink: '#11110F', accent: '#D7FF3F' } }, null, 2),
    'component-checklist.txt': ['Button — default, hover, pressed, disabled, loading', 'Input — default, focus, error, disabled', 'Card — basic, media, pricing', 'Navbar — desktop, mobile'].join('\n'),
  },
  'free-landing-starter.zip': {
    'index.html': `<!doctype html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Birinchi landing</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main>
    <span class="pill">Bepul dars</span>
    <h1>G'oyangizni <em>bir sahifada</em> taqdim eting.</h1>
    <p>20 daqiqada yig'iladigan minimal landing shabloni.</p>
    <a class="btn" href="#aloqa">Boshlash</a>
  </main>
</body>
</html>`,
    'style.css': `* { box-sizing: border-box; }
body { margin: 0; font-family: Manrope, system-ui, sans-serif; background: #f2efe8; color: #11110f; }
main { min-height: 100vh; display: grid; place-content: center; gap: 20px; padding: 32px; max-width: 920px; margin: auto; }
.pill { justify-self: start; background: #d7ff3f; border-radius: 999px; padding: 8px 16px; font-weight: 700; }
h1 { font-size: clamp(42px, 8vw, 96px); line-height: .95; letter-spacing: -.05em; margin: 0; }
em { font-family: Georgia, serif; font-weight: 400; }
p { font-size: 20px; max-width: 520px; color: #4b4b46; }
.btn { justify-self: start; background: #11110f; color: white; text-decoration: none; padding: 16px 28px; border-radius: 999px; font-weight: 700; }`,
  },
};

for (const [name, entries] of Object.entries(zips)) {
  fs.writeFileSync(path.join(outDir, name), makeZip(entries));
}
console.log(`Generated ${Object.keys(zips).length} ZIP packs in ${outDir}`);
