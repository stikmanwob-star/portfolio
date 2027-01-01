import './env.js';
import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  initDb, UPLOADS_DIR, SERVER_ROOT, nowIso, parseJsonArray,
  dbGet, dbAll, dbRun, DB_MODE, BLOB_STORAGE, BLOB_CHUNK_BYTES,
  persistStoredFile, deleteStoredBlob, ensureStoredFile,
  storedFileInfo, saveStoredChunk, finalizeStoredChunks, openStoredFileStream,
} from './db.js';
import {
  hashPassword, verifyPassword, signToken, signMediaToken, verifyToken, bearerFromRequest, publicUser,
} from './auth.js';

await initDb();

const app = express();
const PORT = Number(process.env.PORT) || 5174;
const appRoot = path.join(SERVER_ROOT, '..');

// Yuklash chegaralari. Katta fayllar brauzerdan bo'laklab (4 MB) yuboriladi va Turso'da
// ham bo'laklab saqlanadi — shuning uchun rejimlar orasida katta farq yo'q.
// Turso Free 5 GB umumiy saqlash beradi; shunga mos ravishda standart chegara 1 GB.
function envPositiveNumber(name, fallback) {
  const raw = String(process.env[name] ?? '').trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
const defaultUploadLimitMb = envPositiveNumber('MAX_UPLOAD_MB', 1024);
const imageLimitMb = envPositiveNumber('MAX_IMAGE_MB', 12);
const videoLimitMb = envPositiveNumber('MAX_VIDEO_MB', defaultUploadLimitMb);
const fileLimitMb = envPositiveNumber('MAX_FILE_MB', defaultUploadLimitMb);
const toBytes = (mb) => Math.max(1, Math.round(mb * 1024 * 1024));
const imageLimitBytes = toBytes(imageLimitMb);
const videoLimitBytes = toBytes(videoLimitMb);
const fileLimitBytes = toBytes(fileLimitMb);

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => { throw new HttpError(status, message); };

function text(value, max = 5000) {
  return String(value ?? '').trim().slice(0, max);
}

function integer(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function boolInt(value, fallback = 0) {
  if (value === undefined || value === null) return fallback ? 1 : 0;
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

function listFrom(value, mode = 'lines') {
  if (Array.isArray(value)) return value.map((v) => text(v, 220)).filter(Boolean).slice(0, 30);
  if (typeof value === 'string') {
    const parts = value.split(mode === 'tags' ? /[\n,]+/ : /\n+/);
    return parts.map((v) => text(v, 220)).filter(Boolean).slice(0, 30);
  }
  return [];
}

function cleanRemoteUrl(value, label = 'Havola') {
  const raw = text(value, 1200);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) fail(400, `${label} http:// yoki https:// bilan boshlanishi kerak`);
    return url.toString();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    fail(400, `${label} noto‘g‘ri kiritilgan`);
  }
}

function cleanCover(value) {
  const raw = text(value, 1200);
  if (!raw) return '';
  if (/^\/(assets|api\/images)\//.test(raw)) return raw;
  return cleanRemoteUrl(raw, 'Rasm manzili');
}

function cleanDemoUrl(value) {
  const raw = text(value, 1200);
  if (!raw) return '';
  return cleanRemoteUrl(raw, 'Demo havola');
}

function authToken(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

async function userFromToken(token) {
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload?.sub) return null;
  return (await dbGet('SELECT * FROM users WHERE id = ?', payload.sub)) || null;
}

// Attach req.user from the Authorization header for normal API calls.
app.use(async (req, _res, next) => {
  try {
    req.user = await userFromToken(authToken(req));
    next();
  } catch (error) {
    next(error);
  }
});

function requireAuth(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Avval hisobingizga kiring'));
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Admin panel uchun avval kiring'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Bu amal faqat admin uchun'));
  next();
}

async function hasCourseAccess(user, courseId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(await dbGet('SELECT 1 AS x FROM purchases WHERE user_id = ? AND course_id = ?', user.id, courseId));
}

function mediaTokenFor(user) {
  return user ? signMediaToken(user) : null;
}

function unicornOriginalName(name, fallback = 'file') {
  const raw = text(name, 240) || fallback;
  return path.basename(raw).replace(/[\\/:*?"<>|]/g, '_');
}

function decodeOriginalName(name) {
  if (!name) return '';
  try {
    const decoded = Buffer.from(name, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? name : decoded;
  } catch {
    return name;
  }
}

// Yangi yuklangan faylni doimiy xotiraga (Turso bloblariga) yozadi.
async function storeUploaded(reqFile, folder) {
  try {
    await persistStoredFile(folder, reqFile.filename);
  } catch (error) {
    try { fs.unlinkSync(reqFile.path); } catch { /* ignore */ }
    throw error;
  }
}

async function safeUnlink(folder, filename) {
  try {
    if (!filename) return;
    const safe = path.basename(filename);
    // Never delete bundled seed handouts (they may be shared by several records).
    if (!/^\d{13}-[a-f0-9]{10}\./.test(safe)) return;
    const full = path.join(UPLOADS_DIR, folder, safe);
    if (path.dirname(full) === path.join(UPLOADS_DIR, folder) && fs.existsSync(full)) fs.unlinkSync(full);
    await deleteStoredBlob(folder, safe);
  } catch { /* non-critical */ }
}

// ---------------------------------------------------------------------------
// Uploads (admin only)
// ---------------------------------------------------------------------------
const imageTypes = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };
const videoTypes = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov', 'video/ogg': '.ogg', 'video/x-m4v': '.m4v' };

function safeExtension(name) {
  return path.extname(decodeOriginalName(name || '')).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10) || '.bin';
}

function makeStoredFilename(originalName) {
  return `${Date.now()}-${crypto.randomBytes(5).toString('hex')}${safeExtension(originalName)}`;
}

function makeStorage(folder) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(UPLOADS_DIR, folder)),
    filename: (_req, file, cb) => cb(null, makeStoredFilename(file.originalname)),
  });
}

function uploadRule(kind) {
  if (kind === 'image') {
    return {
      folder: 'images', limit: imageLimitBytes, limitMb: imageLimitMb, allowed: imageTypes,
      wrongType: 'Faqat JPG, PNG, WEBP, GIF yoki AVIF rasm yuklang',
      fallbackName: 'rasm',
    };
  }
  if (kind === 'video') {
    return {
      folder: 'videos', limit: videoLimitBytes, limitMb: videoLimitMb, allowed: videoTypes,
      wrongType: 'Faqat MP4, WEBM, MOV, OGG yoki M4V video yuklang',
      fallbackName: 'video.mp4',
    };
  }
  if (kind === 'file') {
    return {
      folder: 'files', limit: fileLimitBytes, limitMb: fileLimitMb, allowed: null,
      wrongType: '', fallbackName: 'fayl',
    };
  }
  return null;
}

const uploadImage = multer({
  storage: makeStorage('images'),
  limits: { fileSize: imageLimitBytes },
  fileFilter: (_req, file, cb) => {
    if (!imageTypes[file.mimetype]) return cb(new HttpError(400, 'Faqat JPG, PNG, WEBP, GIF yoki AVIF rasm yuklang'));
    cb(null, true);
  },
});

const uploadVideo = multer({
  storage: makeStorage('videos'),
  limits: { fileSize: videoLimitBytes },
  fileFilter: (_req, file, cb) => {
    if (!videoTypes[file.mimetype]) return cb(new HttpError(400, 'Faqat MP4, WEBM, MOV, OGG yoki M4V video yuklang'));
    cb(null, true);
  },
});

const uploadFile = multer({
  storage: makeStorage('files'),
  limits: { fileSize: fileLimitBytes },
});

// Katta fayllar uchun bo'laklab yuklash (chunked upload).
// Brauzer 4 MB bo'laklarni ketma-ket yuboradi; Turso rejimida har bir bo'lak to'g'ridan-to'g'ri
// bazaga yoziladi (Render diskiga butun katta fayl tushmaydi), lokal rejimda esa vaqtinchalik
// faylga yozilib, oxirida bitta faylga aylantiriladi.
const uploadSessions = new Map();
const UPLOAD_SESSION_TTL_MS = 6 * 60 * 60 * 1000;

async function discardUploadSession(session) {
  if (!session || session.discarded) return;
  session.discarded = true;
  uploadSessions.delete(session.id);
  if (session.fd) {
    try { await session.fd.close(); } catch { /* ignore */ }
    session.fd = null;
  }
  if (BLOB_STORAGE) {
    try { await deleteStoredBlob(session.folder, session.filename); } catch { /* ignore */ }
  } else if (session.tempPath) {
    try { await fs.promises.unlink(session.tempPath); } catch { /* ignore */ }
    session.tempPath = null;
  }
}

const uploadCleanupTimer = setInterval(() => {
  const cutoff = Date.now() - UPLOAD_SESSION_TTL_MS;
  for (const session of [...uploadSessions.values()]) {
    if (session.createdAt < cutoff) discardUploadSession(session).catch(() => {});
  }
}, 10 * 60 * 1000);
if (typeof uploadCleanupTimer.unref === 'function') uploadCleanupTimer.unref();

app.post('/api/admin/upload/chunked/init', requireAdmin, async (req, res) => {
  const kind = text(req.body?.kind, 20);
  const rule = uploadRule(kind);
  if (!rule) fail(400, 'Noto‘g‘ri fayl turi');
  const size = Number(req.body?.size);
  if (!Number.isFinite(size) || size <= 0) fail(400, 'Fayl hajmi noto‘g‘ri');
  if (size > rule.limit) {
    fail(400, `Fayl hajmi juda katta. Ruxsat etilgan maksimal: ${rule.limitMb} MB.`);
  }
  const type = text(req.body?.type, 120).toLowerCase();
  if (rule.allowed && !rule.allowed[type]) fail(400, rule.wrongType);
  const originalName = unicornOriginalName(text(req.body?.name, 240), rule.fallbackName);
  const uploadId = crypto.randomBytes(16).toString('hex');
  const filename = makeStoredFilename(originalName);
  const totalChunks = Math.ceil(size / BLOB_CHUNK_BYTES);
  let fd = null;
  let tempPath = null;
  if (!BLOB_STORAGE) {
    tempPath = path.join(UPLOADS_DIR, rule.folder, `.chunk-${uploadId}.part`);
    fd = await fs.promises.open(tempPath, 'w+');
  }
  uploadSessions.set(uploadId, {
    id: uploadId, kind, folder: rule.folder, filename, original_name: originalName,
    size, totalChunks, received: new Set(), createdAt: Date.now(), fd, tempPath,
  });
  res.status(201).json({
    upload_id: uploadId,
    chunk_size: BLOB_CHUNK_BYTES,
    total_chunks: totalChunks,
  });
});

const rawChunkParser = express.raw({ type: () => true, limit: BLOB_CHUNK_BYTES });

app.put('/api/admin/upload/chunked/:uploadId/chunk/:index', requireAdmin, rawChunkParser, async (req, res) => {
  const session = uploadSessions.get(String(req.params.uploadId));
  if (!session) fail(404, 'Yuklash seansi topilmadi yoki muddati tugagan. Qaytadan urinib ko‘ring.');
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0 || index >= session.totalChunks) fail(400, 'Noto‘g‘ri bo‘lak raqami');
  if (!Buffer.isBuffer(req.body)) fail(400, 'Bo‘lak ma’lumoti yuborilmadi');
  const offset = index * BLOB_CHUNK_BYTES;
  const expected = Math.min(BLOB_CHUNK_BYTES, session.size - offset);
  if (req.body.length !== expected) fail(400, 'Bo‘lak hajmi noto‘g‘ri');
  if (BLOB_STORAGE) {
    await saveStoredChunk(session.folder, session.filename, index, req.body);
  } else {
    await session.fd.write(req.body, 0, req.body.length, offset);
  }
  session.received.add(index);
  res.json({ ok: true, received: session.received.size, total: session.totalChunks });
});

app.post('/api/admin/upload/chunked/:uploadId/complete', requireAdmin, async (req, res) => {
  const session = uploadSessions.get(String(req.params.uploadId));
  if (!session) fail(404, 'Yuklash seansi topilmadi yoki muddati tugagan. Qaytadan urinib ko‘ring.');
  if (session.received.size !== session.totalChunks) {
    fail(400, `Fayl to‘liq yuklanmadi (${session.received.size}/${session.totalChunks} bo‘lak). Qaytadan urinib ko‘ring.`);
  }
  try {
    if (BLOB_STORAGE) {
      await finalizeStoredChunks(session.folder, session.filename, session.size, session.totalChunks);
    } else {
      if (session.fd) {
        await session.fd.close();
        session.fd = null;
      }
      const finalPath = path.join(UPLOADS_DIR, session.folder, session.filename);
      await fs.promises.rename(session.tempPath, finalPath);
      session.tempPath = null;
    }
  } catch (error) {
    await discardUploadSession(session);
    throw error;
  }
  uploadSessions.delete(session.id);
  if (session.kind === 'image') {
    return res.status(201).json({ url: `/api/images/${session.filename}` });
  }
  res.status(201).json({
    file: session.filename,
    original_name: session.original_name,
    size: session.size,
  });
});

app.delete('/api/admin/upload/chunked/:uploadId', requireAdmin, async (req, res) => {
  const session = uploadSessions.get(String(req.params.uploadId));
  if (session) await discardUploadSession(session);
  res.json({ ok: true });
});

app.post('/api/admin/upload/image', requireAdmin, uploadImage.single('file'), async (req, res) => {
  if (!req.file) fail(400, 'Rasm tanlanmadi');
  await storeUploaded(req.file, 'images');
  res.status(201).json({ url: `/api/images/${req.file.filename}` });
});

app.post('/api/admin/upload/video', requireAdmin, uploadVideo.single('file'), async (req, res) => {
  if (!req.file) fail(400, 'Video tanlanmadi');
  await storeUploaded(req.file, 'videos');
  res.status(201).json({
    file: req.file.filename,
    original_name: unicornOriginalName(decodeOriginalName(req.file.originalname), 'video.mp4'),
    size: req.file.size,
  });
});

app.post('/api/admin/upload/file', requireAdmin, uploadFile.single('file'), async (req, res) => {
  if (!req.file) fail(400, 'Fayl tanlanmadi');
  await storeUploaded(req.file, 'files');
  res.status(201).json({
    file: req.file.filename,
    original_name: unicornOriginalName(decodeOriginalName(req.file.originalname), 'material'),
    size: req.file.size,
  });
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  const name = text(req.body?.name, 80);
  const email = text(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password ?? '');
  if (name.length < 2) fail(400, 'Ismingizni to‘liq kiriting');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(400, 'Email manzil noto‘g‘ri');
  if (password.length < 6) fail(400, 'Parol kamida 6 ta belgidan iborat bo‘lsin');
  const exists = await dbGet('SELECT id FROM users WHERE email = ?', email);
  if (exists) fail(409, 'Bu email allaqachon ro‘yxatdan o‘tgan');
  const info = await dbRun('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
    name, email, hashPassword(password), 'user', nowIso());
  const user = await dbGet('SELECT * FROM users WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const email = text(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password ?? '');
  const user = await dbGet('SELECT * FROM users WHERE email = ?', email);
  if (!user || !verifyPassword(password, user.password_hash)) fail(401, 'Email yoki parol noto‘g‘ri');
  res.json({ token: signToken(user), user: publicUser(user) });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

// ---------------------------------------------------------------------------
// Public catalog builders
// ---------------------------------------------------------------------------
async function buildPublicCourse(row, user) {
  const access = await hasCourseAccess(user, row.id);
  const token = access ? mediaTokenFor(user) : null;
  const videoRows = await dbAll('SELECT * FROM course_videos WHERE course_id = ? ORDER BY id ASC', row.id);
  const materialRows = await dbAll('SELECT * FROM course_materials WHERE course_id = ? ORDER BY id ASC', row.id);
  const bought = user ? await dbGet('SELECT id, created_at, amount FROM purchases WHERE user_id = ? AND course_id = ?', user.id, row.id) : null;

  const videos = videoRows.map((v) => {
    const unlocked = v.is_preview === 1 || access;
    const needsToken = !v.is_preview && access;
    let src = null;
    if (unlocked) {
      if (v.url) src = v.url;
      else if (v.file) src = `/api/videos/${v.id}/stream${needsToken && token ? `?token=${encodeURIComponent(token)}` : ''}`;
    }
    return {
      id: v.id, title: v.title, duration: v.duration, is_preview: Boolean(v.is_preview),
      locked: !unlocked, src, source_type: v.file ? 'file' : 'url',
    };
  });

  const materials = materialRows.map((m) => {
    let url = null;
    if (access) {
      if (m.url) url = m.url;
      else if (m.file) url = `/api/materials/${m.id}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    }
    return {
      id: m.id, title: m.title, size: m.size, locked: !access, url,
      original_name: access ? m.original_name : undefined,
    };
  });

  return {
    id: row.id, title: row.title, subtitle: row.subtitle, description: row.description,
    price: row.price, old_price: row.old_price, level: row.level, category: row.category,
    cover: row.cover, outcomes: parseJsonArray(row.outcomes), tags: parseJsonArray(row.tags),
    featured: Boolean(row.featured), published: Boolean(row.published),
    created_at: row.created_at, updated_at: row.updated_at,
    has_access: access,
    purchased_at: bought?.created_at || null,
    videos, materials,
    lessons_count: videos.length,
    materials_count: materials.length,
    total_duration: videos.reduce((sum, v) => {
      const [m = 0, s = 0] = String(v.duration || '').split(':').map(Number);
      return sum + (Number.isFinite(m) ? m : 0) + (Number.isFinite(s) ? s / 60 : 0);
    }, 0),
  };
}

async function buildAdminCourse(row, user) {
  const token = mediaTokenFor(user);
  const videoRows = await dbAll('SELECT * FROM course_videos WHERE course_id = ? ORDER BY id ASC', row.id);
  const materialRows = await dbAll('SELECT * FROM course_materials WHERE course_id = ? ORDER BY id ASC', row.id);
  return {
    id: row.id, title: row.title, subtitle: row.subtitle, description: row.description,
    price: row.price, old_price: row.old_price, level: row.level, category: row.category,
    cover: row.cover, outcomes: parseJsonArray(row.outcomes), tags: parseJsonArray(row.tags),
    featured: Boolean(row.featured), published: Boolean(row.published),
    created_at: row.created_at, updated_at: row.updated_at,
    videos: videoRows.map((v) => ({
      ...v, is_preview: Boolean(v.is_preview),
      play_url: v.url || (v.file ? `/api/videos/${v.id}/stream?token=${encodeURIComponent(token)}` : null),
    })),
    materials: materialRows.map((m) => ({
      ...m, download_url: m.url || (m.file ? `/api/materials/${m.id}/download?token=${encodeURIComponent(token)}` : null),
    })),
  };
}

function publicPortfolioRow(row) {
  return {
    id: row.id, title: row.title, category: row.category, client_type: row.client_type,
    description: row.description, cover: row.cover, tags: parseJsonArray(row.tags),
    year: row.year, demo_url: row.demo_url, downloadable: Boolean(row.downloadable),
    file_size: row.file_size, downloads: row.downloads, featured: Boolean(row.featured),
    created_at: row.created_at,
    download_url: row.downloadable && row.file ? `/api/portfolio/${row.id}/download` : null,
    file_name: row.downloadable ? row.original_name : undefined,
  };
}

function adminPortfolioRow(row) {
  return {
    ...publicPortfolioRow(row), file: row.file, original_name: row.original_name,
    updated_at: row.updated_at,
    admin_download_url: row.downloadable && row.file ? `/api/portfolio/${row.id}/download` : null,
  };
}

function publicLesson(row) {
  const videoSrc = row.video_url || (row.video_file ? `/api/free-lessons/${row.id}/video` : null);
  return {
    id: row.id, title: row.title, description: row.description, duration: row.duration, cover: row.cover,
    video_src: videoSrc, created_at: row.created_at,
    material: row.material_file ? {
      title: row.material_title || row.material_original_name || 'Dars materiali',
      file_name: row.material_original_name, size: row.material_size,
      url: `/api/free-lessons/${row.id}/material`,
    } : null,
  };
}

// ---------------------------------------------------------------------------
// Public catalog API
// ---------------------------------------------------------------------------
app.get('/api/courses', async (req, res) => {
  const rows = await dbAll('SELECT * FROM courses WHERE published = 1 ORDER BY id ASC');
  const courses = [];
  for (const row of rows) courses.push(await buildPublicCourse(row, req.user));
  res.json({ courses });
});

app.get('/api/courses/:id', async (req, res) => {
  const row = await dbGet('SELECT * FROM courses WHERE id = ? AND published = 1', integer(req.params.id));
  if (!row) fail(404, 'Kurs topilmadi');
  res.json({ course: await buildPublicCourse(row, req.user) });
});

app.get('/api/portfolio', async (_req, res) => {
  const rows = await dbAll('SELECT * FROM portfolio ORDER BY featured DESC, id ASC');
  res.json({ projects: rows.map(publicPortfolioRow) });
});

app.get('/api/portfolio/:id/download', async (req, res) => {
  const project = await dbGet('SELECT * FROM portfolio WHERE id = ?', integer(req.params.id));
  if (!project) fail(404, 'Loyiha topilmadi');
  if (!project.downloadable || !project.file) fail(403, 'Bu loyiha faqat ko‘rish uchun — yuklab olish yopiq');
  const info = await storedFileInfo('files', project.file);
  if (!info) fail(404, 'Loyiha fayli topilmadi');
  const stream = info.size > 0 ? await openStoredFileStream('files', project.file, 0, info.size - 1) : null;
  if (info.size > 0 && !stream) fail(404, 'Loyiha fayli topilmadi');
  await dbRun('UPDATE portfolio SET downloads = downloads + 1 WHERE id = ?', project.id);
  res.attachment(unicornOriginalName(project.original_name, project.file));
  res.setHeader('Content-Length', info.size);
  if (info.size === 0) return res.end();
  stream.on('error', (error) => {
    console.error('[download stream error]', error);
    res.destroy(error);
  });
  stream.pipe(res);
});

app.get('/api/free-lessons', async (_req, res) => {
  const rows = await dbAll('SELECT * FROM free_lessons ORDER BY id DESC');
  res.json({ lessons: rows.map(publicLesson) });
});

// ---------------------------------------------------------------------------
// Purchases
// ---------------------------------------------------------------------------
app.get('/api/me/purchases', requireAuth, async (req, res) => {
  const purchases = await dbAll('SELECT * FROM purchases WHERE user_id = ? ORDER BY created_at DESC', req.user.id);
  const result = [];
  for (const p of purchases) {
    const course = await dbGet('SELECT * FROM courses WHERE id = ?', p.course_id);
    if (!course) continue;
    result.push({
      id: p.id, amount: p.amount, status: p.status, payment_ref: p.payment_ref, created_at: p.created_at,
      course: await buildPublicCourse(course, req.user),
    });
  }
  res.json({ purchases: result });
});

app.post('/api/purchases', requireAuth, async (req, res) => {
  const course = await dbGet('SELECT * FROM courses WHERE id = ? AND published = 1', integer(req.body?.courseId));
  if (!course) fail(404, 'Kurs topilmadi');
  const existing = await dbGet('SELECT id FROM purchases WHERE user_id = ? AND course_id = ?', req.user.id, course.id);
  if (existing) fail(409, 'Siz bu kursni allaqachon sotib olgansiz');
  const method = ['demo', 'click', 'payme', 'uzum', 'karta'].includes(req.body?.method) ? req.body.method : 'demo';
  const now = nowIso();
  const ref = `DEMO-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const info = await dbRun('INSERT INTO purchases (user_id, course_id, amount, status, payment_method, payment_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    req.user.id, course.id, course.price, 'paid', method, ref, now);
  const purchase = await dbGet('SELECT * FROM purchases WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({
    purchase,
    course: await buildPublicCourse(course, req.user),
    message: 'To‘lov muvaffaqiyatli yakunlandi. Kurs sizning kutubxonangizda!',
  });
});

// ---------------------------------------------------------------------------
// Protected media delivery
// ---------------------------------------------------------------------------
const videoMime = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.ogg': 'video/ogg', '.m4v': 'video/x-m4v' };

async function serveStoredStream(req, res, folder, filename) {
  const info = await storedFileInfo(folder, filename);
  if (!info) fail(404, 'Fayl topilmadi');
  const size = info.size;
  const mime = videoMime[path.extname(filename).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;
  let start = 0;
  let end = size - 1;
  let partial = false;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.status(416).end();
    }
    let reqStart = match[1] === '' ? null : Number(match[1]);
    let reqEnd = match[2] === '' ? null : Number(match[2]);
    if (reqStart === null && reqEnd !== null) {
      reqStart = Math.max(0, size - reqEnd);
      reqEnd = size - 1;
    } else {
      reqStart = reqStart ?? 0;
      reqEnd = reqEnd === null ? size - 1 : Math.min(reqEnd, size - 1);
    }
    if (reqStart > reqEnd || reqStart >= size) {
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.status(416).end();
    }
    start = reqStart;
    end = reqEnd;
    partial = true;
  }
  const stream = size > 0 ? await openStoredFileStream(folder, filename, start, end) : null;
  if (size > 0 && !stream) fail(404, 'Fayl topilmadi');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mime);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (partial) {
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', end - start + 1);
  } else {
    res.setHeader('Content-Length', size);
  }
  if (req.method === 'HEAD' || size === 0) return res.end();
  stream.on('error', (error) => {
    console.error('[media stream error]', error);
    res.destroy(error);
  });
  return stream.pipe(res);
}

async function sendStoredDownload(res, folder, filename, downloadName) {
  const info = await storedFileInfo(folder, filename);
  if (!info) fail(404, 'Fayl topilmadi');
  const stream = info.size > 0 ? await openStoredFileStream(folder, filename, 0, info.size - 1) : null;
  if (info.size > 0 && !stream) fail(404, 'Fayl topilmadi');
  res.attachment(unicornOriginalName(downloadName, filename));
  res.setHeader('Content-Length', info.size);
  if (info.size === 0) return res.end();
  stream.on('error', (error) => {
    console.error('[download stream error]', error);
    res.destroy(error);
  });
  return stream.pipe(res);
}

app.get('/api/videos/:id/stream', async (req, res) => {
  const video = await dbGet('SELECT * FROM course_videos WHERE id = ?', integer(req.params.id));
  if (!video) fail(404, 'Video topilmadi');
  if (!video.is_preview) {
    const user = await userFromToken(bearerFromRequest(req));
    if (!user) fail(401, 'Video uchun avval kiring');
    if (!(await hasCourseAccess(user, video.course_id))) fail(403, 'Bu dars siz uchun yopiq');
  }
  if (video.file) return serveStoredStream(req, res, 'videos', video.file);
  if (video.url) return res.redirect(video.url);
  fail(404, 'Video manbasi topilmadi');
});

app.get('/api/materials/:id/download', async (req, res) => {
  const material = await dbGet('SELECT * FROM course_materials WHERE id = ?', integer(req.params.id));
  if (!material) fail(404, 'Material topilmadi');
  const user = await userFromToken(bearerFromRequest(req));
  if (!user) fail(401, 'Material uchun avval kiring');
  if (!(await hasCourseAccess(user, material.course_id))) fail(403, 'Bu material siz uchun yopiq');
  if (material.url && !material.file) return res.redirect(material.url);
  return sendStoredDownload(res, 'files', material.file, material.original_name || material.file);
});

app.get('/api/free-lessons/:id/video', async (req, res) => {
  const lesson = await dbGet('SELECT * FROM free_lessons WHERE id = ?', integer(req.params.id));
  if (!lesson) fail(404, 'Dars topilmadi');
  if (lesson.video_file) return serveStoredStream(req, res, 'videos', lesson.video_file);
  if (lesson.video_url) return res.redirect(lesson.video_url);
  fail(404, 'Video manbasi topilmadi');
});

app.get('/api/free-lessons/:id/material', async (req, res) => {
  const lesson = await dbGet('SELECT * FROM free_lessons WHERE id = ?', integer(req.params.id));
  if (!lesson) fail(404, 'Dars topilmadi');
  if (!lesson.material_file) fail(404, 'Material topilmadi');
  return sendStoredDownload(res, 'files', lesson.material_file, lesson.material_original_name || lesson.material_file);
});

app.get('/api/images/:filename', async (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) fail(400, 'Noto‘g‘ri fayl nomi');
  const filePath = await ensureStoredFile('images', filename);
  if (!filePath) fail(404, 'Rasm topilmadi');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath);
});

// ---------------------------------------------------------------------------
// Admin: dashboard + users
// ---------------------------------------------------------------------------
app.get('/api/admin/stats', requireAdmin, async (_req, res) => {
  const count = async (sql, ...params) => Number((await dbGet(sql, ...params))?.c || 0);
  const totalUsers = await count("SELECT COUNT(*) AS c FROM users WHERE role = 'user'");
  const newUsers = await count("SELECT COUNT(*) AS c FROM users WHERE role = 'user' AND created_at >= ?", new Date(Date.now() - 30 * 864e5).toISOString());
  const revenue = await count("SELECT COALESCE(SUM(amount), 0) AS c FROM purchases WHERE status = 'paid'");
  const totalPurchases = await count("SELECT COUNT(*) AS c FROM purchases WHERE status = 'paid'");
  const totalCourses = await count('SELECT COUNT(*) AS c FROM courses');
  const totalProjects = await count('SELECT COUNT(*) AS c FROM portfolio');
  const totalLessons = await count('SELECT COUNT(*) AS c FROM free_lessons');
  const totalDownloads = await count('SELECT COALESCE(SUM(downloads), 0) AS c FROM portfolio');

  const monthNames = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  const now = new Date();
  const monthly = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const sum = await count("SELECT COALESCE(SUM(amount), 0) AS c FROM purchases WHERE status = 'paid' AND created_at >= ? AND created_at < ?", start.toISOString(), end.toISOString());
    const orders = await count("SELECT COUNT(*) AS c FROM purchases WHERE status = 'paid' AND created_at >= ? AND created_at < ?", start.toISOString(), end.toISOString());
    monthly.push({ label: monthNames[start.getMonth()], year: start.getFullYear(), revenue: sum, orders });
  }

  const recent = await dbAll(`
    SELECT p.id, p.amount, p.created_at, p.payment_ref, p.payment_method, u.name AS user_name, u.email AS user_email, c.title AS course_title
    FROM purchases p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
    ORDER BY p.created_at DESC LIMIT 7
  `);

  const topCourses = await dbAll(`
    SELECT c.id, c.title, c.cover, c.price, COUNT(p.id) AS sales, COALESCE(SUM(p.amount), 0) AS revenue
    FROM courses c LEFT JOIN purchases p ON p.course_id = c.id AND p.status = 'paid'
    GROUP BY c.id ORDER BY revenue DESC, sales DESC LIMIT 4
  `);

  res.json({
    stats: {
      total_users: totalUsers, new_users_30d: newUsers, revenue, total_purchases: totalPurchases,
      total_courses: totalCourses, total_projects: totalProjects, total_lessons: totalLessons,
      total_downloads: totalDownloads,
      avg_order: totalPurchases ? Math.round(revenue / totalPurchases) : 0,
    },
    monthly, recent, top_courses: topCourses,
  });
});

app.get('/api/admin/users', requireAdmin, async (_req, res) => {
  const users = await dbAll(`
    SELECT u.id, u.name, u.email, u.role, u.created_at,
      COUNT(p.id) AS purchases_count, COALESCE(SUM(p.amount), 0) AS total_spent
    FROM users u LEFT JOIN purchases p ON p.user_id = u.id
    GROUP BY u.id ORDER BY u.created_at DESC
  `);
  res.json({ users });
});

// ---------------------------------------------------------------------------
// Admin: courses
// ---------------------------------------------------------------------------
function coursePayload(body, existing = null) {
  const title = text(body.title ?? existing?.title, 140);
  if (title.length < 2) fail(400, 'Kurs nomini kiriting');
  const price = integer(body.price ?? existing?.price ?? 0);
  if (price < 0) fail(400, 'Narx manfiy bo‘lishi mumkin emas');
  const rawOld = body.old_price !== undefined ? body.old_price : existing?.old_price;
  const oldPrice = rawOld === '' || rawOld === null || rawOld === undefined ? null : integer(rawOld);
  return {
    title,
    subtitle: text(body.subtitle ?? existing?.subtitle ?? '', 240),
    description: text(body.description ?? existing?.description ?? '', 5000),
    price, old_price: oldPrice,
    level: text(body.level ?? existing?.level ?? '', 80),
    category: text(body.category ?? existing?.category ?? '', 80),
    cover: cleanCover(body.cover !== undefined ? body.cover : existing?.cover ?? ''),
    outcomes: body.outcomes !== undefined ? listFrom(body.outcomes, 'lines') : parseJsonArray(existing?.outcomes),
    tags: body.tags !== undefined ? listFrom(body.tags, 'tags') : parseJsonArray(existing?.tags),
    featured: boolInt(body.featured, existing?.featured ?? 0),
    published: boolInt(body.published, existing?.published ?? 1),
  };
}

app.get('/api/admin/courses', requireAdmin, async (req, res) => {
  const rows = await dbAll('SELECT * FROM courses ORDER BY id ASC');
  const courses = [];
  for (const row of rows) courses.push(await buildAdminCourse(row, req.user));
  res.json({ courses });
});

app.post('/api/admin/courses', requireAdmin, async (req, res) => {
  const p = coursePayload(req.body || {});
  const now = nowIso();
  const info = await dbRun(`
    INSERT INTO courses (title, subtitle, description, price, old_price, level, category, cover, outcomes, tags, featured, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, p.title, p.subtitle, p.description, p.price, p.old_price, p.level, p.category, p.cover, JSON.stringify(p.outcomes), JSON.stringify(p.tags), p.featured, p.published, now, now);
  const row = await dbGet('SELECT * FROM courses WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({ course: await buildAdminCourse(row, req.user) });
});

app.put('/api/admin/courses/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT * FROM courses WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Kurs topilmadi');
  const p = coursePayload(req.body || {}, existing);
  await dbRun(`
    UPDATE courses SET title=?, subtitle=?, description=?, price=?, old_price=?, level=?, category=?, cover=?, outcomes=?, tags=?, featured=?, published=?, updated_at=? WHERE id=?
  `, p.title, p.subtitle, p.description, p.price, p.old_price, p.level, p.category, p.cover, JSON.stringify(p.outcomes), JSON.stringify(p.tags), p.featured, p.published, nowIso(), existing.id);
  const row = await dbGet('SELECT * FROM courses WHERE id = ?', existing.id);
  res.json({ course: await buildAdminCourse(row, req.user), message: 'Kurs ma’lumotlari saqlandi' });
});

app.delete('/api/admin/courses/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT id FROM courses WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Kurs topilmadi');
  const files = [
    ...(await dbAll('SELECT file FROM course_videos WHERE course_id = ? AND file IS NOT NULL', existing.id)).map((r) => ['videos', r.file]),
    ...(await dbAll('SELECT file FROM course_materials WHERE course_id = ? AND file IS NOT NULL', existing.id)).map((r) => ['files', r.file]),
  ];
  // Bog'liq yozuvlarni qo'lda o'chiramiz (masofaviy bazada ON DELETE CASCADE kafolatlanmagan).
  await dbRun('DELETE FROM course_videos WHERE course_id = ?', existing.id);
  await dbRun('DELETE FROM course_materials WHERE course_id = ?', existing.id);
  await dbRun('DELETE FROM purchases WHERE course_id = ?', existing.id);
  await dbRun('DELETE FROM courses WHERE id = ?', existing.id);
  for (const [folder, file] of files) await safeUnlink(folder, file);
  res.json({ ok: true, message: 'Kurs o‘chirildi' });
});

app.post('/api/admin/courses/:id/videos', requireAdmin, async (req, res) => {
  const course = await dbGet('SELECT * FROM courses WHERE id = ?', integer(req.params.id));
  if (!course) fail(404, 'Kurs topilmadi');
  const title = text(req.body?.title, 180);
  if (title.length < 2) fail(400, 'Video sarlavhasini kiriting');
  let file = null, url = null, originalName = null;
  if (req.body?.file) {
    const uploaded = await storedFileInfo('videos', req.body.file);
    if (!uploaded) fail(400, 'Yuklangan video topilmadi');
    file = uploaded.file;
    originalName = unicornOriginalName(req.body.original_name || uploaded.file, 'video.mp4');
  } else if (req.body?.url) {
    url = cleanRemoteUrl(req.body.url, 'Video havolasi');
  } else {
    fail(400, 'Video fayl yuklang yoki havola kiriting');
  }
  const info = await dbRun('INSERT INTO course_videos (course_id, title, url, file, original_name, duration, is_preview, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    course.id, title, url, file, originalName, text(req.body?.duration, 20), boolInt(req.body?.is_preview, 0), nowIso());
  await dbRun('UPDATE courses SET updated_at = ? WHERE id = ?', nowIso(), course.id);
  const row = await dbGet('SELECT * FROM courses WHERE id = ?', course.id);
  res.status(201).json({ course: await buildAdminCourse(row, req.user), video_id: info.lastInsertRowid, message: 'Yangi video qo‘shildi' });
});

app.delete('/api/admin/videos/:id', requireAdmin, async (req, res) => {
  const video = await dbGet('SELECT * FROM course_videos WHERE id = ?', integer(req.params.id));
  if (!video) fail(404, 'Video topilmadi');
  await dbRun('DELETE FROM course_videos WHERE id = ?', video.id);
  await safeUnlink('videos', video.file);
  await dbRun('UPDATE courses SET updated_at = ? WHERE id = ?', nowIso(), video.course_id);
  res.json({ ok: true, message: 'Video o‘chirildi' });
});

app.post('/api/admin/courses/:id/materials', requireAdmin, async (req, res) => {
  const course = await dbGet('SELECT * FROM courses WHERE id = ?', integer(req.params.id));
  if (!course) fail(404, 'Kurs topilmadi');
  const title = text(req.body?.title, 180);
  if (title.length < 2) fail(400, 'Material nomini kiriting');
  let file = null, url = null, originalName = null, size = 0;
  if (req.body?.file) {
    const uploaded = await storedFileInfo('files', req.body.file);
    if (!uploaded) fail(400, 'Yuklangan fayl topilmadi');
    file = uploaded.file;
    originalName = unicornOriginalName(req.body.original_name || uploaded.file, 'material');
    size = uploaded.size;
  } else if (req.body?.url) {
    url = cleanRemoteUrl(req.body.url, 'Material havolasi');
  } else {
    fail(400, 'Material faylini yuklang yoki havola kiriting');
  }
  await dbRun('INSERT INTO course_materials (course_id, title, url, file, original_name, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    course.id, title, url, file, originalName, size, nowIso());
  await dbRun('UPDATE courses SET updated_at = ? WHERE id = ?', nowIso(), course.id);
  const row = await dbGet('SELECT * FROM courses WHERE id = ?', course.id);
  res.status(201).json({ course: await buildAdminCourse(row, req.user), message: 'Yangi material qo‘shildi' });
});

app.delete('/api/admin/materials/:id', requireAdmin, async (req, res) => {
  const material = await dbGet('SELECT * FROM course_materials WHERE id = ?', integer(req.params.id));
  if (!material) fail(404, 'Material topilmadi');
  await dbRun('DELETE FROM course_materials WHERE id = ?', material.id);
  await safeUnlink('files', material.file);
  await dbRun('UPDATE courses SET updated_at = ? WHERE id = ?', nowIso(), material.course_id);
  res.json({ ok: true, message: 'Material o‘chirildi' });
});

// ---------------------------------------------------------------------------
// Admin: free lessons
// ---------------------------------------------------------------------------
function lessonPayload(body, existing = null) {
  const title = text(body.title ?? existing?.title, 160);
  if (title.length < 2) fail(400, 'Dars nomini kiriting');
  const pick = (key) => (body[key] !== undefined ? body[key] : existing?.[key]);
  return {
    title,
    description: text(pick('description') ?? '', 1500),
    duration: text(pick('duration') ?? '', 20),
    cover: cleanCover(pick('cover') ?? ''),
    video_url: pick('video_url') ? cleanRemoteUrl(pick('video_url'), 'Video havolasi') : null,
    video_file: pick('video_file') || null,
    video_original_name: pick('video_original_name') || null,
    material_title: text(pick('material_title') ?? '', 180),
    material_file: pick('material_file') || null,
    material_original_name: pick('material_original_name') || null,
    material_size: integer(pick('material_size') ?? 0),
  };
}

app.get('/api/admin/free-lessons', requireAdmin, async (_req, res) => {
  const rows = await dbAll('SELECT * FROM free_lessons ORDER BY id DESC');
  res.json({ lessons: rows.map((row) => ({ ...row, public: publicLesson(row) })) });
});

app.post('/api/admin/free-lessons', requireAdmin, async (req, res) => {
  const p = lessonPayload(req.body || {});
  if (!p.video_url && !p.video_file) fail(400, 'Video havolasi yoki video fayl kerak');
  if (p.video_file) {
    const videoInfo = await storedFileInfo('videos', p.video_file);
    if (!videoInfo) fail(400, 'Yuklangan video topilmadi');
  }
  if (p.material_file) {
    const uploaded = await storedFileInfo('files', p.material_file);
    if (!uploaded) fail(400, 'Yuklangan material topilmadi');
    p.material_size = uploaded.size;
    if (!p.material_title) p.material_title = uploaded.file;
  }
  const info = await dbRun(`
    INSERT INTO free_lessons (title, description, duration, cover, video_url, video_file, video_original_name, material_title, material_file, material_original_name, material_size, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, p.title, p.description, p.duration, p.cover, p.video_url, p.video_file, p.video_original_name, p.material_title, p.material_file, p.material_original_name, p.material_size, nowIso());
  const row = await dbGet('SELECT * FROM free_lessons WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({ lesson: { ...row, public: publicLesson(row) }, message: 'Bepul darslik qo‘shildi' });
});

app.put('/api/admin/free-lessons/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT * FROM free_lessons WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Darslik topilmadi');
  const p = lessonPayload(req.body || {}, existing);
  if (!p.video_url && !p.video_file) fail(400, 'Video havolasi yoki video fayl kerak');
  if (p.video_file && p.video_file !== existing.video_file) {
    const videoInfo = await storedFileInfo('videos', p.video_file);
    if (!videoInfo) fail(400, 'Yuklangan video topilmadi');
  }
  if (p.material_file && p.material_file !== existing.material_file) {
    const uploaded = await storedFileInfo('files', p.material_file);
    if (!uploaded) fail(400, 'Yuklangan material topilmadi');
    p.material_size = uploaded.size;
  }
  // If a new file replaced the old one, clean up the old upload.
  if (existing.video_file && existing.video_file !== p.video_file) await safeUnlink('videos', existing.video_file);
  if (existing.material_file && existing.material_file !== p.material_file) await safeUnlink('files', existing.material_file);
  await dbRun(`
    UPDATE free_lessons SET title=?, description=?, duration=?, cover=?, video_url=?, video_file=?, video_original_name=?, material_title=?, material_file=?, material_original_name=?, material_size=? WHERE id=?
  `, p.title, p.description, p.duration, p.cover, p.video_url, p.video_file, p.video_original_name, p.material_title, p.material_file, p.material_original_name, p.material_size, existing.id);
  const row = await dbGet('SELECT * FROM free_lessons WHERE id = ?', existing.id);
  res.json({ lesson: { ...row, public: publicLesson(row) }, message: 'Darslik yangilandi' });
});

app.delete('/api/admin/free-lessons/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT * FROM free_lessons WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Darslik topilmadi');
  await dbRun('DELETE FROM free_lessons WHERE id = ?', existing.id);
  await safeUnlink('videos', existing.video_file);
  await safeUnlink('files', existing.material_file);
  res.json({ ok: true, message: 'Darslik o‘chirildi' });
});

// ---------------------------------------------------------------------------
// Admin: portfolio
// ---------------------------------------------------------------------------
async function portfolioPayload(body, existing = null) {
  const title = text(body.title ?? existing?.title, 140);
  if (title.length < 2) fail(400, 'Loyiha nomini kiriting');
  const downloadable = boolInt(body.downloadable, existing?.downloadable ?? 0);
  let file = body.file !== undefined ? (body.file || null) : (existing?.file || null);
  let originalName = body.original_name !== undefined ? (body.original_name || null) : (existing?.original_name || null);
  let fileSize = existing?.file_size || 0;
  if (!downloadable) {
    file = null; originalName = null; fileSize = 0;
  } else {
    if (!file) fail(400, 'Yuklab olinadigan loyiha uchun fayl yuklang');
    if (file !== existing?.file) {
      const uploaded = await storedFileInfo('files', file);
      if (!uploaded) fail(400, 'Loyiha fayli topilmadi');
      file = uploaded.file;
      fileSize = uploaded.size;
      originalName = unicornOriginalName(originalName || uploaded.file, 'loyiha-fayli');
    }
  }
  const currentYear = String(new Date().getFullYear());
  return {
    title,
    category: text(body.category ?? existing?.category ?? '', 100),
    client_type: text(body.client_type ?? existing?.client_type ?? '', 100),
    description: text(body.description ?? existing?.description ?? '', 4000),
    cover: cleanCover(body.cover !== undefined ? body.cover : existing?.cover ?? ''),
    tags: body.tags !== undefined ? listFrom(body.tags, 'tags') : parseJsonArray(existing?.tags),
    year: text(body.year ?? existing?.year ?? currentYear, 12) || currentYear,
    demo_url: cleanDemoUrl(body.demo_url !== undefined ? body.demo_url : existing?.demo_url ?? ''),
    downloadable, file, original_name: originalName, file_size: fileSize,
    featured: boolInt(body.featured, existing?.featured ?? 0),
  };
}

app.get('/api/admin/portfolio', requireAdmin, async (_req, res) => {
  const rows = await dbAll('SELECT * FROM portfolio ORDER BY featured DESC, id ASC');
  res.json({ projects: rows.map(adminPortfolioRow) });
});

app.post('/api/admin/portfolio', requireAdmin, async (req, res) => {
  const p = await portfolioPayload(req.body || {});
  const now = nowIso();
  const info = await dbRun(`
    INSERT INTO portfolio (title, category, client_type, description, cover, tags, year, demo_url, downloadable, file, original_name, file_size, downloads, featured, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `, p.title, p.category, p.client_type, p.description, p.cover, JSON.stringify(p.tags), p.year, p.demo_url, p.downloadable, p.file, p.original_name, p.file_size, p.featured, now, now);
  const row = await dbGet('SELECT * FROM portfolio WHERE id = ?', info.lastInsertRowid);
  res.status(201).json({ project: adminPortfolioRow(row), message: 'Portfolio loyihasi qo‘shildi' });
});

app.put('/api/admin/portfolio/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT * FROM portfolio WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Loyiha topilmadi');
  const p = await portfolioPayload(req.body || {}, existing);
  if (existing.file && existing.file !== p.file) await safeUnlink('files', existing.file);
  await dbRun(`
    UPDATE portfolio SET title=?, category=?, client_type=?, description=?, cover=?, tags=?, year=?, demo_url=?, downloadable=?, file=?, original_name=?, file_size=?, featured=?, updated_at=? WHERE id=?
  `, p.title, p.category, p.client_type, p.description, p.cover, JSON.stringify(p.tags), p.year, p.demo_url, p.downloadable, p.file, p.original_name, p.file_size, p.featured, nowIso(), existing.id);
  const row = await dbGet('SELECT * FROM portfolio WHERE id = ?', existing.id);
  res.json({ project: adminPortfolioRow(row), message: 'Loyiha yangilandi' });
});

app.delete('/api/admin/portfolio/:id', requireAdmin, async (req, res) => {
  const existing = await dbGet('SELECT * FROM portfolio WHERE id = ?', integer(req.params.id));
  if (!existing) fail(404, 'Loyiha topilmadi');
  await dbRun('DELETE FROM portfolio WHERE id = ?', existing.id);
  await safeUnlink('files', existing.file);
  res.json({ ok: true, message: 'Loyiha o‘chirildi' });
});

// ---------------------------------------------------------------------------
// Fallbacks + production static build
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => res.json({
  ok: true,
  time: nowIso(),
  db: DB_MODE,
  blobs: BLOB_STORAGE,
  limits: {
    image_mb: imageLimitMb,
    video_mb: videoLimitMb,
    file_mb: fileLimitMb,
    chunk_mb: BLOB_CHUNK_BYTES / (1024 * 1024),
  },
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'API yo‘nalishi topilmadi' }));

const distDir = path.join(appRoot, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (res.headersSent) return;
  if (err instanceof multer.MulterError) {
    const limitMsg = `Fayl hajmi juda katta. Maksimal: rasm ${imageLimitMb} MB, video ${videoLimitMb} MB, fayl ${fileLimitMb} MB.`;
    const msg = err.code === 'LIMIT_FILE_SIZE' ? limitMsg : `Yuklashda xatolik: ${err.message}`;
    return res.status(400).json({ error: msg });
  }
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({ error: 'So‘rov hajmi juda katta.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error('[server error]', err);
  res.status(status).json({ error: status >= 500 ? 'Serverda ichki xatolik yuz berdi' : err.message });
});

app.listen(PORT, () => {
  console.log(`API + site server: http://localhost:${PORT} (db: ${DB_MODE})`);
});
