import { icon } from './icons.js';

export const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_FMT = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const LONG_DATE_FMT = new Intl.DateTimeFormat('th-TH', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return DATE_FMT.format(date);
}

export function todayLong(date = new Date()) {
  return LONG_DATE_FMT.format(date);
}

export function daysLeft(iso) {
  return Math.ceil((Date.parse(iso) - Date.now()) / DAY_MS);
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'สวัสดีตอนเช้า';
  if (hour < 17) return 'สวัสดีตอนบ่าย';
  return 'สวัสดีตอนเย็น';
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return `${parts[0][0]}${parts[1]?.[0] || ''}`.toUpperCase();
}

export function roleLabel(role) {
  return role === 'admin' ? 'บรรณารักษ์' : 'สมาชิกห้องสมุด';
}

export function borrowState(book, state) {
  const rules = state.stats?.rules || { maxActiveLoans: 3 };
  if (!state.user) {
    return { can: false, reason: 'guest', label: 'เข้าสู่ระบบเพื่อยืม' };
  }
  if (state.user.role !== 'member') {
    return { can: false, reason: 'admin', label: 'จัดการหนังสือ' };
  }
  if (book.availableCopies <= 0) {
    return { can: false, reason: 'out', label: 'หมดชั่วคราว' };
  }
  if ((state.stats?.activeLoans ?? 0) >= rules.maxActiveLoans) {
    return { can: false, reason: 'limit', label: `ยืมครบ ${rules.maxActiveLoans} เล่ม` };
  }
  if (state.loans.some((loan) => loan.bookId === book.id && loan.status !== 'returned')) {
    return { can: false, reason: 'duplicate', label: 'คุณยืมเล่มนี้อยู่' };
  }
  return { can: true, reason: null, label: 'ยืมเลย' };
}

export function statusPill(loan) {
  if (loan.status === 'returned') {
    return `<span class="pill pill-neutral">${icon('check', 13)} คืนแล้ว</span>`;
  }
  if (loan.status === 'overdue') {
    return `<span class="pill pill-danger">${icon('alert', 13)} เกินกำหนด ${loan.overdueDays} วัน</span>`;
  }
  const remaining = Math.max(0, daysLeft(loan.dueAt));
  const tone = remaining <= 3 ? 'pill-warning' : 'pill-ok';
  return `<span class="pill ${tone}">${icon('clock', 13)} เหลือ ${remaining} วัน</span>`;
}

