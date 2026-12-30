#!/usr/bin/env node
// Foydalanuvchi (masalan, admin) parolini almashtirish:
//   node scripts/set-admin-password.mjs admin@javohir.dev "YangiParol123!"
// Lohiya ildizidagi .env (DB_FILE, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN) hisobga olinadi.
// Turso ishlatilsa — masofaviy bazadagi parol ham almashtiriladi.
import '../server/env.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { hashPassword } from '../server/auth.js';

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Foydalanish: node scripts/set-admin-password.mjs <email> <yangi-parol>');
  process.exit(1);
}
if (password.length < 6) {
  console.error('Parol kamida 6 ta belgidan iborat bo‘lsin');
  process.exit(1);
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tursoUrl = (process.env.TURSO_DATABASE_URL || '').trim();
const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').trim();
const dbFile = path.resolve(process.env.DB_FILE || path.join(root, 'server', 'data', 'app.db'));
const client = tursoUrl && !tursoUrl.startsWith('file:')
  ? createClient({ url: tursoUrl, authToken: tursoToken || undefined })
  : createClient({ url: `file:${(tursoUrl ? tursoUrl.slice(5) : dbFile).replace(/\\/g, '/')}` });

try {
  const result = await client.execute({
    sql: 'UPDATE users SET password_hash = ? WHERE lower(email) = lower(?)',
    args: [hashPassword(password), email.trim()],
  });
  if (Number(result.rowsAffected) === 0) {
    const admins = await client.execute("SELECT email FROM users WHERE role = 'admin'");
    console.error(`Foydalanuvchi topilmadi: ${email}`);
    if (admins.rows.length) console.error(`Mavjud adminlar: ${admins.rows.map((r) => r.email).join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log(`Parol yangilandi: ${email}`);
  }
} finally {
  client.close();
}
