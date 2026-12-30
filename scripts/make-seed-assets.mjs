// Generates lightweight PDF handouts used by the seeded course library.
// No external dependencies: writes a valid single-page PDF 1.4 by hand.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'server', 'seed-assets');
fs.mkdirSync(outDir, { recursive: true });

function esc(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrap(line, max = 82) {
  const words = String(line).split(/\s+/);
  const out = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) out.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) out.push(cur);
  return out.length ? out : [''];
}

function makePdf({ title, subtitle, accent = '0.84 0.96 0.22', sections = [] }) {
  const ops = [];
  // Background
  ops.push('0.965 0.957 0.937 rg 0 0 595 842 re f');
  // Ink header
  ops.push('0.055 0.055 0.055 rg 0 672 595 170 re f');
  // Accent bar
  ops.push(`${accent} rg 48 792 58 7 re f`);
  // Kicker
  ops.push('BT /F1 10 Tf 1 1 1 rg 48 764 Td (JAVOHIR / ACADEMY) Tj ET');
  // Title
  const titleLines = wrap(title, 34).slice(0, 2);
  titleLines.forEach((line, i) => {
    ops.push(`BT /F1 27 Tf 1 1 1 rg 48 ${724 - i * 34} Td (${esc(line)}) Tj ET`);
  });
  // Subtitle
  ops.push(`BT /F2 11 Tf 0.82 0.82 0.82 rg 48 688 Td (${esc(subtitle)}) Tj ET`);

  let y = 624;
  for (const section of sections) {
    if (y < 90) break;
    ops.push(`BT /F1 15 Tf 0.06 0.06 0.06 rg 48 ${y} Td (${esc(section.heading)}) Tj ET`);
    y -= 24;
    for (const raw of section.lines || []) {
      const bullet = raw.startsWith('- ');
      const body = bullet ? raw.slice(2) : raw;
      const lines = wrap(body, bullet ? 78 : 84);
      lines.forEach((line, idx) => {
        if (y < 72) return;
        ops.push(`BT /F2 11 Tf 0.18 0.18 0.18 rg ${bullet ? 62 : 48} ${y} Td (${esc((bullet && idx === 0 ? '•  ' : bullet ? '    ' : '') + line)}) Tj ET`);
        y -= 17;
      });
      if (bullet) y -= 4;
    }
    y -= 14;
  }
  // Footer
  ops.push('0.055 0.055 0.055 rg 48 48 499 1 re f');
  ops.push('BT /F2 9 Tf 0.4 0.4 0.4 rg 48 32 Td (© 2026 Javohir.dev  ·  Telegram: @Javohuzyt) Tj ET');

  const stream = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objs.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefPos = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

const documents = [
  {
    file: 'lumen-brand-guidelines.pdf',
    title: 'Lumen Brand Guidelines',
    subtitle: 'Brand identity, voice and visual system — v1.0',
    accent: '1 0.55 0.25',
    sections: [
      { heading: '01. Brend mohiyati', lines: ['- Lumen — sokin, ishonchli va zamonaviy. Har bir detal foydalanuvchini xotirjam qiladi.', '- Shior: "Clear ideas, beautifully made."'] },
      { heading: '02. Rang palitrasi', lines: ['- Ink #11110F — asosiy matn va logotip', '- Paper #F2EFE8 — fon', '- Tangerine #FF6B35 — chaqiruvchi aksent', '- Lime #D7FF3F — faqat muhim holatlarda'] },
      { heading: '03. Tipografika', lines: ['- Sarlavhalar: Manrope ExtraBold, -2% tracking', '- Matn: Manrope Regular, 16/1.6', '- Aksent: Instrument Serif Italic'] },
      { heading: '04. Komponentlar', lines: ['- Tugmalar radiusi 999px, minimal balandlik 48px', '- Kartalar radiusi 24px, yumshoq soya', '- Ikonalar: 1.75px stroke, yumaloq uchlar'] },
    ],
  },
  {
    file: 'react-roadmap.pdf',
    title: 'React Roadmap',
    subtitle: 'Frontend kursi uchun 8 haftalik o‘quv rejasi',
    sections: [
      { heading: '1–2 hafta: Poydevor', lines: ['- Zamonaviy JavaScript: ES modules, async/await, destructuring', '- React komponentlari, JSX, props va state', '- Amaliyot: statik portfolio sahifasi'] },
      { heading: '3–4 hafta: Interaktivlik', lines: ['- Hooklar: useState, useEffect, useRef, useMemo', '- Formalar, validatsiya va xatoliklarni boshqarish', '- Amaliyot: vazifalar boshqaruvchisi'] },
      { heading: '5–6 hafta: Ma’lumotlar', lines: ['- REST API, loading/error holatlari, custom hooklar', '- React Router va protected sahifalar', '- Amaliyot: ob-havo va yangiliklar paneli'] },
      { heading: '7–8 hafta: Ishlab chiqarish', lines: ['- Yakuniy loyiha: e-commerce dashboard', '- Build, optimizatsiya, deploy (Vercel)', '- Code review va portfolioni taqdim etish'] },
    ],
  },
  {
    file: 'react-cheatsheet.pdf',
    title: 'React Cheatsheet',
    subtitle: 'Kundalik ishda kerak bo‘ladigan asosiy patternlar',
    sections: [
      { heading: 'Komponent va props', lines: ['- function Card({ title, children }) { return <article><h3>{title}</h3>{children}</article> }', '- Bolalar komponentdan composition uchun ishlatiladi.'] },
      { heading: 'State va effekt', lines: ['- const [items, setItems] = useState([])', '- useEffect(() => { const c = new AbortController(); load(c.signal); return () => c.abort() }, [])'] },
      { heading: 'Ro‘yxatlar va shartlar', lines: ['- items.map(item => <Row key={item.id} {...item} />)', '- {loading ? <Spinner /> : error ? <ErrorBox /> : <List />}'] },
      { heading: 'Unumdorlik', lines: ['- useMemo — qimmat hisob-kitoblar uchun', '- useCallback — barqaror funksiya referensi uchun', '- React.memo — props o‘zgarmasa qayta render qilmaslik uchun'] },
    ],
  },
  {
    file: 'python-ai-notlar.pdf',
    title: 'Python va AI: Konspekt',
    subtitle: 'LLM asosidagi mahsulot yaratish bo‘yicha amaliy qo‘llanma',
    accent: '0.3 0.58 1',
    sections: [
      { heading: '1. Python poydevori', lines: ['- Turlar, funksiyalar, comprehension va virtual muhit', '- FastAPI bilan birinchi endpoint: @app.get("/health")', '- Pydantic orqali so‘rov validatsiyasi'] },
      { heading: '2. LLM bilan ishlash', lines: ['- System prompt, temperature va token limitlari', '- Structured output: JSON schema bilan javob olish', '- Xatolarni qayta urinish (retry) va fallback strategiyasi'] },
      { heading: '3. RAG arxitekturasi', lines: ['- Hujjatlarni bo‘laklash (chunking) va embedding', '- Vektor baza: pgvector yoki Qdrant', '- Javobni manba bilan qaytarish va baholash'] },
      { heading: '4. Deploy', lines: ['- Docker, environment variables va monitoring', '- Streaming javoblar uchun SSE', '- Xarajatlarni kuzatish va caching'] },
    ],
  },
  {
    file: 'uiux-checklist.pdf',
    title: 'UI/UX Checklist',
    subtitle: 'Har bir ekranni topshirishdan oldin tekshiring',
    accent: '1 0.42 0.21',
    sections: [
      { heading: 'Vizual ierarxiya', lines: ['- Bitta ekranda bitta asosiy harakat bor', '- Sarlavha, matn va yordamchi matn kontrasti yetarli', '- 8px spacing tizimiga rioya qilingan'] },
      { heading: 'Foydalanuvchi yo‘li', lines: ['- Empty, loading, error va success holatlari chizilgan', '- Formada xato xabari maydon yonida ko‘rinadi', '- Bekor qilish va orqaga qaytish imkoniyati bor'] },
      { heading: 'Responsivlik', lines: ['- 360px dan 1440px gacha tekshirilgan', '- Bosish maydonlari kamida 44x44px', '- Matn 200% zoomda buzilmaydi'] },
      { heading: 'Accessibility', lines: ['- Kontrast AA darajasida', '- Fokus halqasi aniq ko‘rinadi', '- Rasmlarda mazmunli alt matn bor'] },
    ],
  },
  {
    file: 'figma-auto-layout.pdf',
    title: 'Figma Auto Layout',
    subtitle: '12 daqiqada professional komponent yasash',
    accent: '1 0.42 0.21',
    sections: [
      { heading: 'Asosiy tushuncha', lines: ['- Auto Layout — elementlarni avtomatik joylashtiruvchi konteyner', '- Shift + A bilan tanlangan qatlamlardan konteyner yasang'] },
      { heading: 'Sozlamalar', lines: ['- Direction: vertical yoki horizontal', '- Gap: 8 / 12 / 16 / 24 — tizimli qadamlar', '- Padding: yuqori/pastki va chap/o‘ng alohida sozlanadi'] },
      { heading: 'Responsiv komponent', lines: ['- Fill container — kenglikni ota-konteynerga moslash', '- Hug contents — kontentga qarab o‘lcham', '- Fixed — qat’iy o‘lcham'] },
      { heading: 'Mashq', lines: ['- Tugma, input, karta va navbar komponentlarini yasang', '- Variantlar: default, hover, disabled, loading'] },
    ],
  },
  {
    file: 'free-landing-guide.pdf',
    title: 'Landing Page Starter',
    subtitle: 'Bepul dars uchun qisqa yo‘riqnoma',
    sections: [
      { heading: 'Struktura', lines: ['- Hero: kuchli va aniq taklif + bitta CTA', '- Ijtimoiy isbot: mijozlar va natijalar', '- Taklif: narx, nima kiradi, kafolat', '- Tez-tez so‘raladigan savollar va yakuniy CTA'] },
      { heading: 'HTML skelet', lines: ['- <header>, <main>, <section>, <footer> teglaridan foydalaning', '- Har bir section uchun bitta h2 sarlavha', '- Rasmlarga width, height va alt atributlarini qo‘ying'] },
      { heading: 'CSS maslahatlar', lines: ['- :root ichida rang va spacing o‘zgaruvchilari', '- clamp() bilan moslashuvchan tipografika', '- Grid va Flexboxni vazifasiga qarab ishlating'] },
    ],
  },
  {
    file: 'js-cheatsheet.pdf',
    title: 'JavaScript Cheatsheet',
    subtitle: 'Kundalik kodlashda tez qo‘llanma',
    sections: [
      { heading: 'Massivlar', lines: ['- map, filter, reduce — ma’lumotni o‘zgartirish', '- find, some, every — shart bo‘yicha tekshirish', '- [...new Set(arr)] — takrorlarni olib tashlash'] },
      { heading: 'Obyektlar', lines: ['- const { name, ...rest } = user', '- Object.entries(obj).map(([k, v]) => ...)', '- structuredClone(obj) — chuqur nusxa'] },
      { heading: 'Asinxron kod', lines: ['- async/await + try/catch/finally', '- Promise.all — parallel so‘rovlar', '- AbortController — so‘rovni bekor qilish'] },
      { heading: 'DOM', lines: ['- document.querySelector, addEventListener', '- classList.toggle, dataset', '- event delegation orqali ro‘yxatlar bilan ishlash'] },
    ],
  },
];

for (const doc of documents) {
  fs.writeFileSync(path.join(outDir, doc.file), makePdf(doc));
}
console.log(`Generated ${documents.length} PDF handouts in ${outDir}`);
