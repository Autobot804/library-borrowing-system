import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mapUser } from './db.js';

export const SESSION_COOKIE = 'library_session';
const SESSION_DAYS = 7;
const SCRYPT_KEY_LENGTH = 64;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, SCRYPT_KEY_LENGTH).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    if (expected.length === 0) return false;
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

// ใช้ตรวจรหัสผ่านหลอกเมื่อไม่พบอีเมล เพื่อไม่ให้เวลาตอบสนองบอกได้ว่าอีเมลมีอยู่ในระบบหรือไม่
export const DUMMY_PASSWORD_HASH = hashPassword(randomBytes(32).toString('hex'));

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function parseCookies(header) {
  const result = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      // ข้ามคุกกี้ที่เข้ารหัสผิดรูปแบบ ไม่ให้ทั้งคำขอพัง
    }
  }
  return result;
}

function serializeCookie(value, maxAgeSeconds, { secure = false } = {}) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
    'Priority=High',
  ];
  if (secure || process.env.COOKIE_SECURE === 'true') parts.push('Secure');
  return parts.join('; ');
}

export function sessionMiddleware(db) {
  const findSession = db.prepare(`
    SELECT s.expires_at, u.*
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `);
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');

  return (req, _res, next) => {
    req.user = null;
    req.sessionHash = null;

    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return next();

    const tokenHash = hashToken(token);
    const row = findSession.get(tokenHash);
    if (!row) return next();

    if (row.expires_at <= new Date().toISOString()) {
      deleteSession.run(tokenHash);
      return next();
    }

    req.user = mapUser(row);
    req.sessionHash = tokenHash;
    next();
  };
}

export function createSession(db, userId, res, req = null) {
  const token = randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  // ลบเซสชันเดิมของเบราว์เซอร์นี้ก่อนสร้างเซสชันใหม่ กันการยึดเซสชัน
  if (req?.sessionHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionHash);
  }
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(hashToken(token), userId, expires.toISOString(), now.toISOString());

  // เก็บเซสชันล่าสุดของผู้ใช้ไว้ไม่เกิน 5 เครื่อง
  db.prepare(`
    DELETE FROM sessions
    WHERE user_id = ? AND token_hash NOT IN (
      SELECT token_hash FROM sessions
      WHERE user_id = ?
      ORDER BY created_at DESC, rowid DESC
      LIMIT 5
    )
  `).run(userId, userId);

  res.setHeader(
    'Set-Cookie',
    serializeCookie(token, SESSION_DAYS * 24 * 60 * 60, { secure: Boolean(req?.secure) }),
  );
}

export function destroySession(db, req, res) {
  if (req.sessionHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionHash);
  }
  res.setHeader(
    'Set-Cookie',
    serializeCookie('', 0, { secure: Boolean(req?.secure) }),
  );
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    const error = new Error('กรุณาเข้าสู่ระบบก่อนใช้งาน');
    error.status = 401;
    error.code = 'UNAUTHENTICATED';
    return next(error);
  }
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    const error = new Error('กรุณาเข้าสู่ระบบก่อนใช้งาน');
    error.status = 401;
    error.code = 'UNAUTHENTICATED';
    return next(error);
  }
  if (req.user.role !== 'admin') {
    const error = new Error('เฉพาะบรรณารักษ์เท่านั้นที่ทำรายการนี้ได้');
    error.status = 403;
    error.code = 'FORBIDDEN';
    return next(error);
  }
  next();
}
