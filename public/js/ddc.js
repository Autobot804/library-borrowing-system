import { state } from './state.js';

// ฟังก์ชันเดียวกับ src/ddc.js เพื่อให้ตัวอย่างเลขเรียกหนังสือตรงกับเซิร์ฟเวอร์
export function authorInitial(author) {
  const text = String(author ?? '').trim();
  const first = [...text][0] || '?';
  return /[a-z]/i.test(first) ? first.toUpperCase() : first;
}

export function authorDigits(author) {
  const text = String(author ?? '').trim().normalize('NFC');
  let hash = 0;
  for (const character of text) {
    hash = (Math.imul(hash, 31) + character.codePointAt(0)) >>> 0;
  }
  return String(100 + (hash % 900));
}

export function buildCallNumber(classCode, author) {
  const code = String(classCode ?? '').trim();
  if (!code) return '';
  return `${code} ${authorInitial(author)} ${authorDigits(author)}`;
}

export function ddcDivisionItem(code) {
  return state.ddc?.divisions.find((item) => item.code === code) || null;
}

export function specialSymbol(code) {
  return state.ddc?.specialSymbols.find((item) => item.code === code) || null;
}

export function ddcClassLabel(code) {
  const division = ddcDivisionItem(code);
  return division ? `${division.code} ${division.name}` : String(code || '');
}

export function specialLabel(code) {
  const symbol = specialSymbol(code);
  return symbol ? `${symbol.code} ${symbol.name}` : String(code || '');
}

export function classificationLabel({ scheme, ddcClass, ddcDivision, specialCode }) {
  if (scheme === 'special') return specialLabel(specialCode) || specialCode || 'หมวดหมู่';
  return ddcClassLabel(ddcDivision || ddcClass) || ddcDivision || ddcClass || 'หมวดหมู่';
}

const SPECIAL_ORDER = ['น', 'Fic', 'รส', 'ยว', 'พ', 'อ', 'Ref', 'บ'];

export function compareBooksByShelf(first, second) {
  const firstSpecial = first.scheme === 'special';
  const secondSpecial = second.scheme === 'special';
  if (firstSpecial !== secondSpecial) return firstSpecial ? 1 : -1;

  if (firstSpecial) {
    const orderDiff =
      SPECIAL_ORDER.indexOf(first.specialCode) - SPECIAL_ORDER.indexOf(second.specialCode);
    if (orderDiff) return orderDiff;
  } else {
    const codeDiff = String(first.classCode || '').localeCompare(String(second.classCode || ''));
    if (codeDiff) return codeDiff;
  }

  const callDiff = String(first.callNumber || '').localeCompare(String(second.callNumber || ''), 'th');
  if (callDiff) return callDiff;
  return String(first.title || '').localeCompare(String(second.title || ''), 'th');
}
