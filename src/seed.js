import { hashPassword } from './auth.js';
import { DAY_MS } from './db.js';
import { resolveClassification } from './ddc.js';

const BOOKS = [
  {
    title: 'สี่แผ่นดิน',
    author: 'ม.ร.ว. คึกฤทธิ์ ปราโมช',
    special: 'น',
    publishedYear: 2562,
    pages: 480,
    totalCopies: 5,
    cover: 'forest',
    description:
      'ชีวิตของแม่พลอย ท้าวผู้ดีเก่าที่เฝ้ามองความเปลี่ยนแปลงของเมืองไทย ผ่านรัชสมัยของพระมหากษัตริย์หลายพระองค์ นวนิยายคลาสสิกที่ชวนให้เข้าใจบ้านเมืองบนความผูกพันของครอบครัว',
  },
  {
    title: 'ขุนช้างขุนแผน ฉบับอ่านง่าย',
    author: 'เสฐียรโกเศศ',
    ddc: '890',
    publishedYear: 2561,
    pages: 360,
    totalCopies: 3,
    cover: 'sun',
    description:
      'เรื่องราวความรัก ความแค้น และการต่อสู้ของขุนแผนกับขุนช้าง ถ่ายทอดใหม่ให้อ่านสนุก เข้าใจง่าย เหมาะกับผู้อ่านที่เพิ่งเริ่มต้นกับวรรณคดีไทย',
  },
  {
    title: 'เจ้าชายน้อย',
    author: 'อองตวน เดอ แซงเต็กซูเปรี',
    special: 'Fic',
    publishedYear: 2563,
    pages: 120,
    totalCopies: 4,
    cover: 'sky',
    description:
      'เจ้าชายน้อยจากดาวดวงเล็ก ๆ เดินทางมายังโลก และพบกับผู้ใหญ่หลากหลายอาชีพ เรื่องเล่าสั้น ๆ ที่ถามถึงความหมายของมิตรภาพ ความรัก และสิ่งที่สำคัญจริง ๆ ในชีวิต',
  },
  {
    title: 'แฮร์รี่ พอตเตอร์ กับศิลาอาถรรพ์',
    author: 'เจ.เค. โรว์ลิง',
    special: 'Fic',
    publishedYear: 2564,
    pages: 344,
    totalCopies: 4,
    cover: 'ink',
    description:
      'แฮร์รี่ พอตเตอร์ เด็กกำพร้าที่ค้นพบว่าตัวเองมีเวทมนตร์ ต้องออกเดินทางสู่โรงเรียนฮอกวอตส์ และเผชิญหน้ากับความลับของศิลาอาถรรพ์',
  },
  {
    title: 'ฟิสิกส์รอบตัว',
    author: 'สุวรรณา ผลสุข',
    ddc: '530',
    publishedYear: 2565,
    pages: 248,
    totalCopies: 3,
    cover: 'coral',
    description:
      'อธิบายหลักการทางฟิสิกส์ผ่านปรากฏการณ์ในชีวิตประจำวัน ตั้งแต่แรงเฉื่อยบนรถเมล์ แสงสีรุ้ง ไปจนถึงเสียงและคลื่น พร้อมตัวอย่างทดลองง่าย ๆ ในบ้าน',
  },
  {
    title: 'ประวัติศาสตร์ไทย ฉบับกระชับ',
    author: 'ศิริพจน์ เหล่ามานะเจริญ',
    ddc: '950',
    publishedYear: 2563,
    pages: 296,
    totalCopies: 3,
    cover: 'lilac',
    description:
      'สรุปเหตุการณ์สำคัญของไทยตั้งแต่อดีตจนถึงปัจจุบันในภาษาที่อ่านง่าย ช่วยให้เห็นภาพรวมของพัฒนาการทางการเมือง สังคม และวัฒนธรรมได้ในเล่มเดียว',
  },
  {
    title: 'เล็กน้อยแต่มากมาย',
    author: 'เจมส์ เคลียร์',
    ddc: '150',
    publishedYear: 2562,
    pages: 320,
    totalCopies: 5,
    cover: 'moss',
    description:
      'วิธีสร้างนิสัยที่ดีด้วยการเปลี่ยนแปลงเล็ก ๆ ที่ทำได้จริง อธิบายด้วยตัวอย่างที่เข้าใจง่าย เหมาะกับคนที่อยากเริ่มต้นใหม่โดยไม่กดดันตัวเอง',
  },
  {
    title: 'คิดแบบนักวิทยาศาสตร์',
    author: 'บัญชา ธนบุญสมบัติ',
    ddc: '500',
    publishedYear: 2564,
    pages: 224,
    totalCopies: 3,
    cover: 'sky',
    description:
      'ชวนฝึกตั้งคำถาม สังเกต และทดลองอย่างเป็นระบบ ผ่านเรื่องราวของนักวิทยาศาสตร์และปริศนาในชีวิตประจำวัน เพื่อให้คิดอย่างมีเหตุผลและไม่เชื่ออะไรง่าย ๆ',
  },
  {
    title: 'ประวัติศาสตร์โลกใน 100 วัตถุ',
    author: 'นีล แม็กเกรเกอร์',
    ddc: '900',
    publishedYear: 2560,
    pages: 552,
    totalCopies: 2,
    cover: 'coral',
    description:
      'เล่าประวัติศาสตร์มนุษย์ผ่านสิ่งของ 100 ชิ้น ตั้งแต่เครื่องมือหินไปจนถึงเทคโนโลยีสมัยใหม่ เป็นการมองโลกด้วยมุมที่สนุกและน่าจดจำ',
  },
  {
    title: 'บทกวีของใบไม้',
    author: 'รวมกวีรุ่นใหม่',
    ddc: '890',
    publishedYear: 2565,
    pages: 168,
    totalCopies: 2,
    cover: 'rose',
    description:
      'รวมบทกวีร่วมสมัยจากนักเขียนรุ่นใหม่ ว่าด้วยธรรมชาติ เมือง และความรู้สึกเล็ก ๆ ที่มักถูกมองข้าม ภาษาเรียบง่ายแต่ทิ้งจังหวะให้คิดถึงนาน',
  },
  {
    title: 'ประตูสู่จักรวาล',
    author: 'ศิรามาศ โกมลจินดา',
    ddc: '520',
    publishedYear: 2566,
    pages: 232,
    totalCopies: 3,
    cover: 'ink',
    description:
      'พาผู้อ่านสำรวจระบบสุริยะ ดาวฤกษ์ และกาแล็กซีไกลโพ้น ด้วยภาษาที่อ่านสนุกและภาพเปรียบเทียบที่ทำให้เรื่องใหญ่ระดับจักรวาลเป็นเรื่องใกล้ตัว',
  },
  {
    title: 'เขียนโค้ดแรกของคุณ',
    author: 'ธนพล สุขประเสริฐ',
    ddc: '000',
    publishedYear: 2566,
    pages: 280,
    totalCopies: 4,
    cover: 'forest',
    description:
      'คู่มือเริ่มต้นเขียนโปรแกรมสำหรับผู้ไม่มีพื้นฐาน เรียนตั้งแต่แนวคิดการคิดเชิงตรรกะ ตัวแปร เงื่อนไข ไปจนถึงการสร้างหน้าเว็บแรกของตัวเอง',
  },
  {
    title: 'โลกใบเล็กของมะลิ',
    author: 'ปันปัน',
    special: 'ยว',
    publishedYear: 2565,
    pages: 144,
    totalCopies: 4,
    cover: 'rose',
    description:
      'มะลิย้ายไปอยู่บ้านคุณย่าที่เต็มไปด้วยสวนและเรื่องเล่า วันหยุดหนึ่งเธอค้นพบความลับในห้องใต้บันได เรื่องอบอุ่น دربارهความกล้าและการเติบโต',
  },
  {
    title: 'เงาในตลาดเก่า',
    author: 'ชลิตา ศรีวิไล',
    special: 'น',
    publishedYear: 2564,
    pages: 312,
    totalCopies: 3,
    cover: 'lilac',
    description:
      'เมื่อคนรู้จักหายตัวไปจากตลาดเช้าที่เงียบสงบ นักข่าวท้องถิ่นคนหนึ่งจึงเริ่มตามหาเบาะแส เรื่องลึกลับที่บรรยากาศชวนติดตามจนหน้าสุดท้าย',
  },
  {
    title: 'หายใจให้เป็น',
    author: 'กิ่งแก้ว ปาจรีย์',
    ddc: '610',
    publishedYear: 2566,
    pages: 192,
    totalCopies: 3,
    cover: 'sun',
    description:
      'แบบฝึกหายใจและเข้าใจความเครียดแบบง่าย ๆ สำหรับวัยเรียน ใช้เวลาเพียงไม่กี่นาทีต่อวัน เพื่อพักใจและกลับมาจดจ่อกับสิ่งตรงหน้าได้ดีขึ้น',
  },
  {
    title: 'คณิตศาสตร์ที่มองไม่เห็น',
    author: 'ณัฐพงษ์ ชัยกุล',
    ddc: '510',
    publishedYear: 2562,
    pages: 264,
    totalCopies: 3,
    cover: 'moss',
    description:
      'เปิดมุมมองใหม่ของคณิตศาสตร์ที่ซ่อนอยู่ในธรรมชาติ ดนตรี ศิลปะ และเกม ผ่านเรื่องเล่าสนุก ๆ ที่ลดความกลัวตัวเลขและชวนให้อยากรู้ต่อ',
  },
  {
    title: 'ศาสนาและศีลธรรมในชีวิตประจำวัน',
    author: 'พระพรหมคุณาภรณ์ (ป.อ. ปยุตฺโต)',
    ddc: '200',
    publishedYear: 2564,
    pages: 320,
    totalCopies: 3,
    cover: 'lilac',
    description:
      'อธิบายหลักธรรมสำคัญของศาสนาพุทธกับศาสนาอื่น ๆ ในสังคมไทย ผ่านชีวิตประจำวัน ตั้งแต่การทำความดี การรู้จักตนเอง ไปจนถึงการอยู่ร่วมกันอย่างสันติ',
  },
  {
    title: 'วิถีสังคมไทยร่วมสมัย',
    author: 'นิธิ เอียวศรีวงศ์',
    ddc: '390',
    publishedYear: 2563,
    pages: 288,
    totalCopies: 3,
    cover: 'coral',
    description:
      'ชวนมองสังคมและวัฒนธรรมไทยที่เปลี่ยนแปลงไป ทั้งประเพณี ความเชื่อ การเมือง และชีวิตคนรุ่นใหม่ ผ่านบทวิเคราะห์ที่อ่านง่ายและเฉียบคม',
  },
  {
    title: 'พูดอังกฤษคล่องในชีวิตจริง',
    author: 'ณัฐพล เมืองทอง',
    ddc: '420',
    publishedYear: 2565,
    pages: 224,
    totalCopies: 4,
    cover: 'sky',
    description:
      'รวมบทสนทนาภาษาอังกฤษที่ใช้บ่อยในห้องเรียน ร้านค้า และการเดินทาง พร้อมคำอธิบายไวยากรณ์สั้น ๆ และแบบฝึกหัดทบทวน',
  },
  {
    title: 'ดนตรีไทยกับชีวิตไทย',
    author: 'เฉลิมศักดิ์ พิกุลทอง',
    ddc: '780',
    publishedYear: 2562,
    pages: 196,
    totalCopies: 3,
    cover: 'sun',
    description:
      'รู้จักเครื่องดนตรีไทย วงดนตรี และบทเพลงสำคัญตั้งแต่อดีตถึงปัจจุบัน พร้อมเรื่องเล่าเบื้องหลังดนตรีไทยในชีวิตประจำวันและงานพิธี',
  },
  {
    title: 'เรื่องสั้นคัดสรรจากห้องสมุด',
    author: 'รวมนักเขียนรุ่นใหม่',
    special: 'รส',
    publishedYear: 2566,
    pages: 240,
    totalCopies: 3,
    cover: 'rose',
    description:
      'รวมเรื่องสั้นสั้นกระชับหลากอารมณ์จากนักเขียนรุ่นใหม่ ทั้งเรื่องอบอุ่นตลกขบขัน และเรื่องชวนคิดที่สะท้อนชีวิตวัยรุ่นไทย',
  },
  {
    title: 'คู่มือสอบภาษาอังกฤษฉบับพกพา',
    author: 'พิมพ์ชนก แก้วประเสริฐ',
    special: 'พ',
    publishedYear: 2567,
    pages: 180,
    totalCopies: 4,
    cover: 'moss',
    description:
      'พ็อคเก็ตบุ๊คสรุปหลักภาษาอังกฤษที่ออกสอบบ่อย พร้อมเทคนิคทำข้อสอบและคำศัพท์สำคัญในขนาดพกพาที่อ่านทบทวนได้ทุกที่',
  },
  {
    title: 'สารานุกรมวิทยาศาสตร์ฉบับเยาวชน',
    author: 'ฝ่ายวิชาการ สำนักพิมพ์แสงดาว',
    special: 'อ',
    publishedYear: 2564,
    pages: 512,
    totalCopies: 2,
    cover: 'ink',
    description:
      'หนังสืออ้างอิงรวมความรู้วิทยาศาสตร์รอบตัว ตั้งแต่อวกาศ สิ่งมีชีวิต ไปจนถึงเทคโนโลยี พร้อมภาพประกอบและคำอธิบายที่ค้นหาง่าย',
  },
  {
    title: "The Young Reader's English Dictionary",
    author: 'Editorial Team',
    special: 'Ref',
    publishedYear: 2563,
    pages: 640,
    totalCopies: 2,
    cover: 'lilac',
    description:
      'พจนานุกรมอังกฤษ–อังกฤษสำหรับเยาวชน ใช้คำอธิบายง่าย ๆ พร้อมประโยคตัวอย่างและภาพประกอบ ช่วยฝึกค้นคำศัพท์ด้วยตัวเอง',
  },
  {
    title: 'แบบเรียนคณิตศาสตร์ มัธยมปลาย',
    author: 'ฝ่ายวิชาการ สำนักพิมพ์การศึกษา',
    special: 'บ',
    publishedYear: 2566,
    pages: 360,
    totalCopies: 5,
    cover: 'forest',
    description:
      'แบบเรียนคณิตศาสตร์สำหรับนักเรียนมัธยมปลาย เรียบเรียงตามหลักสูตร ครอบคลุมฟังก์ชัน แคลคูลัสเบื้องต้น และสถิติ พร้อมแบบฝึกหัดท้ายบท',
  },
];

export function seedDatabase(db) {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existing.count > 0) return false;

  const now = Date.now();
  const at = (days) => new Date(now + days * DAY_MS).toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, student_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const adminId = Number(
      insertUser.run(
        'มีน อินทร์แก้ว',
        'admin@library.test',
        hashPassword('admin1234'),
        'admin',
        null,
        at(-120),
      ).lastInsertRowid,
    );
    const memberId = Number(
      insertUser.run(
        'ภูริณัฐ ศรีสุข',
        'member@library.test',
        hashPassword('member1234'),
        'member',
        'ม.5/2 เลขที่ 12',
        at(-60),
      ).lastInsertRowid,
    );
    const nadaId = Number(
      insertUser.run(
        'ณดา วงศ์พฤกษา',
        'nada@library.test',
        hashPassword('member1234'),
        'member',
        'ม.6/1 เลขที่ 4',
        at(-50),
      ).lastInsertRowid,
    );
    const thanakritId = Number(
      insertUser.run(
        'ธนกฤต แสงทอง',
        'thanakrit@library.test',
        hashPassword('member1234'),
        'member',
        'ม.4/3 เลขที่ 21',
        at(-45),
      ).lastInsertRowid,
    );
    const punnapornId = Number(
      insertUser.run(
        'ปัณณพร ใจดี',
        'punnaporn@library.test',
        hashPassword('member1234'),
        'member',
        'ม.5/1 เลขที่ 9',
        at(-30),
      ).lastInsertRowid,
    );

    const insertBook = db.prepare(`
      INSERT INTO books (
        title, author, isbn, category, scheme, ddc_class, ddc_division, special_code,
        description, cover, published_year, pages, total_copies, available_copies, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const bookIds = [];
    const remaining = [];
    BOOKS.forEach((book, index) => {
      const isbn = `978616${String(1000001 + index).padStart(7, '0')}`;
      const classification = resolveClassification(
        book.ddc
          ? { scheme: 'ddc', ddcDivision: book.ddc }
          : { scheme: 'special', specialCode: book.special },
      );
      if (!classification) {
        throw new Error(`Seed error: invalid classification for book index ${index}`);
      }
      const id = Number(
        insertBook.run(
          book.title,
          book.author,
          isbn,
          classification.category,
          classification.scheme,
          classification.ddcClass,
          classification.ddcDivision,
          classification.specialCode,
          book.description,
          book.cover,
          book.publishedYear,
          book.pages,
          book.totalCopies,
          book.totalCopies,
          at(-90 + index),
        ).lastInsertRowid,
      );
      bookIds.push(id);
      remaining.push(book.totalCopies);
    });

    const insertLoan = db.prepare(`
      INSERT INTO loans (book_id, user_id, borrowed_at, due_at, returned_at, renewed, fine, returned_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const addActiveLoan = (bookIndex, userId, borrowedDaysAgo, dueInDays, renewed = 0) => {
      if (remaining[bookIndex] <= 0) {
        throw new Error(`Seed error: no copies left for book index ${bookIndex}`);
      }
      remaining[bookIndex] -= 1;
      insertLoan.run(
        bookIds[bookIndex],
        userId,
        at(borrowedDaysAgo),
        at(dueInDays),
        null,
        renewed,
        0,
        null,
      );
    };

    const addReturnedLoan = (
      bookIndex,
      userId,
      borrowedDaysAgo,
      dueInDays,
      returnedDaysAgo,
      fine = 0,
      renewed = 0,
    ) => {
      insertLoan.run(
        bookIds[bookIndex],
        userId,
        at(borrowedDaysAgo),
        at(dueInDays),
        at(returnedDaysAgo),
        renewed,
        fine,
        adminId,
      );
    };

    // บัญชีทดลองนักเรียน: กำลังยืม 2 เล่ม (เลยกำหนด 1 เล่ม) และมีประวัติ 3 รายการ
    addActiveLoan(0, memberId, -6, 8);
    addActiveLoan(10, memberId, -16, -2);
    addReturnedLoan(2, memberId, -30, -16, -18);
    addReturnedLoan(4, memberId, -40, -26, -24, 10);
    addReturnedLoan(7, memberId, -20, -6, -7);

    // สมาชิกคนอื่น ๆ เพื่อให้ห้องสมุดมีข้อมูลจริงพอสำหรับหน้าภาพรวม
    addActiveLoan(3, nadaId, -13, 1);
    addActiveLoan(11, nadaId, -2, 12);
    addActiveLoan(8, thanakritId, -19, -5);
    addActiveLoan(13, thanakritId, -4, 10);
    addActiveLoan(9, punnapornId, -10, 4);

    const updateCopies = db.prepare('UPDATE books SET available_copies = ? WHERE id = ?');
    bookIds.forEach((id, index) => updateCopies.run(remaining[index], id));

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return true;
}

export function getSeedAccounts() {
  return [
    { role: 'member', email: 'member@library.test', password: 'member1234' },
    { role: 'admin', email: 'admin@library.test', password: 'admin1234' },
  ];
}

