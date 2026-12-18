// ระบบทศนิยมดิวอี้ (Dewey Decimal Classification) แบบ 10 หมวดหลัก
// หมวดหลัก 10 หมวด (000–900) และสัญลักษณ์พิเศษของห้องสมุดแยกชั้นต่างหาก

export const DDC_MAIN_CLASSES = Object.freeze([
  { code: '000', name: 'เบ็ตเตล็ดหรือความรู้ทั่วไป', english: 'Generalities', short: 'ความรู้ทั่วไป' },
  { code: '100', name: 'ปรัชญา', english: 'Philosophy', short: 'ปรัชญา' },
  { code: '200', name: 'ศาสนา', english: 'Religion', short: 'ศาสนา' },
  { code: '300', name: 'สังคมศาสตร์', english: 'Social sciences', short: 'สังคมศาสตร์' },
  { code: '400', name: 'ภาษาศาสตร์', english: 'Language', short: 'ภาษา' },
  { code: '500', name: 'วิทยาศาสตร์', english: 'Science', short: 'วิทยาศาสตร์' },
  { code: '600', name: 'วิทยาศาสตร์ประยุกต์ หรือเทคโนโลยี', english: 'Technology', short: 'เทคโนโลยี' },
  { code: '700', name: 'ศิลปกรรมและการบันเทิง', english: 'Arts and recreation', short: 'ศิลปะและบันเทิง' },
  { code: '800', name: 'วรรณคดี', english: 'Literature', short: 'วรรณคดี' },
  { code: '900', name: 'ประวัติศาสตร์และภูมิศาสตร์', english: 'History and geography', short: 'ประวัติศาสตร์' },
]);

export const SPECIAL_SYMBOLS = Object.freeze([
  { code: 'น', name: 'นวนิยายไทย', english: 'Thai novel', note: 'นวนิยาย (นวนิยายภาษาไทย)' },
  { code: 'Fic', name: 'นวนิยายภาษาต่างประเทศ', english: 'Fiction', note: 'Fiction (นวนิยายภาษาต่างประเทศ)' },
  { code: 'รส', name: 'รวมเรื่องสั้น', english: 'Short stories', note: 'รวมเรื่องสั้น' },
  { code: 'ยว', name: 'หนังสือสำหรับเยาวชน', english: 'Juvenile', note: 'หนังสือสำหรับเยาวชน' },
  { code: 'พ', name: 'หนังสือพ็อคเก็ตบุ๊ค', english: 'Pocket book', note: 'หนังสือพ็อคเก็ตบุ๊ค' },
  { code: 'อ', name: 'หนังสืออ้างอิง', english: 'Reference', note: 'หนังสืออ้างอิง' },
  { code: 'Ref', name: 'หนังสืออ้างอิงภาษาต่างประเทศ', english: 'Foreign reference', note: 'Reference Book (หนังสืออ้างอิงภาษาต่างประเทศ)' },
  { code: 'บ', name: 'แบบเรียน', english: 'Textbook', note: 'แบบเรียน' },
]);

export const DDC_MAIN_BY_CODE = new Map(DDC_MAIN_CLASSES.map((item) => [item.code, item]));
export const SPECIAL_BY_CODE = new Map(SPECIAL_SYMBOLS.map((item) => [item.code, item]));

const SPECIAL_ORDER = new Map(SPECIAL_SYMBOLS.map((item, index) => [item.code, index]));

export function ddcCatalog() {
  return {
    mainClasses: DDC_MAIN_CLASSES,
    specialSymbols: SPECIAL_SYMBOLS,
    callNumberNote:
      'เลขเรียกหนังสือประกอบด้วยเลขหมู่หลักและเลขผู้แต่ง เช่น 500 อ 555 โดยระบบสร้างอักษรแรกของชื่อผู้แต่งและเลข 3 หลักให้อัตโนมัติ',
  };
}

export function resolveClassification({ scheme, ddcClass, ddcDivision, specialCode }) {
  if (scheme === 'special') {
    const symbol = SPECIAL_BY_CODE.get(String(specialCode ?? '').trim());
    if (!symbol) return null;
    return {
      scheme: 'special',
      ddcClass: null,
      ddcDivision: null,
      specialCode: symbol.code,
      category: `${symbol.code} ${symbol.name}`,
    };
  }

  if (scheme === 'ddc') {
    const rawClass = String(ddcClass ?? '').trim();
    const rawDivision = String(ddcDivision ?? '').trim();
    const mainCode = rawClass || (rawDivision ? `${rawDivision[0] || '0'}00` : '');
    const main = DDC_MAIN_BY_CODE.get(mainCode);
    if (!main) return null;
    if (rawDivision && `${rawDivision[0] || '0'}00` !== main.code) return null;
    return {
      scheme: 'ddc',
      ddcClass: main.code,
      ddcDivision: null,
      specialCode: null,
      category: `${main.code} ${main.short}`,
    };
  }

  return null;
}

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

export function describeBookShelf(book) {
  const scheme = book.scheme === 'special' ? 'special' : 'ddc';
  const author = book.author || book.book_author || '';

  if (scheme === 'special') {
    const code = String(book.specialCode ?? book.special_code ?? '').trim();
    const symbol = SPECIAL_BY_CODE.get(code);
    const classCode = symbol?.code || code;
    const className = symbol?.name || '';
    const classLabel = symbol ? `${symbol.code} ${symbol.name}` : book.category || 'ไม่ระบุชั้น';
    return {
      scheme: 'special',
      ddcClass: null,
      ddcDivision: null,
      specialCode: classCode || null,
      classCode,
      className,
      classLabel,
      callNumber: classCode ? buildCallNumber(classCode, author) : '',
    };
  }

  const raw = String(
    book.ddcClass ?? book.ddc_class ?? book.ddcDivision ?? book.ddc_division ?? '',
  ).trim();
  let mainCode = DDC_MAIN_BY_CODE.has(raw) ? raw : `${raw[0] || '0'}00`;
  if (!DDC_MAIN_BY_CODE.has(mainCode)) {
    const match = String(book.category || '').match(/^(\d)00\b/);
    mainCode = match ? `${match[1]}00` : '000';
  }
  const main = DDC_MAIN_BY_CODE.get(mainCode);
  const classLabel = `${main.code} ${main.short}`;
  return {
    scheme: 'ddc',
    ddcClass: main.code,
    ddcDivision: null,
    specialCode: null,
    classCode: main.code,
    className: main.short,
    classLabel,
    callNumber: buildCallNumber(main.code, author),
  };
}

export function compareBooksByShelf(first, second) {
  const firstSpecial = first.scheme === 'special';
  const secondSpecial = second.scheme === 'special';
  if (firstSpecial !== secondSpecial) return firstSpecial ? 1 : -1;

  if (firstSpecial) {
    const orderDiff =
      (SPECIAL_ORDER.get(first.specialCode) ?? 99) - (SPECIAL_ORDER.get(second.specialCode) ?? 99);
    if (orderDiff) return orderDiff;
  } else {
    const codeDiff = String(first.classCode || '').localeCompare(String(second.classCode || ''));
    if (codeDiff) return codeDiff;
  }

  const callDiff = String(first.callNumber || '').localeCompare(String(second.callNumber || ''), 'th');
  if (callDiff) return callDiff;
  return String(first.title || '').localeCompare(String(second.title || ''), 'th');
}

// ใช้ย้ายข้อมูลเดิมที่เก็บหมวดหมู่เป็นข้อความอิสระ ให้เป็นโครงสร้างดิวอี้ 10 หมวดหลัก
const LEGACY_CATEGORY_MAP = {
  วรรณกรรมไทย: { scheme: 'special', specialCode: 'น' },
  นวนิยาย: { scheme: 'special', specialCode: 'น' },
  เด็กและเยาวชน: { scheme: 'special', specialCode: 'ยว' },
  กวีนิพนธ์: { scheme: 'ddc', ddcClass: '800' },
  วิทยาศาสตร์: { scheme: 'ddc', ddcClass: '500' },
  ประวัติศาสตร์: { scheme: 'ddc', ddcClass: '900' },
  พัฒนาตนเอง: { scheme: 'ddc', ddcClass: '100' },
  เทคโนโลยี: { scheme: 'ddc', ddcClass: '000' },
};

function classifyLegacyCategory(category) {
  return resolveClassification(
    LEGACY_CATEGORY_MAP[String(category || '').trim()] || { scheme: 'ddc', ddcClass: '000' },
  );
}

export function migrateBookClassification(db) {
  const columns = new Set(db.prepare('PRAGMA table_info(books)').all().map((column) => column.name));
  if (!columns.has('scheme')) {
    db.exec("ALTER TABLE books ADD COLUMN scheme TEXT NOT NULL DEFAULT 'ddc'");
  }
  if (!columns.has('ddc_class')) db.exec('ALTER TABLE books ADD COLUMN ddc_class TEXT');
  if (!columns.has('ddc_division')) db.exec('ALTER TABLE books ADD COLUMN ddc_division TEXT');
  if (!columns.has('special_code')) db.exec('ALTER TABLE books ADD COLUMN special_code TEXT');

  db.exec(
    'CREATE INDEX IF NOT EXISTS idx_books_shelf ON books(scheme, ddc_class, ddc_division, special_code)',
  );

  const legacyRows = db
    .prepare(
      "SELECT id, category FROM books WHERE (scheme = 'ddc' AND ddc_class IS NULL) OR (scheme = 'special' AND special_code IS NULL)",
    )
    .all();
  if (legacyRows.length) {
    const update = db.prepare(
      'UPDATE books SET scheme = ?, ddc_class = ?, ddc_division = ?, special_code = ?, category = ? WHERE id = ?',
    );
    for (const row of legacyRows) {
      const classification = classifyLegacyCategory(row.category);
      update.run(
        classification.scheme,
        classification.ddcClass,
        classification.ddcDivision,
        classification.specialCode,
        classification.category,
        row.id,
      );
    }
  }

  // รวมหนังสือดิวอี้เดิมให้เหลือเฉพาะหมวดหลัก 10 หมวด และล้างค่าเลขหมวดย่อย
  const ddcRows = db
    .prepare("SELECT id, ddc_class, ddc_division, category FROM books WHERE scheme = 'ddc'")
    .all();
  const updateDdc = db.prepare(
    'UPDATE books SET ddc_class = ?, ddc_division = NULL, category = ? WHERE id = ?',
  );
  for (const row of ddcRows) {
    const raw = String(row.ddc_class || row.ddc_division || '').trim();
    let mainCode = DDC_MAIN_BY_CODE.has(raw) ? raw : `${raw[0] || '0'}00`;
    if (!DDC_MAIN_BY_CODE.has(mainCode)) {
      const match = String(row.category || '').match(/^(\d)00\b/);
      mainCode = match ? `${match[1]}00` : '000';
    }
    const main = DDC_MAIN_BY_CODE.get(mainCode);
    const label = `${main.code} ${main.short}`;
    if (row.ddc_class !== main.code || row.ddc_division !== null || row.category !== label) {
      updateDdc.run(main.code, label, row.id);
    }
  }
}
