import express from 'express';
import {
  createSession,
  destroySession,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  requireAdmin,
  requireAuth,
  verifyPassword,
} from './auth.js';
import {
  COVER_THEMES,
  DAY_MS,
  mapBook,
  mapUser,
  RULES,
} from './db.js';
import {
  compareBooksByShelf,
  DDC_DIVISION_BY_CODE,
  DDC_MAIN_BY_CODE,
  ddcCatalog,
  resolveClassification,
  SPECIAL_BY_CODE,
} from './ddc.js';
import { badRequest, conflict, HttpError, notFound } from './errors.js';
import { borrowBook, listLoans, renewLoan, returnBook } from './loans.js';
import { checkRateLimit, rateLimitError, resetRateLimit } from './security.js';

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_EMAIL_MAX = 5;
const LOGIN_IP_MAX = 30;
const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const REGISTER_IP_MAX = 10;
const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  'password',
  'password1',
  'qwerty123',
  '11111111',
  'abc12345',
  'iloveyou',
  'letmein1',
  'welcome1',
]);
const SORT_OPTIONS = {
  newest: 'created_at DESC, id DESC',
  title: 'id DESC',
  available: 'available_copies DESC, id DESC',
  ddc: 'id DESC',
};

function bodyObject(req) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('ข้อมูลที่ส่งมาไม่ถูกต้อง');
  }
  return body;
}

function parseId(value, label = 'รหัส') {
  const text = String(value ?? '').trim();
  if (!/^[1-9]\d{0,9}$/.test(text)) {
    throw badRequest(`${label}ไม่ถูกต้อง`);
  }
  return Number(text);
}

function clean(value) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
    : '';
}

function validatePassword(password) {
  if (password.length < 8 || password.length > 72) {
    return 'รหัสผ่านต้องมี 8–72 ตัวอักษร';
  }
  if (!/\p{L}/u.test(password) || !/[0-9]/.test(password)) {
    return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return 'รหัสผ่านนี้คาดเดาง่ายเกินไป กรุณาใช้รหัสผ่านอื่น';
  }
  return null;
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function optionalInt(value, min, max, label) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw badRequest(`${label}ต้องเป็นจำนวนเต็มระหว่าง ${min}–${max}`);
  }
  return number;
}

function validateBook(body, db, excludeId = null) {
  const title = clean(body.title);
  if (title.length < 1 || title.length > 180) {
    throw badRequest('กรุณากรอกชื่อหนังสือ 1–180 ตัวอักษร');
  }

  const author = clean(body.author);
  if (author.length < 1 || author.length > 120) {
    throw badRequest('กรุณากรอกชื่อผู้แต่ง 1–120 ตัวอักษร');
  }

  const classification = resolveClassification({
    scheme: body.scheme,
    ddcClass: body.ddcClass,
    ddcDivision: body.ddcDivision,
    specialCode: body.specialCode,
  });
  if (!classification) {
    if (clean(body.scheme) === 'special') {
      throw badRequest('กรุณาเลือกสัญลักษณ์พิเศษให้ถูกต้อง');
    }
    throw badRequest('กรุณาเลือกเลขหมู่ดิวอี้และหมวดย่อยให้ถูกต้อง');
  }

  const isbn = clean(body.isbn);
  if (isbn.length > 30) throw badRequest('ISBN ต้องไม่เกิน 30 ตัวอักษร');

  const description = clean(body.description);
  if (description.length > 1500) {
    throw badRequest('คำแนะนำหนังสือต้องไม่เกิน 1,500 ตัวอักษร');
  }

  const cover = body.cover === undefined || body.cover === '' ? 'forest' : body.cover;
  if (!COVER_THEMES.includes(cover)) throw badRequest('ธีมปกไม่ถูกต้อง');

  const maxThaiYear = new Date().getFullYear() + 543 + 1;
  const publishedYear = optionalInt(body.publishedYear, 1000, maxThaiYear, 'ปีที่พิมพ์');
  const pages = optionalInt(body.pages, 1, 20000, 'จำนวนหน้า');

  const totalCopies = Number(body.totalCopies);
  if (!Number.isInteger(totalCopies) || totalCopies < 1 || totalCopies > 99) {
    throw badRequest('จำนวนเล่มทั้งหมดต้องเป็นจำนวนเต็ม 1–99 เล่ม');
  }

  if (isbn) {
    const duplicate = db
      .prepare('SELECT id FROM books WHERE isbn = ? AND archived = 0 AND id != ?')
      .get(isbn, excludeId ?? 0);
    if (duplicate) throw conflict('ISBN นี้มีอยู่ในระบบแล้ว', 'ISBN_TAKEN');
  }

  return {
    title,
    author,
    classification,
    isbn,
    description,
    cover,
    publishedYear,
    pages,
    totalCopies,
  };
}

export function createApiRouter(db) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  router.get('/overview', (_req, res) => {
    const books = db
      .prepare(`
        SELECT
          COUNT(*) AS titles,
          COALESCE(SUM(total_copies), 0) AS copies,
          COALESCE(SUM(available_copies), 0) AS availableCopies,
          COUNT(DISTINCT category) AS categories
        FROM books
        WHERE archived = 0
      `)
      .get();
    const members = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'member'")
      .get();
    const ddcClasses = db
      .prepare(
        "SELECT COUNT(DISTINCT ddc_class) AS count FROM books WHERE archived = 0 AND scheme = 'ddc'",
      )
      .get().count;
    const specialSymbols = db
      .prepare(
        "SELECT COUNT(DISTINCT special_code) AS count FROM books WHERE archived = 0 AND scheme = 'special'",
      )
      .get().count;
    const ddc = ddcCatalog();
    res.json({
      titles: books.titles,
      copies: books.copies,
      availableCopies: books.availableCopies,
      categories: books.categories,
      ddcClasses,
      specialSymbols,
      ddc: {
        mainClasses: ddc.mainClasses.length,
        divisions: ddc.divisions.length,
        specialSymbols: ddc.specialSymbols.length,
      },
      members: members.count,
      rules: RULES,
    });
  });

  router.get('/ddc', (_req, res) => {
    res.json(ddcCatalog());
  });

  // ---------- Authentication ----------

  router.post('/auth/register', (req, res) => {
    const ip = req.ip || 'unknown';
    const limit = checkRateLimit(`register:ip:${ip}`, {
      windowMs: REGISTER_WINDOW_MS,
      max: REGISTER_IP_MAX,
    });
    if (!limit.allowed) {
      throw rateLimitError(limit.retryAfter, 'สมัครสมาชิกบ่อยเกินไป กรุณาลองใหม่ภายหลัง');
    }

    const body = bodyObject(req);
    const name = clean(body.name);
    if (name.length < 2 || name.length > 80) {
      throw badRequest('กรุณากรอกชื่อ–นามสกุล 2–80 ตัวอักษร');
    }

    const email = clean(body.email).toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 120) {
      throw badRequest('รูปแบบอีเมลไม่ถูกต้อง');
    }

    const password = typeof body.password === 'string' ? body.password : '';
    const passwordError = validatePassword(password);
    if (passwordError) throw badRequest(passwordError);

    const studentId = clean(body.studentId);
    if (studentId.length > 40) throw badRequest('รหัสนักเรียนต้องไม่เกิน 40 ตัวอักษร');

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) throw conflict('อีเมลนี้ถูกใช้งานแล้ว', 'EMAIL_TAKEN');

    const createdAt = new Date().toISOString();
    const result = db
      .prepare(`
        INSERT INTO users (name, email, password_hash, role, student_id, created_at)
        VALUES (?, ?, ?, 'member', ?, ?)
      `)
      .run(name, email, hashPassword(password), studentId || null, createdAt);

    const user = mapUser(
      db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid)),
    );
    createSession(db, user.id, res, req);
    res.status(201).json({ user });
  });

  router.post('/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    const body = bodyObject(req);
    const email = clean(body.email).toLowerCase();
    const emailKey = `login:email:${ip}:${email}`;
    const ipKey = `login:ip:${ip}`;
    const emailLimit = checkRateLimit(emailKey, {
      windowMs: LOGIN_WINDOW_MS,
      max: LOGIN_EMAIL_MAX,
    });
    const ipLimit = checkRateLimit(ipKey, {
      windowMs: LOGIN_WINDOW_MS,
      max: LOGIN_IP_MAX,
    });
    if (!emailLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(
        emailLimit.allowed ? 0 : emailLimit.retryAfter,
        ipLimit.allowed ? 0 : ipLimit.retryAfter,
      );
      throw rateLimitError(
        retryAfter,
        'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่',
      );
    }

    const rawPassword = typeof body.password === 'string' ? body.password : '';
    const password = rawPassword.length > 200 ? '' : rawPassword;
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const passwordOk = verifyPassword(
      password,
      row ? row.password_hash : DUMMY_PASSWORD_HASH,
    );
    if (!row || !passwordOk) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    }

    resetRateLimit(emailKey);
    createSession(db, row.id, res, req);
    res.json({ user: mapUser(row) });
  });

  router.post('/auth/logout', (req, res) => {
    destroySession(db, req, res);
    res.status(204).end();
  });

  router.get('/auth/me', (req, res) => {
    res.json({ user: req.user });
  });

  // ---------- Books ----------

  router.get('/books', (req, res) => {
    const where = ['archived = 0'];
    const params = [];

    const query = String(req.query.q ?? '').trim().slice(0, 100);
    if (query) {
      const like = `%${escapeLike(query)}%`;
      where.push(`(
        title LIKE ? ESCAPE '\\' OR
        author LIKE ? ESCAPE '\\' OR
        isbn LIKE ? ESCAPE '\\' OR
        category LIKE ? ESCAPE '\\'
      )`);
      params.push(like, like, like, like);
    }

    const scheme = String(req.query.scheme ?? '').trim().toLowerCase();
    if (scheme === 'ddc' || scheme === 'special') {
      where.push('scheme = ?');
      params.push(scheme);
    }

    const ddcClass = String(req.query.ddc ?? '').trim();
    if (ddcClass) {
      if (!DDC_MAIN_BY_CODE.has(ddcClass)) throw badRequest('เลขหมู่ดิวอี้ไม่ถูกต้อง');
      where.push("scheme = 'ddc' AND ddc_class = ?");
      params.push(ddcClass);
    }

    const division = String(req.query.division ?? '').trim();
    if (division) {
      const found = DDC_DIVISION_BY_CODE.get(division);
      if (!found) throw badRequest('หมวดย่อยดิวอี้ไม่ถูกต้อง');
      if (ddcClass && found.main !== ddcClass) {
        throw badRequest('หมวดย่อยไม่ตรงกับหมวดหลักที่เลือก');
      }
      where.push("scheme = 'ddc' AND ddc_division = ?");
      params.push(division);
    }

    const special = String(req.query.special ?? '').trim();
    if (special) {
      const found = SPECIAL_BY_CODE.get(special);
      if (!found) throw badRequest('สัญลักษณ์พิเศษไม่ถูกต้อง');
      where.push("scheme = 'special' AND special_code = ?");
      params.push(found.code);
    }

    const category = String(req.query.category ?? '').trim().slice(0, 80);
    if (category) {
      where.push('category = ?');
      params.push(category);
    }

    const available = String(req.query.available ?? '').toLowerCase();
    if (available === '1' || available === 'true') {
      where.push('available_copies > 0');
    }

    const sortKey = String(req.query.sort ?? 'newest');
    const sort = SORT_OPTIONS[sortKey] ?? SORT_OPTIONS.newest;
    const rows = db
      .prepare(`SELECT * FROM books WHERE ${where.join(' AND ')} ORDER BY ${sort}`)
      .all(...params);
    const books = rows.map(mapBook);

    // เรียงชื่อภาษาไทยด้วย collator ของ Node เพื่อให้ตรงกับที่ผู้ใช้อ่าน
    if (sortKey === 'title') {
      books.sort((a, b) => a.title.localeCompare(b.title, 'th'));
    } else if (sortKey === 'available') {
      books.sort(
        (a, b) =>
          b.availableCopies - a.availableCopies || a.title.localeCompare(b.title, 'th'),
      );
    } else if (sortKey === 'ddc') {
      books.sort(compareBooksByShelf);
    }

    res.json({ books, total: books.length });
  });

  router.get('/books/:id', (req, res) => {
    const id = parseId(req.params.id, 'รหัสหนังสือ');
    const row = db.prepare('SELECT * FROM books WHERE id = ? AND archived = 0').get(id);
    if (!row) throw notFound('ไม่พบหนังสือเล่มนี้ในคลัง');
    res.json({ book: mapBook(row) });
  });

  router.post('/books', requireAdmin, (req, res) => {
    const data = validateBook(bodyObject(req), db);
    const { classification } = data;
    const result = db
      .prepare(`
        INSERT INTO books (
          title, author, isbn, category, scheme, ddc_class, ddc_division, special_code,
          description, cover, published_year, pages, total_copies, available_copies, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        data.title,
        data.author,
        data.isbn || null,
        classification.category,
        classification.scheme,
        classification.ddcClass,
        classification.ddcDivision,
        classification.specialCode,
        data.description || null,
        data.cover,
        data.publishedYear,
        data.pages,
        data.totalCopies,
        data.totalCopies,
        new Date().toISOString(),
      );

    const row = db.prepare('SELECT * FROM books WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ book: mapBook(row) });
  });

  router.put('/books/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id, 'รหัสหนังสือ');
    const existing = db.prepare('SELECT * FROM books WHERE id = ? AND archived = 0').get(id);
    if (!existing) throw notFound('ไม่พบหนังสือเล่มนี้ในคลัง');

    const data = validateBook(bodyObject(req), db, id);
    const borrowed = existing.total_copies - existing.available_copies;
    if (data.totalCopies < borrowed) {
      throw conflict(
        `มีหนังสือเล่มนี้ถูกยืมอยู่ ${borrowed} เล่ม จึงตั้งจำนวนได้ไม่น้อยกว่า ${borrowed} เล่ม`,
        'COPIES_IN_USE',
      );
    }

    const availableCopies = data.totalCopies - borrowed;
    const { classification } = data;
    db.prepare(`
      UPDATE books SET
        title = ?, author = ?, isbn = ?, category = ?, scheme = ?, ddc_class = ?, ddc_division = ?,
        special_code = ?, description = ?, cover = ?, published_year = ?, pages = ?,
        total_copies = ?, available_copies = ?
      WHERE id = ?
    `).run(
      data.title,
      data.author,
      data.isbn || null,
      classification.category,
      classification.scheme,
      classification.ddcClass,
      classification.ddcDivision,
      classification.specialCode,
      data.description || null,
      data.cover,
      data.publishedYear,
      data.pages,
      data.totalCopies,
      availableCopies,
      id,
    );

    res.json({ book: mapBook(db.prepare('SELECT * FROM books WHERE id = ?').get(id)) });
  });

  router.delete('/books/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id, 'รหัสหนังสือ');
    const existing = db.prepare('SELECT id FROM books WHERE id = ? AND archived = 0').get(id);
    if (!existing) throw notFound('ไม่พบหนังสือเล่มนี้ในคลัง');

    const active = db
      .prepare('SELECT COUNT(*) AS count FROM loans WHERE book_id = ? AND returned_at IS NULL')
      .get(id);
    if (active.count > 0) {
      throw conflict(
        `ยังมีหนังสือเล่มนี้ถูกยืมอยู่ ${active.count} เล่ม กรุณารอรับคืนก่อนลบ`,
        'BOOK_IN_USE',
      );
    }

    // เก็บประวัติการยืมเดิมไว้ โดยซ่อนหนังสือออกจากคลังแทนการลบแถวถาวร
    db.prepare('UPDATE books SET archived = 1 WHERE id = ?').run(id);
    res.status(204).end();
  });

  // ---------- Loans ----------

  router.get('/loans', requireAuth, (req, res) => {
    const userId = req.user.role === 'admin' ? null : req.user.id;
    const status = String(req.query.status ?? 'all').toLowerCase();
    const q = String(req.query.q ?? '').trim().slice(0, 100);
    const loans = listLoans(db, { userId, status, q });
    res.json({ loans });
  });

  router.post('/loans', requireAuth, (req, res) => {
    if (req.user.role !== 'member') {
      throw new HttpError(403, 'FORBIDDEN', 'บัญชีบรรณารักษ์ไม่สามารถยืมหนังสือได้');
    }
    const body = bodyObject(req);
    const bookId = parseId(body.bookId, 'รหัสหนังสือ');
    const loan = borrowBook(db, req.user.id, bookId);
    res.status(201).json({ loan });
  });

  router.post('/loans/:id/renew', requireAuth, (req, res) => {
    const id = parseId(req.params.id, 'รหัสรายการยืม');
    const loan = renewLoan(db, id, req.user);
    res.json({ loan });
  });

  router.post('/loans/:id/return', requireAuth, (req, res) => {
    const id = parseId(req.params.id, 'รหัสรายการยืม');
    const loan = returnBook(db, id, req.user);
    res.json({ loan });
  });

  // ---------- Statistics ----------

  router.get('/stats', requireAuth, (req, res) => {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    if (req.user.role === 'admin') {
      const books = db
        .prepare(`
          SELECT
            COUNT(*) AS titles,
            COALESCE(SUM(total_copies), 0) AS copies,
            COALESCE(SUM(available_copies), 0) AS availableCopies
          FROM books WHERE archived = 0
        `)
        .get();
      const activeLoans = db
        .prepare('SELECT COUNT(*) AS count FROM loans WHERE returned_at IS NULL')
        .get().count;
      const overdueLoans = db
        .prepare(
          'SELECT COUNT(*) AS count FROM loans WHERE returned_at IS NULL AND due_at < ?',
        )
        .get(nowIso).count;
      const totalLoans = db.prepare('SELECT COUNT(*) AS count FROM loans').get().count;
      const members = db
        .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'member'")
        .get().count;
      const finesCollected = db
        .prepare('SELECT COALESCE(SUM(fine), 0) AS total FROM loans WHERE returned_at IS NOT NULL')
        .get().total;

      return res.json({
        scope: 'admin',
        titles: books.titles,
        copies: books.copies,
        availableCopies: books.availableCopies,
        activeLoans,
        overdueLoans,
        totalLoans,
        returnedLoans: totalLoans - activeLoans,
        members,
        finesCollected,
        rules: RULES,
      });
    }

    const loans = listLoans(db, { userId: req.user.id }, now);
    const active = loans.filter((loan) => loan.status !== 'returned');
    const overdueLoans = active.filter((loan) => loan.status === 'overdue').length;
    const dueSoon = active.filter(
      (loan) =>
        loan.status === 'borrowed' && Date.parse(loan.dueAt) - now <= 3 * DAY_MS,
    ).length;
    const fines = loans.reduce((sum, loan) => sum + loan.fine, 0);

    res.json({
      scope: 'member',
      activeLoans: active.length,
      overdueLoans,
      dueSoon,
      totalBorrowed: loans.length,
      fines,
      rules: RULES,
    });
  });

  return router;
}
