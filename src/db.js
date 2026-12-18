import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { describeBookShelf, migrateBookClassification } from './ddc.js';

export const DAY_MS = 24 * 60 * 60 * 1000;

export const RULES = Object.freeze({
  loanDays: 14,
  renewDays: 7,
  maxActiveLoans: 3,
  finePerDay: 5,
});

export const COVER_THEMES = Object.freeze([
  'forest',
  'coral',
  'sun',
  'ink',
  'lilac',
  'sky',
  'rose',
  'moss',
]);

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('member', 'admin')),
    student_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    isbn TEXT,
    category TEXT NOT NULL,
    scheme TEXT NOT NULL DEFAULT 'ddc' CHECK (scheme IN ('ddc', 'special')),
    ddc_class TEXT,
    ddc_division TEXT,
    special_code TEXT,
    description TEXT,
    cover TEXT NOT NULL DEFAULT 'forest',
    published_year INTEGER,
    pages INTEGER,
    total_copies INTEGER NOT NULL CHECK (total_copies >= 0),
    available_copies INTEGER NOT NULL CHECK (available_copies >= 0),
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    borrowed_at TEXT NOT NULL,
    due_at TEXT NOT NULL,
    returned_at TEXT,
    renewed INTEGER NOT NULL DEFAULT 0,
    fine INTEGER NOT NULL DEFAULT 0,
    returned_by INTEGER REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
  CREATE INDEX IF NOT EXISTS idx_loans_user ON loans(user_id);
  CREATE INDEX IF NOT EXISTS idx_loans_book ON loans(book_id);
  CREATE INDEX IF NOT EXISTS idx_loans_active ON loans(returned_at, due_at);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;

export function openDatabase(file) {
  if (file !== ':memory:') {
    mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(SCHEMA);
  migrateBookClassification(db);
  return db;
}

export function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    studentId: row.student_id ?? null,
    createdAt: row.created_at,
  };
}

export function mapBook(row) {
  if (!row) return null;
  const shelf = describeBookShelf(row);
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    isbn: row.isbn ?? '',
    category: shelf.classLabel,
    scheme: shelf.scheme,
    ddcClass: shelf.ddcClass,
    ddcDivision: shelf.ddcDivision,
    specialCode: shelf.specialCode,
    classCode: shelf.classCode,
    className: shelf.className,
    classLabel: shelf.classLabel,
    callNumber: shelf.callNumber,
    description: row.description ?? '',
    cover: COVER_THEMES.includes(row.cover) ? row.cover : 'forest',
    publishedYear: row.published_year ?? null,
    pages: row.pages ?? null,
    totalCopies: row.total_copies,
    availableCopies: row.available_copies,
    createdAt: row.created_at,
  };
}

export function mapLoan(row, now = Date.now()) {
  if (!row) return null;

  const returned = Boolean(row.returned_at);
  const dueMs = Date.parse(row.due_at);
  const overdueDays = returned
    ? Math.max(0, Math.ceil((Date.parse(row.returned_at) - dueMs) / DAY_MS))
    : Math.max(0, Math.ceil((now - dueMs) / DAY_MS));
  const status = returned ? 'returned' : overdueDays > 0 ? 'overdue' : 'borrowed';

  const loan = {
    id: row.id,
    bookId: row.book_id,
    userId: row.user_id,
    borrowedAt: row.borrowed_at,
    dueAt: row.due_at,
    returnedAt: row.returned_at ?? null,
    renewed: Boolean(row.renewed),
    returnedBy: row.returned_by ?? null,
    overdueDays,
    fine: returned ? row.fine : overdueDays * RULES.finePerDay,
    status,
  };

  if (row.book_title !== undefined) {
    const shelf = describeBookShelf({
      author: row.book_author,
      category: row.book_category,
      scheme: row.book_scheme,
      ddcClass: row.book_ddc_class,
      ddcDivision: row.book_ddc_division,
      specialCode: row.book_special_code,
    });
    loan.book = {
      id: row.book_id,
      title: row.book_title,
      author: row.book_author,
      cover: COVER_THEMES.includes(row.book_cover) ? row.book_cover : 'forest',
      category: shelf.classLabel,
      scheme: shelf.scheme,
      ddcClass: shelf.ddcClass,
      ddcDivision: shelf.ddcDivision,
      specialCode: shelf.specialCode,
      classCode: shelf.classCode,
      className: shelf.className,
      callNumber: shelf.callNumber,
    };
  }

  if (row.member_name !== undefined) {
    loan.member = {
      id: row.user_id,
      name: row.member_name,
      email: row.member_email,
      studentId: row.member_student_id ?? null,
    };
  }

  return loan;
}

export function defaultDbPath(rootDir) {
  return path.join(rootDir, 'data', 'library.db');
}
