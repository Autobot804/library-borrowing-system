// ระบบทศนิยมดิวอี้ (Dewey Decimal Classification) ตามเอกสารประกอบการเรียน
// หมวดหลัก 10 หมวด (000–900), หมวดย่อย 100 หมวด (ขั้นหลักสิบ) และสัญลักษณ์พิเศษของห้องสมุดโรงเรียน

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

const DIVISION_NAMES = {
  0: [
    'คอมพิวเตอร์ ความรู้ทั่วไป',
    'บรรณานุกรม แคตตาล็อก',
    'บรรณารักษศาสตร์และสารนิเทศศาสตร์',
    'หนังสือรวบรวมความรู้ทั่วไป สารานุกรม',
    'ยังไม่กำหนดใช้',
    'สิ่งพิมพ์ต่อเนื่อง วารสาร และดรรชนี',
    'องค์การต่าง ๆ พิพิธภัณฑ์วิทยา',
    'วารสารศาสตร์ การพิมพ์',
    'ชุมนุมนิพนธ์',
    'ต้นฉบับตัวเขียน หนังสือหายาก',
  ],
  1: [
    'ปรัชญา',
    'อภิปรัชญา',
    'ญาณวิทยา ความเป็นเหตุผล ความเป็นมนุษย์',
    'จิตวิทยานามธรรม',
    'แนวความคิดปรัชญาเฉพาะกลุ่ม',
    'จิตวิทยา',
    'ตรรกศาสตร์ ตรรกวิทยา',
    'จริยศาสตร์ ศีลธรรม',
    'ปรัชญาสมัยโบราณ สมัยกลาง ตะวันออก',
    'ปรัชญาตะวันตกสมัยใหม่',
  ],
  2: [
    'ศาสนา',
    'ศาสนาธรรมชาติ',
    'ไบเบิล',
    'เทววิทยาตามแนวคริสต์ศาสนา',
    'ศีลธรรมชาวคริสต์ การอุทิศเพื่อศาสนา',
    'คริสต์ศาสนาในท้องถิ่นและระเบียบแบบแผนปฏิบัติ',
    'สังคมชาวคริสต์ เทววิทยาทางศาสนา',
    'ประวัติคริสต์ศาสนา',
    'นิกายต่าง ๆ ในคริสต์ศาสนา',
    'ศาสนาเปรียบเทียบและศาสนาอื่น ๆ',
  ],
  3: [
    'สังคมศาสตร์',
    'สถิติศาสตร์',
    'รัฐศาสตร์ การเมือง การปกครอง',
    'เศรษฐศาสตร์',
    'กฎหมาย',
    'รัฐประศาสนศาสตร์ การบริหารรัฐกิจ กองทัพ',
    'ปัญหาสังคม การบริหารสังคม สมาคม',
    'การศึกษา',
    'การพาณิชย์ การสื่อสาร การขนส่ง',
    'ประเพณี ขนบธรรมเนียม คติชนวิทยา',
  ],
  4: [
    'ภาษา',
    'ภาษาศาสตร์',
    'ภาษาอังกฤษ',
    'ภาษาเยอรมัน',
    'ภาษาฝรั่งเศส ภาษาโรมานซ์',
    'ภาษาอิตาลี ภาษาโรมัน',
    'ภาษาสเปน ภาษาโปรตุเกส',
    'ภาษาละติน',
    'ภาษากรีก',
    'ภาษาอื่น ๆ',
  ],
  5: [
    'วิทยาศาสตร์',
    'คณิตศาสตร์',
    'ดาราศาสตร์',
    'ฟิสิกส์',
    'เคมี',
    'วิทยาศาสตร์โลก',
    'บรรพชีวินวิทยา',
    'ชีววิทยา',
    'พฤกษศาสตร์',
    'สัตววิทยา',
  ],
  6: [
    'วิทยาศาสตร์ประยุกต์ เทคโนโลยี',
    'แพทยศาสตร์',
    'วิศวกรรมศาสตร์',
    'เกษตรศาสตร์',
    'คหกรรมศาสตร์ ชีวิตครอบครัว',
    'การจัดการธุรกิจ',
    'วิศวกรรมเคมี',
    'โรงงานอุตสาหกรรม',
    'สินค้าที่ผลิตจากเครื่องจักร',
    'การก่อสร้าง',
  ],
  7: [
    'ศิลปกรรม การบันเทิง',
    'ภูมิสถาปัตย์',
    'สถาปัตยกรรม',
    'ประติมากรรม',
    'การวาดเขียน มัณฑนศิลป์',
    'จิตรกรรม ภาพเขียน',
    'ศิลปะการพิมพ์ ศิลปะกราฟิก',
    'การถ่ายรูป ภาพถ่าย',
    'ดนตรี',
    'การบันเทิง นันทนาการ กีฬา',
  ],
  8: [
    'วรรณกรรม วรรณคดี',
    'วรรณคดีอเมริกันในภาษาอังกฤษ',
    'วรรณคดีภาษาอังกฤษ ภาษาอังกฤษโบราณ',
    'วรรณคดีภาษาเยอรมัน',
    'วรรณคดีภาษาฝรั่งเศส ภาษาโรมานซ์',
    'วรรณคดีภาษาอิตาลี ภาษาโรมัน',
    'วรรณคดีภาษาสเปน ภาษาโปรตุเกส',
    'วรรณคดีภาษาละติน',
    'วรรณคดีภาษากรีก',
    'วรรณคดีภาษาอื่น ๆ',
  ],
  9: [
    'ประวัติศาสตร์ ภูมิศาสตร์',
    'ภูมิศาสตร์ การท่องเที่ยว',
    'ชีวประวัติ เครื่องราชอิสริยาภรณ์',
    'ประวัติศาสตร์ยุคโบราณ',
    'ประวัติศาสตร์ยุโรป โลกตะวันตก',
    'ประวัติศาสตร์เอเชีย โลกตะวันออก',
    'ประวัติศาสตร์แอฟริกา',
    'ประวัติศาสตร์อเมริกาเหนือ',
    'ประวัติศาสตร์อเมริกาใต้',
    'ประวัติศาสตร์ส่วนอื่น ๆ ของโลก',
  ],
};

export const DDC_DIVISIONS = Object.freeze(
  Object.entries(DIVISION_NAMES).flatMap(([hundreds, names]) =>
    names.map((name, tens) => ({
      code: `${hundreds}${tens}0`,
      name,
      main: `${hundreds}00`,
    })),
  ),
);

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
export const DDC_DIVISION_BY_CODE = new Map(DDC_DIVISIONS.map((item) => [item.code, item]));
export const SPECIAL_BY_CODE = new Map(SPECIAL_SYMBOLS.map((item) => [item.code, item]));

const SPECIAL_ORDER = new Map(SPECIAL_SYMBOLS.map((item, index) => [item.code, index]));

export function ddcCatalog() {
  return {
    mainClasses: DDC_MAIN_CLASSES,
    divisions: DDC_DIVISIONS,
    specialSymbols: SPECIAL_SYMBOLS,
    callNumberNote:
      'เลขเรียกหนังสือประกอบด้วยเลขหมู่และเลขผู้แต่ง เช่น 025.433 อ 555 โดยระบบสร้างอักษรแรกของชื่อผู้แต่งและเลข 3 หลักให้อัตโนมัติ',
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
    const raw = String(ddcDivision ?? '').trim() || String(ddcClass ?? '').trim();
    const division = DDC_DIVISION_BY_CODE.get(raw);
    if (!division) return null;
    const mainCode = `${division.code[0]}00`;
    const givenMain = String(ddcClass ?? '').trim();
    if (givenMain && givenMain !== mainCode) return null;
    return {
      scheme: 'ddc',
      ddcClass: mainCode,
      ddcDivision: division.code,
      specialCode: null,
      category: `${division.code} ${division.name}`,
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

  const rawDivision = String(book.ddcDivision ?? book.ddc_division ?? book.ddcClass ?? book.ddc_class ?? '').trim();
  const division = DDC_DIVISION_BY_CODE.get(rawDivision) || DDC_DIVISION_BY_CODE.get(`${rawDivision[0] || '0'}00`) || null;
  const classCode = division?.code || rawDivision;
  const className = division?.name || '';
  const ddcClass = division ? `${division.code[0]}00` : book.ddcClass || book.ddc_class || null;
  const classLabel = division ? `${division.code} ${division.name}` : book.category || 'ไม่ระบุหมวดหมู่';
  return {
    scheme: 'ddc',
    ddcClass,
    ddcDivision: classCode || null,
    specialCode: null,
    classCode,
    className,
    classLabel,
    callNumber: classCode ? buildCallNumber(classCode, author) : '',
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

// ใช้ย้ายข้อมูลเดิมที่เก็บหมวดหมู่เป็นข้อความอิสระ ให้เป็นโครงสร้างดิวอี้
const LEGACY_CATEGORY_MAP = {
  วรรณกรรมไทย: { scheme: 'special', specialCode: 'น' },
  นวนิยาย: { scheme: 'special', specialCode: 'น' },
  เด็กและเยาวชน: { scheme: 'special', specialCode: 'ยว' },
  กวีนิพนธ์: { scheme: 'ddc', ddcDivision: '890' },
  วิทยาศาสตร์: { scheme: 'ddc', ddcDivision: '500' },
  ประวัติศาสตร์: { scheme: 'ddc', ddcDivision: '900' },
  พัฒนาตนเอง: { scheme: 'ddc', ddcDivision: '150' },
  เทคโนโลยี: { scheme: 'ddc', ddcDivision: '000' },
};

function classifyLegacyCategory(category) {
  return resolveClassification(LEGACY_CATEGORY_MAP[String(category || '').trim()] || { scheme: 'ddc', ddcDivision: '000' });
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
      "SELECT id, category FROM books WHERE (scheme = 'ddc' AND ddc_division IS NULL) OR (scheme = 'special' AND special_code IS NULL)",
    )
    .all();
  if (!legacyRows.length) return;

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
