import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sessionMiddleware } from './auth.js';
import { defaultDbPath, openDatabase } from './db.js';
import { createApiRouter } from './routes.js';
import {
  apiNoStore,
  apiRateLimit,
  hostGuard,
  originGuard,
  securityHeaders,
} from './security.js';
import { seedDatabase } from './seed.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(currentDir, '../..');

export function createApp({
  dbPath = process.env.DB_PATH || defaultDbPath(rootDir),
  staticDir = path.join(rootDir, 'frontend'),
  seed = true,
} = {}) {
  const db = openDatabase(dbPath);
  if (seed) seedDatabase(db);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(securityHeaders);
  app.use(hostGuard);
  app.use(originGuard);
  app.use(express.json({ limit: '100kb', strict: true }));
  app.use(sessionMiddleware(db));
  app.use('/api', apiNoStore);
  app.use('/api', apiRateLimit);
  app.use('/api', createApiRouter(db));

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'ไม่พบเส้นทางที่ร้องขอ' },
    });
  });

  app.use(
    express.static(staticDir, {
      dotfiles: 'deny',
      index: 'index.html',
      etag: true,
      maxAge: 0,
    }),
  );

  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: { code: 'INVALID_JSON', message: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' },
      });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'ข้อมูลที่ส่งมามีขนาดใหญ่เกินไป' },
      });
    }

    const status = Number.isInteger(err.status) ? err.status : 500;
    if (status >= 500) console.error(err);
    if (err.retryAfter) res.setHeader('Retry-After', String(err.retryAfter));

    res.status(status).json({
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: status >= 500 ? 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' : err.message,
      },
    });
  });

  app.locals.db = db;
  return app;
}
