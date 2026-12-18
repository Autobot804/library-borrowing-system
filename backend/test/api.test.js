import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const app = createApp({ dbPath: ':memory:' });
let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  app.locals.db.close();
});

class Client {
  constructor() {
    this.cookie = '';
  }

  async request(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });

    const setCookie = response.headers.get('set-cookie');
    if (setCookie) {
      const pair = setCookie.split(';')[0];
      this.cookie = pair.endsWith('=') ? '' : pair;
    }

    let data = null;
    if (response.status !== 204) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    }
    return { status: response.status, data };
  }
}

function findBook(books, title) {
  const book = books.find((item) => item.title === title);
  assert.ok(book, `ไม่พบหนังสือทดสอบ: ${title}`);
  return book;
}

test('เปิดหน้า API สาธารณะและข้อมูลตัวอย่างได้', async () => {
  const client = new Client();
  const health = await client.request('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  const overview = await client.request('/overview');
  assert.equal(overview.status, 200);
  assert.equal(overview.data.titles, 25);
  assert.equal(overview.data.copies, 83);
  assert.equal(overview.data.availableCopies, 76);
  assert.equal(overview.data.ddcClasses, 10);
  assert.equal(overview.data.specialSymbols, 8);
  assert.equal(overview.data.categories, 18);
  assert.equal(overview.data.ddc.mainClasses, 10);
  assert.equal(overview.data.ddc.specialSymbols, 8);
  assert.equal(overview.data.rules.loanDays, 14);

  const ddc = await client.request('/ddc');
  assert.equal(ddc.status, 200);
  assert.equal(ddc.data.mainClasses.length, 10);
  assert.equal(ddc.data.divisions, undefined);
  assert.equal(ddc.data.specialSymbols.length, 8);
  assert.equal(ddc.data.mainClasses.find((item) => item.code === '500').name, 'วิทยาศาสตร์');
  assert.ok(ddc.data.specialSymbols.some((item) => item.code === 'Fic'));
  assert.ok(ddc.data.specialSymbols.some((item) => item.code === 'บ'));

  const books = await client.request('/books?sort=title');
  assert.equal(books.status, 200);
  assert.equal(books.data.books.length, 25);
  const titles = books.data.books.map((book) => book.title);
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b, 'th')));

  const physicsBooks = await client.request('/books?ddc=500');
  assert.equal(physicsBooks.status, 200);
  assert.ok(physicsBooks.data.books.length >= 4);
  assert.ok(
    physicsBooks.data.books.every((book) => book.scheme === 'ddc' && book.ddcClass === '500'),
  );

  const physics = await client.request('/books?ddc=500&q=ฟิสิกส์');
  assert.equal(physics.data.total, 1);
  assert.equal(physics.data.books[0].title, 'ฟิสิกส์รอบตัว');
  assert.equal(physics.data.books[0].category, '500 วิทยาศาสตร์');
  assert.equal(physics.data.books[0].classCode, '500');
  assert.match(physics.data.books[0].callNumber, /^500 . \d{3}$/);

  const foreignFiction = await client.request('/books?scheme=special&special=Fic');
  assert.equal(foreignFiction.data.total, 2);
  assert.ok(
    foreignFiction.data.books.every(
      (book) => book.scheme === 'special' && book.specialCode === 'Fic',
    ),
  );
  assert.equal(foreignFiction.data.books[0].category, 'Fic นวนิยายภาษาต่างประเทศ');

  const invalidDdc = await client.request('/books?ddc=777');
  assert.equal(invalidDdc.status, 400);

  const byDdc = await client.request('/books?sort=ddc');
  assert.equal(byDdc.status, 200);
  assert.equal(byDdc.data.books.length, 25);
  assert.equal(byDdc.data.books[0].classCode, '000');
  assert.equal(byDdc.data.books.filter((book) => book.scheme === 'ddc').length, 15);
  assert.ok(
    byDdc.data.books
      .filter((book) => book.scheme === 'ddc')
      .every((book) => /^[0-9]00$/.test(book.ddcClass) && book.ddcDivision === undefined),
  );
  assert.equal(byDdc.data.books.at(-1).scheme, 'special');
  assert.equal(byDdc.data.books.at(-1).specialCode, 'บ');

  const filtered = await client.request('/books?q=จักรวาล');
  assert.equal(filtered.data.total, 1);
  assert.equal(filtered.data.books[0].title, 'ประตูสู่จักรวาล');

  const stats = await client.request('/stats');
  assert.equal(stats.status, 401);

  const html = await fetch(baseUrl);
  assert.equal(html.status, 200);
  assert.match(await html.text(), /ชั้นหนังสือ/);
});

test('เข้าสู่ระบบ แยกสิทธิ์ และตรวจรหัสผ่านผิด', async () => {
  const client = new Client();

  const wrong = await client.request('/auth/login', {
    method: 'POST',
    body: { email: 'member@library.test', password: 'wrong-password' },
  });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.error.code, 'INVALID_CREDENTIALS');

  const invalidJson = await client.request('/auth/login', { method: 'POST', body: '{bad json' });
  assert.equal(invalidJson.status, 400);
  assert.equal(invalidJson.data.error.code, 'INVALID_JSON');

  const login = await client.request('/auth/login', {
    method: 'POST',
    body: { email: 'MEMBER@library.test', password: 'member1234' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.role, 'member');
  assert.ok(client.cookie.startsWith('library_session='));
  assert.ok(!('password_hash' in login.data.user));

  const me = await client.request('/auth/me');
  assert.equal(me.data.user.email, 'member@library.test');

  const forbidden = await client.request('/books', {
    method: 'POST',
    body: { title: 'ทดสอบ', author: 'ทดสอบ', category: 'ทดสอบ', totalCopies: 1 },
  });
  assert.equal(forbidden.status, 403);

  const logout = await client.request('/auth/logout', { method: 'POST' });
  assert.equal(logout.status, 204);
  assert.equal(client.cookie, '');

  const afterLogout = await client.request('/auth/me');
  assert.equal(afterLogout.data.user, null);
});

test('นักเรียนยืม ต่ออายุ คืน และตรวจเงื่อนไขได้ครบ', async () => {
  const member = new Client();
  const admin = new Client();
  await member.request('/auth/login', {
    method: 'POST',
    body: { email: 'member@library.test', password: 'member1234' },
  });
  await admin.request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@library.test', password: 'admin1234' },
  });

  const books = (await member.request('/books')).data.books;
  const firstBook = findBook(books, 'ขุนช้างขุนแผน ฉบับอ่านง่าย');
  const secondBook = findBook(books, 'ประวัติศาสตร์ไทย ฉบับกระชับ');
  const overdueBook = findBook(books, 'ประตูสู่จักรวาล');

  const beforeBorrow = await member.request('/stats');
  assert.equal(beforeBorrow.data.activeLoans, 2);
  assert.equal(beforeBorrow.data.overdueLoans, 1);

  const borrowed = await member.request('/loans', {
    method: 'POST',
    body: { bookId: firstBook.id },
  });
  assert.equal(borrowed.status, 201);
  assert.equal(borrowed.data.loan.status, 'borrowed');
  assert.equal(borrowed.data.loan.fine, 0);
  assert.equal(
    Date.parse(borrowed.data.loan.dueAt) - Date.parse(borrowed.data.loan.borrowedAt),
    14 * DAY_MS,
  );

  const afterBorrowBook = await member.request(`/books/${firstBook.id}`);
  assert.equal(afterBorrowBook.data.book.availableCopies, firstBook.availableCopies - 1);

  const duplicate = await member.request('/loans', {
    method: 'POST',
    body: { bookId: firstBook.id },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.error.code, 'ALREADY_BORROWED');

  const renew = await member.request(`/loans/${borrowed.data.loan.id}/renew`, { method: 'POST' });
  assert.equal(renew.status, 200);
  assert.equal(renew.data.loan.renewed, true);
  assert.equal(Date.parse(renew.data.loan.dueAt) - Date.parse(borrowed.data.loan.dueAt), 7 * DAY_MS);

  const renewAgain = await member.request(`/loans/${borrowed.data.loan.id}/renew`, {
    method: 'POST',
  });
  assert.equal(renewAgain.status, 409);

  const limit = await member.request('/loans', {
    method: 'POST',
    body: { bookId: secondBook.id },
  });
  assert.equal(limit.status, 409);
  assert.equal(limit.data.error.code, 'LOAN_LIMIT');

  const adminLoans = (await admin.request('/loans')).data.loans;
  const otherLoan = adminLoans.find(
    (loan) => loan.member?.email === 'nada@library.test' && loan.status !== 'returned',
  );
  assert.ok(otherLoan);
  const forbiddenReturn = await member.request(`/loans/${otherLoan.id}/return`, {
    method: 'POST',
  });
  assert.equal(forbiddenReturn.status, 403);

  const returned = await member.request(`/loans/${borrowed.data.loan.id}/return`, {
    method: 'POST',
  });
  assert.equal(returned.status, 200);
  assert.equal(returned.data.loan.status, 'returned');
  assert.equal(returned.data.loan.fine, 0);

  const afterReturnBook = await member.request(`/books/${firstBook.id}`);
  assert.equal(afterReturnBook.data.book.availableCopies, firstBook.availableCopies);

  const returnedAgain = await member.request(`/loans/${borrowed.data.loan.id}/return`, {
    method: 'POST',
  });
  assert.equal(returnedAgain.status, 409);

  const myLoans = (await member.request('/loans')).data.loans;
  const overdueLoan = myLoans.find(
    (loan) => loan.bookId === overdueBook.id && loan.status === 'overdue',
  );
  assert.ok(overdueLoan);

  const overdueReturn = await member.request(`/loans/${overdueLoan.id}/return`, {
    method: 'POST',
  });
  assert.equal(overdueReturn.status, 200);
  assert.equal(overdueReturn.data.loan.fine, overdueReturn.data.loan.overdueDays * 5);
  assert.ok(overdueReturn.data.loan.fine >= 10);

  const fourth = await member.request('/loans', {
    method: 'POST',
    body: { bookId: secondBook.id },
  });
  assert.equal(fourth.status, 201);

  const adminBorrow = await admin.request('/loans', {
    method: 'POST',
    body: { bookId: secondBook.id },
  });
  assert.equal(adminBorrow.status, 403);

  const stats = (await admin.request('/stats')).data;
  assert.equal(stats.scope, 'admin');
  assert.ok(stats.members >= 4);
  assert.ok(stats.finesCollected >= 10);
});

test('สมัครสมาชิกใหม่และกันอีเมลซ้ำ', async () => {
  const client = new Client();
  const payload = {
    name: 'นักเรียนใหม่ ใจรักอ่าน',
    email: 'new.student@library.test',
    password: 'student1234',
    studentId: 'ม.3/1 เลขที่ 7',
  };

  const created = await client.request('/auth/register', { method: 'POST', body: payload });
  assert.equal(created.status, 201);
  assert.equal(created.data.user.role, 'member');
  assert.equal(created.data.user.email, payload.email);
  assert.ok(client.cookie.startsWith('library_session='));

  const duplicate = await new Client().request('/auth/register', {
    method: 'POST',
    body: { ...payload, email: 'NEW.STUDENT@library.test' },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.error.code, 'EMAIL_TAKEN');

  const weak = await new Client().request('/auth/register', {
    method: 'POST',
    body: { name: 'Weak Password', email: 'weak@library.test', password: '1234' },
  });
  assert.equal(weak.status, 400);
});

test('บรรณารักษ์เพิ่ม แก้ไข และลบหนังสือได้ตามเงื่อนไข', async () => {
  const admin = new Client();
  const student = new Client();
  await admin.request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@library.test', password: 'admin1234' },
  });
  await student.request('/auth/login', {
    method: 'POST',
    body: { email: 'new.student@library.test', password: 'student1234' },
  });

  const payload = {
    title: 'หนังสือทดสอบระบบ',
    author: 'ทีมพัฒนา',
    scheme: 'ddc',
    ddcClass: '000',
    isbn: '9786169999999',
    description: 'หนังสือสำหรับทดสอบการเพิ่ม แก้ไข และลบ',
    cover: 'moss',
    publishedYear: 2569,
    pages: 200,
    totalCopies: 2,
  };

  const created = await admin.request('/books', { method: 'POST', body: payload });
  assert.equal(created.status, 201);
  assert.equal(created.data.book.availableCopies, 2);
  assert.equal(created.data.book.cover, 'moss');
  assert.equal(created.data.book.category, '000 ความรู้ทั่วไป');
  assert.equal(created.data.book.scheme, 'ddc');
  assert.equal(created.data.book.classCode, '000');
  assert.match(created.data.book.callNumber, /^000 . \d{3}$/);
  const bookId = created.data.book.id;

  const duplicateIsbn = await admin.request('/books', {
    method: 'POST',
    body: { ...payload, title: 'เล่มอื่น', isbn: payload.isbn },
  });
  assert.equal(duplicateIsbn.status, 409);
  assert.equal(duplicateIsbn.data.error.code, 'ISBN_TAKEN');

  const invalidCopies = await admin.request('/books', {
    method: 'POST',
    body: { ...payload, isbn: '', totalCopies: 0 },
  });
  assert.equal(invalidCopies.status, 400);

  const invalidDdcClass = await admin.request('/books', {
    method: 'POST',
    body: { ...payload, isbn: '', ddcClass: '777' },
  });
  assert.equal(invalidDdcClass.status, 400);

  const invalidSpecial = await admin.request('/books', {
    method: 'POST',
    body: { ...payload, isbn: '', scheme: 'special', specialCode: 'X' },
  });
  assert.equal(invalidSpecial.status, 400);

  const secondStudent = new Client();
  const secondCreated = await secondStudent.request('/auth/register', {
    method: 'POST',
    body: {
      name: 'นักเรียนอีกคน ใจดี',
      email: 'another.student@library.test',
      password: 'student1234',
    },
  });
  assert.equal(secondCreated.status, 201);

  const borrow = await student.request('/loans', { method: 'POST', body: { bookId } });
  assert.equal(borrow.status, 201);
  const secondBorrow = await secondStudent.request('/loans', { method: 'POST', body: { bookId } });
  assert.equal(secondBorrow.status, 201);

  const tooFewCopies = await admin.request(`/books/${bookId}`, {
    method: 'PUT',
    body: { ...payload, totalCopies: 1 },
  });
  assert.equal(tooFewCopies.status, 409);
  assert.equal(tooFewCopies.data.error.code, 'COPIES_IN_USE');

  const updated = await admin.request(`/books/${bookId}`, {
    method: 'PUT',
    body: {
      ...payload,
      totalCopies: 3,
      title: 'หนังสือทดสอบระบบ ฉบับปรับปรุง',
      scheme: 'special',
      specialCode: 'บ',
    },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.book.totalCopies, 3);
  assert.equal(updated.data.book.availableCopies, 1);
  assert.equal(updated.data.book.category, 'บ แบบเรียน');
  assert.equal(updated.data.book.specialCode, 'บ');
  assert.match(updated.data.book.callNumber, /^บ . \d{3}$/);

  const missingTitle = await admin.request(`/books/${bookId}`, {
    method: 'PUT',
    body: { ...payload, title: '   ' },
  });
  assert.equal(missingTitle.status, 400);

  const deleteInUse = await admin.request(`/books/${bookId}`, { method: 'DELETE' });
  assert.equal(deleteInUse.status, 409);
  assert.equal(deleteInUse.data.error.code, 'BOOK_IN_USE');

  const adminReturn = await admin.request(`/loans/${borrow.data.loan.id}/return`, {
    method: 'POST',
  });
  assert.equal(adminReturn.status, 200);
  assert.equal(adminReturn.data.loan.status, 'returned');

  const deleteWithOneActive = await admin.request(`/books/${bookId}`, { method: 'DELETE' });
  assert.equal(deleteWithOneActive.status, 409);

  const secondReturn = await admin.request(`/loans/${secondBorrow.data.loan.id}/return`, {
    method: 'POST',
  });
  assert.equal(secondReturn.status, 200);

  const deleted = await admin.request(`/books/${bookId}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);

  const missing = await admin.request(`/books/${bookId}`);
  assert.equal(missing.status, 404);

  const catalog = (await admin.request('/books')).data.books;
  assert.ok(!catalog.some((book) => book.id === bookId));

  const history = (await admin.request('/loans')).data.loans;
  const archivedLoan = history.find((loan) => loan.bookId === bookId);
  assert.ok(archivedLoan, 'ประวัติการยืมควรยังอยู่หลังนำหนังสือออกจากชั้น');
  assert.equal(archivedLoan.book.title, 'หนังสือทดสอบระบบ ฉบับปรับปรุง');
});

test('ความปลอดภัย: headers, คุกกี้ผิดรูปแบบ, CSRF, รหัสผ่านอ่อน และจำกัดการลองรหัสผ่าน', async () => {
  const home = await fetch(baseUrl);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy') || '', /default-src 'self'/);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.equal(home.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(home.headers.get('x-powered-by'), null);

  const health = await fetch(`${baseUrl}/api/health`);
  assert.match(health.headers.get('cache-control') || '', /no-store/);

  const malformed = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: 'library_session=%E0%A4%A' },
  });
  assert.equal(malformed.status, 200);
  assert.equal((await malformed.json()).user, null);

  const member = new Client();
  await member.request('/auth/login', {
    method: 'POST',
    body: { email: 'member@library.test', password: 'member1234' },
  });
  const csrf = await fetch(`${baseUrl}/api/loans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: member.cookie,
      Origin: 'https://evil.example',
    },
    body: JSON.stringify({ bookId: 999999 }),
  });
  assert.equal(csrf.status, 403);
  assert.equal((await csrf.json()).error.code, 'CSRF_BLOCKED');

  const sameOrigin = await fetch(`${baseUrl}/api/loans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: member.cookie,
      Origin: baseUrl,
    },
    body: JSON.stringify({ bookId: 999999 }),
  });
  assert.equal(sameOrigin.status, 404);

  const oldCookie = member.cookie;
  await member.request('/auth/login', {
    method: 'POST',
    body: { email: 'member@library.test', password: 'member1234' },
  });
  assert.notEqual(member.cookie, oldCookie);
  const oldSession = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: oldCookie },
  });
  assert.equal((await oldSession.json()).user, null);

  const weak = await new Client().request('/auth/register', {
    method: 'POST',
    body: {
      name: 'รหัสอ่อน',
      email: 'weak.security@library.test',
      password: '12345678',
    },
  });
  assert.equal(weak.status, 400);
  const noDigit = await new Client().request('/auth/register', {
    method: 'POST',
    body: {
      name: 'รหัสไม่มีเลข',
      email: 'nodigit.security@library.test',
      password: 'abcdefgh',
    },
  });
  assert.equal(noDigit.status, 400);

  const attacker = new Client();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const wrong = await attacker.request('/auth/login', {
      method: 'POST',
      body: { email: 'ratelimit@library.test', password: 'wrong-password' },
    });
    assert.equal(wrong.status, 401);
  }
  const blocked = await attacker.request('/auth/login', {
    method: 'POST',
    body: { email: 'ratelimit@library.test', password: 'wrong-password' },
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.data.error.code, 'TOO_MANY_REQUESTS');
});
