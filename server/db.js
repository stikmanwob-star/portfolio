import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = __dirname;
export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const SEED_DIR = path.join(__dirname, 'seed-assets');

fs.mkdirSync(DATA_DIR, { recursive: true });
for (const dir of ['images', 'videos', 'files']) {
  fs.mkdirSync(path.join(UPLOADS_DIR, dir), { recursive: true });
}

// TURSO_DATABASE_URL berilgan bo'lsa — baza (va yuklangan fayllar) Turso'da saqlanadi,
// shuning uchun Render qayta deploy qilganda ham ma'lumotlar yo'qolmaydi.
// Berilmagan bo'lsa — avvalgidek lokal SQLite fayl ishlatiladi.
const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
export const DB_MODE = tursoUrl ? 'turso' : 'local';
export const BLOB_STORAGE = Boolean(tursoUrl) || process.env.BLOB_STORAGE === '1';

const localDbFile = path.resolve(process.env.DB_FILE || path.join(DATA_DIR, 'app.db'));
const client = tursoUrl
  ? createClient({ url: tursoUrl, authToken: tursoToken || undefined })
  : createClient({ url: `file:${localDbFile.replace(/\\/g, '/')}` });

// Seed paytida barcha so'rovlar bitta tranzaksiya orqali ketadi.
let runner = client;

export async function dbGet(sql, ...args) {
  const result = await runner.execute({ sql, args });
  return result.rows.length ? { ...result.rows[0] } : undefined;
}

export async function dbAll(sql, ...args) {
  const result = await runner.execute({ sql, args });
  return result.rows.map((row) => ({ ...row }));
}

export async function dbRun(sql, ...args) {
  const result = await runner.execute({ sql, args });
  return { changes: Number(result.rowsAffected), lastInsertRowid: Number(result.lastInsertRowid) };
}

export async function closeDb() {
  try { client.close(); } catch { /* ignore */ }
}

try {
  await client.execute('PRAGMA foreign_keys = ON');
} catch {
  // Masofaviy muhitda PRAGMA rad etilishi mumkin — muhim emas, bog'liq yozuvlarni qo'lda o'chiramiz.
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL DEFAULT 0,
    old_price INTEGER,
    level TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    cover TEXT NOT NULL DEFAULT '',
    outcomes TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    featured INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS course_videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT,
    file TEXT,
    original_name TEXT,
    duration TEXT NOT NULL DEFAULT '',
    is_preview INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS course_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT,
    file TEXT,
    original_name TEXT,
    size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS free_lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration TEXT NOT NULL DEFAULT '',
    cover TEXT NOT NULL DEFAULT '',
    video_url TEXT,
    video_file TEXT,
    video_original_name TEXT,
    material_title TEXT NOT NULL DEFAULT '',
    material_file TEXT,
    material_original_name TEXT,
    material_size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS portfolio (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    client_type TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    cover TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    year TEXT NOT NULL DEFAULT '',
    demo_url TEXT NOT NULL DEFAULT '',
    downloadable INTEGER NOT NULL DEFAULT 0,
    file TEXT,
    original_name TEXT,
    file_size INTEGER NOT NULL DEFAULT 0,
    downloads INTEGER NOT NULL DEFAULT 0,
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'paid',
    payment_method TEXT NOT NULL DEFAULT 'demo',
    payment_ref TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, course_id)
  )`,
  // Eski format: bitta fayl bitta BLOB sifatida (moslik uchun o'qiladi, yangi yuklamalar bo'laklarda saqlanadi).
  `CREATE TABLE IF NOT EXISTS file_blobs (
    name TEXT PRIMARY KEY,
    data BLOB NOT NULL,
    size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  // Katta fayllar bo'laklab (chunk) saqlanadi — xotira va so'rov hajmi oshib ketmasligi uchun.
  `CREATE TABLE IF NOT EXISTS stored_files (
    name TEXT PRIMARY KEY,
    size INTEGER NOT NULL DEFAULT 0,
    chunks INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS file_chunks (
    name TEXT NOT NULL,
    idx INTEGER NOT NULL,
    data BLOB NOT NULL,
    PRIMARY KEY (name, idx)
  )`,
];

for (const statement of SCHEMA) await client.execute(statement);

export function nowIso() {
  return new Date().toISOString();
}

export function parseJsonArray(value, fallback = []) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// Fayllar: lokal kesh (server/uploads) + Turso'dagi bloblar
// ---------------------------------------------------------------------------
function blobKey(folder, filename) {
  return `${folder}/${filename}`;
}

function copySeedDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const dest = path.join(destDir, entry.name);
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(srcDir, entry.name), dest);
  }
}

// Namunaviy fayllarni har doim lokal keshega qo'yamiz (baza qayta seed qilinmasa ham).
export function ensureSeedFiles() {
  copySeedDir(SEED_DIR, path.join(UPLOADS_DIR, 'files'));
  copySeedDir(path.join(SEED_DIR, 'videos'), path.join(UPLOADS_DIR, 'videos'));
}
ensureSeedFiles();

// Har bir bo'lak (chunk) hajmi. Katta fayllar kichik bo'laklarga bo'lib yuboriladi —
// shunda xotirada butun fayl saqlanmaydi va bitta so'rov hajmi katta bo'lmaydi.
// Bu qiymat o'zgarmas bo'lishi shart: eski saqlangan bo'laklarni o'qishda ham shu ishlatiladi.
export const BLOB_CHUNK_BYTES = 4 * 1024 * 1024;

function unlinkQuiet(file) {
  try { fs.unlinkSync(file); } catch { /* ignore */ }
}

async function writeLocalAtomically(full, writeFn) {
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const temp = `${full}.${crypto.randomBytes(4).toString('hex')}.part`;
  try {
    await writeFn(temp);
    try {
      fs.renameSync(temp, full);
    } catch {
      // Boshqa so'rov allaqachon yozib ulgurgan bo'lishi mumkin.
      unlinkQuiet(temp);
    }
  } catch (error) {
    unlinkQuiet(temp);
    throw error;
  }
  return fs.existsSync(full) ? full : null;
}

function writeOldBlob(full, data) {
  return writeLocalAtomically(full, (temp) => fs.promises.writeFile(temp, Buffer.from(data)));
}

function writeChunkedBlob(full, key, chunks) {
  return writeLocalAtomically(full, async (temp) => {
    const fd = fs.openSync(temp, 'w');
    try {
      const batchSize = 4;
      for (let start = 0; start < chunks; start += batchSize) {
        const end = Math.min(chunks, start + batchSize);
        const pending = [];
        for (let idx = start; idx < end; idx += 1) {
          pending.push(dbGet('SELECT data FROM file_chunks WHERE name = ? AND idx = ?', key, idx));
        }
        const rows = await Promise.all(pending);
        for (let i = 0; i < rows.length; i += 1) {
          const data = rows[i]?.data;
          if (!data) throw new Error(`Fayl bo‘lagi topilmadi: ${key}#${start + i}`);
          fs.writeSync(fd, Buffer.from(data));
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  });
}

// Lokal faylni Turso'ga bo'laklab yozadi (faqat BLOB_STORAGE yoqilganda).
export async function persistStoredFile(folder, filename) {
  if (!BLOB_STORAGE) return;
  const full = path.join(UPLOADS_DIR, folder, filename);
  let stat;
  try {
    stat = await fs.promises.stat(full);
  } catch {
    return;
  }
  const key = blobKey(folder, filename);
  const chunkCount = Math.ceil(stat.size / BLOB_CHUNK_BYTES);
  const handle = await fs.promises.open(full, 'r');
  try {
    // Eski formatdagi yozuv yoki shu nomdagi eski bo'laklarni tozalaymiz.
    await client.execute({ sql: 'DELETE FROM file_blobs WHERE name = ?', args: [key] });
    await client.execute({ sql: 'DELETE FROM file_chunks WHERE name = ?', args: [key] });
    await client.execute({ sql: 'DELETE FROM stored_files WHERE name = ?', args: [key] });

    const buffer = Buffer.allocUnsafe(BLOB_CHUNK_BYTES);
    for (let idx = 0; idx < chunkCount; idx += 1) {
      const { bytesRead } = await handle.read(buffer, 0, BLOB_CHUNK_BYTES, idx * BLOB_CHUNK_BYTES);
      if (bytesRead <= 0) break;
      // new Uint8Array(...) nusxa oladi — buffer keyingi bo'lak uchun qayta ishlatiladi.
      await client.execute({
        sql: 'INSERT INTO file_chunks (name, idx, data) VALUES (?, ?, ?)',
        args: [key, idx, new Uint8Array(buffer.subarray(0, bytesRead))],
      });
    }
    await client.execute({
      sql: 'INSERT INTO stored_files (name, size, chunks, created_at) VALUES (?, ?, ?, ?)',
      args: [key, stat.size, chunkCount, nowIso()],
    });
  } catch (error) {
    try {
      await client.execute({ sql: 'DELETE FROM file_chunks WHERE name = ?', args: [key] });
      await client.execute({ sql: 'DELETE FROM stored_files WHERE name = ?', args: [key] });
    } catch { /* ignore */ }
    throw error;
  } finally {
    await handle.close();
  }
}

export async function deleteStoredBlob(folder, filename) {
  if (!BLOB_STORAGE || !filename) return;
  const key = blobKey(folder, filename);
  await dbRun('DELETE FROM file_blobs WHERE name = ?', key);
  await dbRun('DELETE FROM file_chunks WHERE name = ?', key);
  await dbRun('DELETE FROM stored_files WHERE name = ?', key);
}

// Fayl lokalda bo'lmasa (masalan, yangi Render instansiyasi), Turso'dan yuklab keshega qo'yadi.
export async function ensureStoredFile(folder, filename) {
  if (!filename) return null;
  const safe = path.basename(filename);
  if (!safe || safe !== filename) return null;
  const full = path.join(UPLOADS_DIR, folder, safe);
  if (fs.existsSync(full)) return full;
  if (!BLOB_STORAGE) return null;
  const key = blobKey(folder, safe);

  const meta = await dbGet('SELECT chunks FROM stored_files WHERE name = ?', key);
  if (meta) return writeChunkedBlob(full, key, Number(meta.chunks) || 0);

  // Eski formatdagi (bitta BLOB) fayllar bilan moslik.
  const row = await dbGet('SELECT data FROM file_blobs WHERE name = ?', key);
  if (!row?.data) return null;
  return writeOldBlob(full, row.data);
}

// Fayl haqida ma'lumot (lokal keshda bo'lmasa ham — Turso'dagi metadatadan).
export async function storedFileInfo(folder, filename) {
  if (!filename) return null;
  const safe = path.basename(filename);
  if (!safe || safe !== filename) return null;
  const full = path.join(UPLOADS_DIR, folder, safe);
  try {
    const stat = await fs.promises.stat(full);
    if (stat.isFile()) return { file: safe, size: stat.size, storage: 'local' };
  } catch { /* local cache'da yo'q */ }
  if (!BLOB_STORAGE) return null;
  const key = blobKey(folder, safe);
  const meta = await dbGet('SELECT size, chunks FROM stored_files WHERE name = ?', key);
  if (meta) {
    return { file: safe, size: Number(meta.size) || 0, chunks: Number(meta.chunks) || 0, storage: 'chunks' };
  }
  const old = await dbGet('SELECT size FROM file_blobs WHERE name = ?', key);
  if (old) return { file: safe, size: Number(old.size) || 0, storage: 'blob' };
  return null;
}

// Bo'laklab yuklash: bitta bo'lakni to'g'ridan-to'g'ri Turso'ga yozish.
export async function saveStoredChunk(folder, filename, index, data) {
  if (!BLOB_STORAGE) throw new Error('Bo‘laklab saqlash faqat Turso rejimida ishlaydi');
  const key = blobKey(folder, filename);
  const bytes = new Uint8Array(data);
  await dbRun(
    'INSERT OR REPLACE INTO file_chunks (name, idx, data) VALUES (?, ?, ?)',
    key, index, bytes,
  );
}

// Bo'laklab yuklash tugagach — fayl metadatasi yoziladi.
export async function finalizeStoredChunks(folder, filename, size, chunks) {
  if (!BLOB_STORAGE) return;
  const key = blobKey(folder, filename);
  const row = await dbGet('SELECT COUNT(*) AS c FROM file_chunks WHERE name = ?', key);
  if (Number(row?.c || 0) !== chunks) throw new Error('Fayl bo‘laklari to‘liq saqlanmadi');
  await dbRun('DELETE FROM file_blobs WHERE name = ?', key);
  await dbRun(
    `INSERT INTO stored_files (name, size, chunks, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET size = excluded.size, chunks = excluded.chunks, created_at = excluded.created_at`,
    key, size, chunks, nowIso(),
  );
}

// Turso'dagi faylni to'liq lokal diskka yozmasdan, kerakli oraliqni oqim sifatida o'qish.
// start/end — fayl ichidagi baytlar (ikkalasi ham kiradi), 0 <= start <= end < size.
export async function openStoredFileStream(folder, filename, start, end) {
  if (!filename) return null;
  const safe = path.basename(filename);
  if (!safe || safe !== filename) return null;
  const full = path.join(UPLOADS_DIR, folder, safe);
  if (fs.existsSync(full)) {
    if (start > end) return Readable.from([]);
    return fs.createReadStream(full, { start, end });
  }
  if (!BLOB_STORAGE) return null;
  const key = blobKey(folder, safe);
  const meta = await dbGet('SELECT chunks FROM stored_files WHERE name = ?', key);
  if (meta) {
    const chunks = Number(meta.chunks) || 0;
    const first = Math.floor(start / BLOB_CHUNK_BYTES);
    const last = Math.min(chunks - 1, Math.floor(end / BLOB_CHUNK_BYTES));
    if (first > last) return Readable.from([]);
    return Readable.from((async function* streamChunks() {
      let current = await dbGet('SELECT data FROM file_chunks WHERE name = ? AND idx = ?', key, first);
      for (let idx = first; idx <= last; idx += 1) {
        const nextPromise = idx < last
          ? dbGet('SELECT data FROM file_chunks WHERE name = ? AND idx = ?', key, idx + 1)
          : null;
        if (!current?.data) throw new Error(`Fayl bo‘lagi topilmadi: ${key}#${idx}`);
        const buf = Buffer.from(current.data);
        const sliceStart = idx === first ? start - idx * BLOB_CHUNK_BYTES : 0;
        const sliceEnd = idx === last ? end - idx * BLOB_CHUNK_BYTES + 1 : buf.length;
        if (sliceEnd > sliceStart) yield buf.subarray(sliceStart, Math.min(sliceEnd, buf.length));
        if (nextPromise) current = await nextPromise;
      }
    })());
  }
  const row = await dbGet('SELECT data FROM file_blobs WHERE name = ?', key);
  if (!row?.data) return null;
  const buffer = Buffer.from(row.data);
  return Readable.from([buffer.subarray(start, end + 1)]);
}

function monthsAgo(months, day = 12, hour = 11) {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth() - months, Math.min(day, 28), hour, 24, 0).toISOString();
}

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function copySeedAsset(assetName) {
  const src = path.join(SEED_DIR, assetName);
  const dest = path.join(UPLOADS_DIR, 'files', assetName);
  if (fs.existsSync(src) && !fs.existsSync(dest)) fs.copyFileSync(src, dest);
  return {
    file: assetName,
    size: fs.existsSync(dest) ? fs.statSync(dest).size : 0,
  };
}

// Bundled sample clips (server/seed-assets/videos, generated by scripts/make-seed-videos.mjs).
// They are copied to uploads/videos and streamed through the protected API routes,
// so the demo works fully offline.
function copySeedVideo(fileName) {
  const src = path.join(SEED_DIR, 'videos', fileName);
  const dest = path.join(UPLOADS_DIR, 'videos', fileName);
  if (fs.existsSync(src) && !fs.existsSync(dest)) fs.copyFileSync(src, dest);
  return fs.existsSync(dest) ? fileName : null;
}

async function seedDatabase() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@javohir.dev').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Javohir2026!';
  const demoPassword = hashPassword('demo1234');

  const insertUser = (name, email, passwordHash, role, createdAt) => dbRun(
    'INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
    name, email, passwordHash, role, createdAt,
  );

  await insertUser('Javohir', adminEmail, hashPassword(adminPassword), 'admin', daysAgo(220));
  await insertUser('Aziz Karimov', 'aziz@demo.uz', demoPassword, 'user', daysAgo(150));
  await insertUser('Malika Rasulova', 'malika@demo.uz', demoPassword, 'user', daysAgo(126));
  await insertUser('Sardor Bekmurodov', 'sardor@demo.uz', demoPassword, 'user', daysAgo(98));
  await insertUser('Dilnoza Yo‘ldosheva', 'dilnoza@demo.uz', demoPassword, 'user', daysAgo(64));
  await insertUser('Jasur Toshmatov', 'jasur@demo.uz', demoPassword, 'user', daysAgo(22));
  const userIds = Object.fromEntries((await dbAll('SELECT id, email FROM users WHERE role = ?', 'user')).map((u) => [u.email, u.id]));

  const insertCourse = (course, created) => dbRun(`
    INSERT INTO courses (title, subtitle, description, price, old_price, level, category, cover, outcomes, tags, featured, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, course.title, course.subtitle, course.description, course.price, course.old_price, course.level, course.category,
  course.cover, JSON.stringify(course.outcomes), JSON.stringify(course.tags), course.featured ? 1 : 0, 1, created, created);

  const insertVideo = (courseId, title, file, originalName, duration, isPreview, createdAt) => dbRun(
    'INSERT INTO course_videos (course_id, title, file, original_name, duration, is_preview, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    courseId, title, file, originalName, duration, isPreview, createdAt,
  );

  const insertMaterial = (courseId, title, file, originalName, size, createdAt) => dbRun(
    'INSERT INTO course_materials (course_id, title, file, original_name, size, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    courseId, title, file, originalName, size, createdAt,
  );

  async function addCourse(course, videos, materials, createdDaysAgo, videoFile) {
    const created = daysAgo(createdDaysAgo);
    const info = await insertCourse(course, created);
    const id = info.lastInsertRowid;
    for (let i = 0; i < videos.length; i += 1) {
      const v = videos[i];
      await insertVideo(id, v[0], copySeedVideo(videoFile), videoFile, v[1], v[2] ? 1 : 0, daysAgo(createdDaysAgo - 1));
    }
    for (const m of materials) {
      const { file, size } = copySeedAsset(m[1]);
      await insertMaterial(id, m[0], file, m[2] || m[1], size, daysAgo(createdDaysAgo - 1));
    }
    return id;
  }

  const frontendId = await addCourse(
    {
      title: 'React va Zamonaviy Frontend',
      subtitle: 'Noldan ishlab chiqarish darajasigacha: React, API’lar va real loyihalar.',
      description: 'Frontend’ni noldan o‘rganib, ish beruvchilar hayratlanadigan darajaga chiqing. Kurs davomida siz nafaqat React’ni, balki toza arxitektura, API bilan ishlash, responsiv dizayn va deploy jarayonlarini ham o‘zlashtirasiz. Har bir modul amaliy loyiha bilan mustahkamlanadi.',
      price: 1290000,
      old_price: 1690000,
      level: 'Boshlang‘ich → O‘rta',
      category: 'Frontend',
      cover: '/assets/img/course-frontend.jpg',
      outcomes: [
        'React 19 va zamonaviy hooklarni chuqur o‘zlashtirasiz',
        'Real API’lar bilan ishlaydigan ilovalar yasaysiz',
        'Portfolio uchun 3 ta tugallangan loyiha',
        'Deploy, optimizatsiya va code review ko‘nikmalari',
      ],
      tags: ['React', 'JavaScript', 'Tailwind'],
      featured: 0,
    },
    [
      ['Kirish: kurs xaritasi va muhitni sozlash', '08:24', true],
      ['Komponentlar, props va state bilan tanishuv', '24:10', false],
      ['Hooklar: useState, useEffect, useMemo', '31:45', false],
      ['API bilan ishlash va custom hooklar', '27:30', false],
      ['Yakuniy loyiha: e-commerce dashboard', '48:12', false],
    ],
    [
      ['Kurs roadmap (PDF)', 'react-roadmap.pdf', 'React Roadmap 2026.pdf'],
      ['Starter kodlar (ZIP)', 'react-starter.zip', 'react-starter.zip'],
      ['React cheatsheet (PDF)', 'react-cheatsheet.pdf', 'React Cheatsheet.pdf'],
    ],
    70,
    'v-frontend.mp4',
  );

  const aiId = await addCourse(
    {
      title: 'Python va AI Muhandisligi',
      subtitle: 'Python asoslaridan LLM va aqlli botlar yasashgacha amaliy yo‘l.',
      description: 'Sun’iy intellekt mahsulotlarini yaratishni amalda o‘rganing. Python, FastAPI, OpenAI API, RAG arxitekturasi va vektor bazalar bilan ishlaysiz. Kurs yakunida o‘z AI yordamchingizni yaratib, internetga joylashtirasiz.',
      price: 1490000,
      old_price: 1990000,
      level: 'O‘rta',
      category: 'AI & Backend',
      cover: '/assets/img/course-ai.jpg',
      outcomes: [
        'Python va FastAPI yordamida backend qurasiz',
        'OpenAI API bilan ishlaydigan botlar yasaysiz',
        'RAG va vektor bazalarni amalda qo‘llaysiz',
        'AI mahsulotni deploy qilib, xarajatni nazorat qilasiz',
      ],
      tags: ['Python', 'OpenAI', 'FastAPI'],
      featured: 1,
    },
    [
      ['Python poydevori va virtual muhit', '18:50', true],
      ['FastAPI bilan birinchi API', '29:15', false],
      ['LLM: promptlar va structured output', '36:40', false],
      ['RAG: hujjatlar bilan aqlli qidiruv', '42:05', false],
    ],
    [
      ['Konspekt: Python va AI (PDF)', 'python-ai-notlar.pdf', 'Python va AI konspekt.pdf'],
      ['Prompt kutubxonasi (ZIP)', 'prompt-library.zip', 'prompt-library.zip'],
    ],
    56,
    'v-ai.mp4',
  );

  const uiuxId = await addCourse(
    {
      title: 'UI/UX Dizayn: Noldan Mahsulotgacha',
      subtitle: 'Figma’da foydalanuvchini o‘ylantirmaydigan, sotadigan interfeyslar.',
      description: 'Faqat chiroyli emas, balki foydali va tushunarli interfeyslar yaratishni o‘rganing. Tadqiqotdan prototipgacha, design system qurishdan portfolio keysini himoya qilishgacha bo‘lgan to‘liq jarayonni bosib o‘tamiz.',
      price: 890000,
      old_price: 1190000,
      level: 'Boshlang‘ich',
      category: 'Dizayn',
      cover: '/assets/img/course-uiux.jpg',
      outcomes: [
        'Figma’da professional darajada ishlaysiz',
        'UX research va user flow tuzishni o‘rganasiz',
        'Qayta ishlatiladigan design system qurasiz',
        'Portfolio uchun 2 ta kuchli keys tayyorlaysiz',
      ],
      tags: ['Figma', 'UX Research', 'Prototyping'],
      featured: 0,
    },
    [
      ['Dizayn mental modeli va Figma sozlamalari', '14:30', true],
      ['UX research: foydalanuvchini tushunish', '26:20', false],
      ['Auto Layout va komponentlar', '33:10', false],
      ['Yakuniy keys: fintech ilova dizayni', '51:00', false],
    ],
    [
      ['UI/UX Checklist (PDF)', 'uiux-checklist.pdf', 'UI-UX Checklist.pdf'],
      ['Figma Starter (ZIP)', 'figma-starter.zip', 'figma-starter.zip'],
      ['Auto Layout qo‘llanma (PDF)', 'figma-auto-layout.pdf', 'Figma Auto Layout.pdf'],
    ],
    43,
    'v-uiux.mp4',
  );

  const insertLesson = (lesson, videoFile, asset, originalName, createdDaysAgo) => {
    const { file, size } = copySeedAsset(asset);
    return dbRun(`
      INSERT INTO free_lessons (title, description, duration, cover, video_file, video_original_name, material_title, material_file, material_original_name, material_size, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, lesson.title, lesson.description, lesson.duration, lesson.cover, copySeedVideo(videoFile), videoFile, lesson.material_title, file, originalName, size, daysAgo(createdDaysAgo));
  };

  await insertLesson(
    { title: 'Birinchi landing sahifangizni 20 daqiqada yasang', description: 'HTML va CSS bilan tez, chiroyli va moslashuvchan landing yasashni bosqichma-bosqich ko‘rsataman.', duration: '18:40', cover: '/assets/img/free-landing.jpg', material_title: 'Landing starter to‘plami (ZIP)' },
    'v-landing.mp4', 'free-landing-starter.zip', 'free-landing-starter.zip', 12,
  );
  await insertLesson(
    { title: 'JavaScript: kodni qisqa va tushunarli yozishning 7 siri', description: 'Massiv metodlari, destructuring va asinxron kod bo‘yicha amaliy maslahatlar.', duration: '22:15', cover: '/assets/img/free-js.jpg', material_title: 'JavaScript cheatsheet (PDF)' },
    'v-js.mp4', 'js-cheatsheet.pdf', 'JavaScript Cheatsheet.pdf', 8,
  );
  await insertLesson(
    { title: 'Figma Auto Layout: 12 daqiqada professional komponent', description: 'Tugma, input va kartalarni avtomatik joylashadigan qilib yasashni o‘rganing.', duration: '12:30', cover: '/assets/img/free-figma.jpg', material_title: 'Auto Layout qo‘llanma (PDF)' },
    'v-figma.mp4', 'figma-auto-layout.pdf', 'Figma Auto Layout.pdf', 4,
  );
  await insertLesson(
    { title: 'React’ga kirish: birinchi komponentingiz', description: 'JSX, props va state tushunchalarini bitta kichik misolda ko‘rib chiqamiz.', duration: '16:05', cover: '/assets/img/course-frontend.jpg', material_title: 'React Starter (ZIP)' },
    'v-frontend.mp4', 'react-starter.zip', 'react-starter.zip', 2,
  );

  const insertProject = (p, asset, originalName, downloads, createdDaysAgo) => {
    let file = null;
    let fileSize = 0;
    if (p.downloadable && asset) {
      const copied = copySeedAsset(asset);
      file = copied.file;
      fileSize = copied.size;
    }
    return dbRun(`
      INSERT INTO portfolio (title, category, client_type, description, cover, tags, year, demo_url, downloadable, file, original_name, file_size, downloads, featured, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, p.title, p.category, p.client_type || '', p.description, p.cover, JSON.stringify(p.tags), p.year, p.demo_url || '',
    p.downloadable ? 1 : 0, file, originalName || null, fileSize, downloads || 0, p.featured ? 1 : 0, daysAgo(createdDaysAgo), daysAgo(createdDaysAgo));
  };

  await insertProject({
    title: 'Nova Market', category: 'E-commerce platforma', client_type: 'O‘zbek brendi', year: '2026',
    description: 'Kiyim-kechak brendi uchun to‘liq e-commerce tizimi: katalog, filtrlar, savat, to‘lov va admin panel. Ishga tushgandan keyin 3 oyda 1,200+ buyurtma qabul qilindi.',
    cover: '/assets/img/project-nova.jpg', tags: ['Next.js', 'Stripe', 'PostgreSQL'], demo_url: '', downloadable: 1, featured: 1,
  }, 'nova-market-source.zip', 'nova-market-source.zip', 148, 40);
  await insertProject({
    title: 'Atlas Travel', category: 'Sayohat platformasi', client_type: 'Turizm kompaniyasi', year: '2026',
    description: 'O‘zbekistondan dunyoga sayohatlarni bron qilish platformasi: marshrutlar, mehmonxonalar, sharhlar va bir klikda to‘lov. Dizayn tizimi va 12 ta tayyor ekran patterni.',
    cover: '/assets/img/project-atlas.jpg', tags: ['React', 'Node.js', 'Mapbox'], demo_url: '', downloadable: 1, featured: 1,
  }, 'atlas-travel-ui-kit.zip', 'atlas-travel-ui-kit.zip', 96, 28);
  await insertProject({
    title: 'Pulse Finance', category: 'Fintech mobil ilova', client_type: 'Xalqaro mijoz', year: '2025',
    description: 'Shaxsiy budjet va investitsiyalarni kuzatish uchun mobil ilova. Bank API’lari bilan xavfsiz integratsiya, aqlli tahlil va qulay onboarding. Manba kodi mijoz bilan kelishuvga ko‘ra yopiq.',
    cover: '/assets/img/project-pulse.jpg', tags: ['React Native', 'Fintech', 'UX'], demo_url: '', downloadable: 0, featured: 0,
  }, null, null, 0, 75);
  await insertProject({
    title: 'Nexa AI Studio', category: 'AI kontent platformasi', client_type: 'Xalqaro mijoz', year: '2025',
    description: 'Brendlar uchun vizual kontent yaratadigan AI platforma: matn, rasm va video generatsiyasi bitta oqimda. Loyiha tijorat siri sifatida yopiq, faqat keys ko‘rinadi.',
    cover: '/assets/img/project-nexa.jpg', tags: ['Python', 'OpenAI', 'Three.js'], demo_url: '', downloadable: 0, featured: 0,
  }, null, null, 0, 62);
  await insertProject({
    title: 'Lumen Brand System', category: 'Brending va dizayn tizimi', client_type: 'Startap', year: '2024',
    description: 'Startap uchun to‘liq brend identifikatsiyasi: logotip, rang palitrasi, tipografika, UI kit va 40+ sahifalik dizayn qo‘llanmasi. Yuklab olish uchun brend qo‘llanmasi taqdim etiladi.',
    cover: '/assets/img/project-lumen.jpg', tags: ['Figma', 'Design System', 'Branding'], demo_url: '', downloadable: 1, featured: 0,
  }, 'lumen-brand-guidelines.pdf', 'Lumen Brand Guidelines.pdf', 74, 100);

  const insertPurchase = (userId, courseId, amount, status, method, ref, createdAt) => dbRun(
    'INSERT INTO purchases (user_id, course_id, amount, status, payment_method, payment_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    userId, courseId, amount, status, method, ref, createdAt,
  );

  const coursePrices = { [frontendId]: 1290000, [aiId]: 1490000, [uiuxId]: 890000 };
  const purchases = [
    ['sardor@demo.uz', frontendId, monthsAgo(5, 21)],
    ['aziz@demo.uz', frontendId, monthsAgo(4, 9)],
    ['malika@demo.uz', aiId, monthsAgo(3, 14)],
    ['aziz@demo.uz', uiuxId, monthsAgo(2, 18)],
    ['malika@demo.uz', frontendId, monthsAgo(1, 7)],
    ['jasur@demo.uz', aiId, monthsAgo(1, 22)],
    ['dilnoza@demo.uz', uiuxId, daysAgo(12)],
    ['jasur@demo.uz', uiuxId, daysAgo(2)],
  ];
  for (let i = 0; i < purchases.length; i += 1) {
    const [email, courseId, date] = purchases[i];
    await insertPurchase(userIds[email], courseId, coursePrices[courseId], 'paid', 'demo', `DEMO-${String(1000 + i)}`, date);
  }
}

export async function initDb() {
  const row = await dbGet('SELECT COUNT(*) AS c FROM users');
  if (Number(row?.c || 0) !== 0) return;
  const transaction = await client.transaction('write');
  runner = transaction;
  try {
    await seedDatabase();
    await transaction.commit();
    console.log('Database seeded with demo content.');
  } catch (error) {
    try { await transaction.rollback(); } catch { /* ignore */ }
    throw error;
  } finally {
    runner = client;
  }
}
