import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const JWT_SECRET = process.env.JWT_SECRET || 'javohir-portfolio-local-secret-change-in-production';
const TOKEN_TTL = '7d';
const MEDIA_TTL = '2h';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return false;
    const candidate = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, typ: 'auth' }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function signMediaToken(user) {
  return jwt.sign({ sub: user.id, typ: 'media' }, JWT_SECRET, { expiresIn: MEDIA_TTL });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export function bearerFromRequest(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (typeof req.query?.token === 'string' && req.query.token) return req.query.token;
  return null;
}

export function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at };
}
