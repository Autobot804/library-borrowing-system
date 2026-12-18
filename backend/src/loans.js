import { DAY_MS, mapLoan, RULES } from './db.js';
import { conflict, HttpError, notFound } from './errors.js';

const LOAN_SELECT = `
  SELECT
    l.*,
    b.title AS book_title,
    b.author AS book_author,
    b.cover AS book_cover,
    b.category AS book_category,
    b.scheme AS book_scheme,
    b.ddc_class AS book_ddc_class,
    b.ddc_division AS book_ddc_division,
    b.special_code AS book_special_code,
    u.name AS member_name,
    u.email AS member_email,
    u.student_id AS member_student_id
  FROM loans l
  JOIN books b ON b.id = l.book_id
  JOIN users u ON u.id = l.user_id
`;

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function getLoanById(db, id, now = Date.now()) {
  const row = db.prepare(`${LOAN_SELECT} WHERE l.id = ?`).get(id);
  return mapLoan(row, now);
}

export function listLoans(db, { userId = null, status = 'all', q = '' } = {}, now = Date.now()) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('l.user_id = ?');
    params.push(userId);
  }

  const statusFilter = String(status || 'all').toLowerCase();
  if (statusFilter === 'active') {
    where.push('l.returned_at IS NULL');
  } else if (statusFilter === 'overdue') {
    where.push('l.returned_at IS NULL AND l.due_at < ?');
    params.push(new Date(now).toISOString());
  } else if (statusFilter === 'returned') {
    where.push('l.returned_at IS NOT NULL');
  }

  const query = String(q || '').trim();
  if (query) {
    const like = `%${escapeLike(query)}%`;
    where.push(`(
      b.title LIKE ? ESCAPE '\\' OR
      b.author LIKE ? ESCAPE '\\' OR
      b.category LIKE ? ESCAPE '\\' OR
      u.name LIKE ? ESCAPE '\\' OR
      u.email LIKE ? ESCAPE '\\'
    )`);
    params.push(like, like, like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(`${LOAN_SELECT} ${clause} ORDER BY l.borrowed_at DESC, l.id DESC`)
    .all(...params);

  return rows.map((row) => mapLoan(row, now));
}

export function borrowBook(db, userId, bookId, now = Date.now()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const book = db
      .prepare('SELECT * FROM books WHERE id = ? AND archived = 0')
      .get(bookId);
    if (!book) throw notFound('ไม่พบหนังสือเล่มนี้ในคลัง');

    const duplicate = db
      .prepare('SELECT id FROM loans WHERE user_id = ? AND book_id = ? AND returned_at IS NULL')
      .get(userId, bookId);
    if (duplicate) {
      throw conflict('คุณกำลังยืมหนังสือเล่มนี้อยู่แล้ว', 'ALREADY_BORROWED');
    }

    const active = db
      .prepare('SELECT COUNT(*) AS count FROM loans WHERE user_id = ? AND returned_at IS NULL')
      .get(userId);
    if (active.count >= RULES.maxActiveLoans) {
      throw conflict(
        `คุณยืมหนังสือครบ ${RULES.maxActiveLoans} เล่มแล้ว กรุณาคืนหนังสือก่อนยืมเล่มใหม่`,
        'LOAN_LIMIT',
      );
    }

    if (book.available_copies <= 0) {
      throw conflict('หนังสือเล่มนี้ถูกยืมครบทุกเล่มแล้ว', 'OUT_OF_STOCK');
    }

    const borrowedAt = new Date(now).toISOString();
    const dueAt = new Date(now + RULES.loanDays * DAY_MS).toISOString();

    const updated = db
      .prepare(`
        UPDATE books
        SET available_copies = available_copies - 1
        WHERE id = ? AND archived = 0 AND available_copies > 0
      `)
      .run(bookId);
    if (updated.changes !== 1) {
      throw conflict('หนังสือเล่มนี้ถูกยืมครบทุกเล่มแล้ว', 'OUT_OF_STOCK');
    }

    const result = db
      .prepare(`
        INSERT INTO loans (book_id, user_id, borrowed_at, due_at)
        VALUES (?, ?, ?, ?)
      `)
      .run(bookId, userId, borrowedAt, dueAt);

    db.exec('COMMIT');
    return getLoanById(db, Number(result.lastInsertRowid), now);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function renewLoan(db, loanId, actor, now = Date.now()) {
  const loan = getLoanById(db, loanId, now);
  if (!loan) throw notFound('ไม่พบรายการยืมนี้');

  if (actor.role !== 'admin' && loan.userId !== actor.id) {
    throw new HttpError(403, 'FORBIDDEN', 'คุณต่ออายุได้เฉพาะรายการยืมของตัวเอง');
  }
  if (loan.status === 'returned') {
    throw conflict('รายการนี้คืนหนังสือแล้ว ไม่สามารถต่ออายุได้');
  }
  if (loan.overdueDays > 0) {
    throw conflict('เลยกำหนดคืนแล้ว จึงไม่สามารถต่ออายุได้ กรุณาคืนหนังสือ');
  }
  if (loan.renewed) {
    throw conflict('รายการยืมนี้ต่ออายุไปแล้ว (ต่ออายุได้ 1 ครั้งต่อการยืม)');
  }

  const dueAt = new Date(Date.parse(loan.dueAt) + RULES.renewDays * DAY_MS).toISOString();
  db.prepare('UPDATE loans SET due_at = ?, renewed = 1 WHERE id = ?').run(dueAt, loanId);
  return getLoanById(db, loanId, now);
}

export function returnBook(db, loanId, actor, now = Date.now()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const loan = getLoanById(db, loanId, now);
    if (!loan) throw notFound('ไม่พบรายการยืมนี้');

    if (actor.role !== 'admin' && loan.userId !== actor.id) {
      throw new HttpError(403, 'FORBIDDEN', 'คุณคืนได้เฉพาะรายการยืมของตัวเอง');
    }
    if (loan.status === 'returned') {
      throw conflict('รายการนี้คืนหนังสือเรียบร้อยแล้ว');
    }

    const fine = loan.overdueDays * RULES.finePerDay;
    const returnedAt = new Date(now).toISOString();

    db.prepare(`
      UPDATE loans
      SET returned_at = ?, fine = ?, returned_by = ?
      WHERE id = ? AND returned_at IS NULL
    `).run(returnedAt, fine, actor.id, loanId);

    db.prepare(`
      UPDATE books
      SET available_copies = MIN(total_copies, available_copies + 1)
      WHERE id = ?
    `).run(loan.bookId);

    db.exec('COMMIT');
    return getLoanById(db, loanId, now);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
