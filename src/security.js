import { HttpError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const DEFAULT_ALLOWED_HOSTS = 'localhost,127.0.0.1,[::1]';
const ALLOWED_HOSTS = new Set(
  (process.env.ALLOWED_HOSTS || DEFAULT_ALLOWED_HOSTS)
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
);

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data:",
  "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'none'",
].join('; ');

export function securityHeaders(_req, res, next) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (process.env.COOKIE_SECURE === 'true' || process.env.ENABLE_HSTS === 'true') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
}

function rejectHost(req, res) {
  if (req.path.startsWith('/api')) {
    return res.status(400).json({
      error: { code: 'BAD_HOST', message: 'คำขอไม่ถูกต้อง' },
    });
  }
  return res.status(400).type('text/plain').send('Bad Request');
}

export function hostGuard(req, res, next) {
  const host = req.headers.host;
  if (!host) return rejectHost(req, res);
  let hostname;
  try {
    hostname = new URL(`http://${host}`).hostname.toLowerCase();
  } catch {
    return rejectHost(req, res);
  }
  if (!ALLOWED_HOSTS.has(hostname)) return rejectHost(req, res);
  next();
}

function hostKeyFromHostHeader(host) {
  try {
    const url = new URL(`http://${host}`);
    return `${url.hostname.toLowerCase()}:${url.port || '80'}`;
  } catch {
    return null;
  }
}

function hostKeyFromOrigin(origin) {
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const port = url.port || (url.protocol === 'https:' ? '443' : '80');
    return `${url.hostname.toLowerCase()}:${port}`;
  } catch {
    return null;
  }
}

function rejectCsrf(res) {
  return res.status(403).json({
    error: { code: 'CSRF_BLOCKED', message: 'คำขอไม่ผ่านการตรวจสอบความปลอดภัย' },
  });
}

export function originGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return rejectCsrf(res);
  }

  const origin = req.headers.origin;
  if (origin) {
    const originKey = hostKeyFromOrigin(origin);
    const hostKey = hostKeyFromHostHeader(req.headers.host || '');
    if (!originKey || !hostKey || originKey !== hostKey) return rejectCsrf(res);
  }

  next();
}

export function apiNoStore(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  next();
}

const buckets = new Map();
const MAX_BUCKETS = 5000;

function pruneBuckets(now) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
}

export function checkRateLimit(key, { windowMs, max }) {
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    buckets.set(key, entry);
    pruneBuckets(now);
  }
  entry.count += 1;
  return {
    allowed: entry.count <= max,
    remaining: Math.max(0, max - entry.count),
    retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(key) {
  buckets.delete(key);
}

export function rateLimitError(retryAfter, message = 'มีคำขอมากเกินไป กรุณาลองใหม่ภายหลัง') {
  const error = new HttpError(429, 'TOO_MANY_REQUESTS', message);
  error.retryAfter = retryAfter;
  return error;
}

export function apiRateLimit(req, _res, next) {
  const result = checkRateLimit(`api:${req.ip || 'unknown'}`, {
    windowMs: 60 * 1000,
    max: 600,
  });
  if (!result.allowed) {
    return next(rateLimitError(result.retryAfter, 'มีคำขอมากเกินไป กรุณาลองใหม่ภายหลัง'));
  }
  next();
}
