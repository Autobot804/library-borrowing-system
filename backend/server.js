import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './src/app.js';
import { defaultDbPath } from './src/db.js';
import { getSeedAccounts } from './src/seed.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 3000;
const dbPath = process.env.DB_PATH || defaultDbPath(rootDir);

const app = createApp({ dbPath });
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`ชั้นหนังสือ พร้อมใช้งานที่ http://127.0.0.1:${port}`);
  console.log(`ฐานข้อมูล: ${dbPath}`);
  if (process.env.NODE_ENV !== 'production') {
    for (const account of getSeedAccounts()) {
      console.log(`บัญชีทดลอง (${account.role === 'admin' ? 'บรรณารักษ์' : 'นักเรียน'}): ${account.email} / ${account.password}`);
    }
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`พอร์ต ${port} ถูกใช้งานอยู่ กรุณาตั้งค่า PORT เป็นหมายเลขอื่น`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

function shutdown() {
  server.close(() => {
    try {
      app.locals.db.close();
    } catch {
      // ฐานข้อมูลอาจถูกปิดไปแล้ว
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
