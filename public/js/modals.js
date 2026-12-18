import { icon } from './icons.js';
import { COVERS, coverHtml, escapeHtml as esc } from './covers.js';
import { state } from './state.js';
import { buildCallNumber, classificationLabel } from './ddc.js';
import { borrowState, DAY_MS, formatDate } from './format.js';

function rules() {
  return state.stats?.rules || { maxActiveLoans: 3, loanDays: 14, renewDays: 7, finePerDay: 5 };
}

export function bookDetailHtml(book) {
  const eligibility = borrowState(book, state);
  const isAdmin = state.user.role === 'admin';
  const config = rules();
  const availableText =
    book.availableCopies > 0
      ? `ว่าง ${book.availableCopies} จาก ${book.totalCopies} เล่ม`
      : 'หมดชั่วคราว';

  let action = '';
  let hint = '';

  if (isAdmin) {
    action = `<button class="btn btn-primary btn-lg" type="button" data-action="book-edit" data-id="${book.id}">${icon('edit', 18)} แก้ไขรายละเอียด</button>`;
  } else if (eligibility.can) {
    action = `<button class="btn btn-primary btn-lg" type="button" data-action="borrow-open" data-id="${book.id}">${icon('bookmark', 18)} ยืมหนังสือเล่มนี้</button>`;
  } else {
    action = `<button class="btn btn-disabled btn-lg" type="button" disabled>${icon('info', 18)} ${esc(eligibility.label)}</button>`;
    if (eligibility.reason === 'limit') {
      hint = `คุณยืมครบ ${config.maxActiveLoans} เล่มแล้ว กรุณาคืนหนังสือเก่าก่อนจึงจะยืมเล่มนี้ได้`;
    } else if (eligibility.reason === 'duplicate') {
      hint = 'หนังสือเล่มนี้อยู่ในรายการยืมของคุณแล้ว ดูกำหนดคืนได้ที่หน้าการยืมของฉัน';
    } else if (eligibility.reason === 'out') {
      hint = 'เล่มที่มีอยู่ถูกยืมไปทั้งหมดแล้ว ลองกลับมาดูใหม่อีกครั้ง';
    }
  }

  return `<div class="book-detail">
    <div class="detail-cover-wrap">
      <span class="detail-cover-back" aria-hidden="true"></span>
      ${coverHtml(book, { size: 'lg' })}
    </div>
    <div class="detail-info">
      <span class="tag">${esc(book.category)}</span>
      <h2 class="detail-title" id="modal-title">${esc(book.title)}</h2>
      <p class="detail-author">โดย ${esc(book.author)}</p>
      <p class="detail-desc">${esc(book.description || 'ยังไม่มีคำแนะนำสำหรับหนังสือเล่มนี้')}</p>
      <dl class="detail-facts">
        <div><dt>สถานะ</dt><dd><span class="avail-text ${book.availableCopies > 0 ? 'is-in' : 'is-out'}">${availableText}</span></dd></div>
        ${book.isbn ? `<div><dt>ISBN</dt><dd>${esc(book.isbn)}</dd></div>` : ''}
        ${book.publishedYear ? `<div><dt>ปีที่พิมพ์</dt><dd>${book.publishedYear}</dd></div>` : ''}
        ${book.pages ? `<div><dt>จำนวนหน้า</dt><dd>${book.pages} หน้า</dd></div>` : ''}
        <div><dt>เลขเรียกหนังสือ</dt><dd><strong>${esc(book.callNumber || '—')}</strong></dd></div>
        <div><dt>ระยะเวลายืม</dt><dd>${config.loanDays} วัน</dd></div>
      </dl>
      <div class="detail-action">
        ${action}
        ${hint ? `<p class="detail-hint">${icon('info', 15)} ${hint}</p>` : ''}
      </div>
    </div>
  </div>`;
}

export function borrowConfirmHtml(book) {
  const config = rules();
  const active = state.stats?.activeLoans ?? 0;
  const dueIso = new Date(Date.now() + config.loanDays * DAY_MS).toISOString();

  return `<div class="confirm-box">
    <div class="confirm-book">
      <span class="confirm-cover">${coverHtml(book, { size: 'sm' })}</span>
      <div>
        <span class="tag">${icon('bookmark', 13)} ยืนยันการยืม</span>
        <h2 class="confirm-title" id="modal-title">ยืม “${esc(book.title)}” ใช่ไหม?</h2>
        <p class="confirm-sub">โดย ${esc(book.author)}</p>
      </div>
    </div>
    <dl class="confirm-facts">
      <div><dt>${icon('calendar', 16)} กำหนดคืน</dt><dd>${formatDate(dueIso)} (อีก ${config.loanDays} วัน)</dd></div>
      <div><dt>${icon('bookmark', 16)} สิทธิ์การยืม</dt><dd>${active + 1} จาก ${config.maxActiveLoans} เล่ม</dd></div>
      <div><dt>${icon('coins', 16)} ค่าปรับ</dt><dd>${config.finePerDay} บาทต่อวัน หากเกินกำหนด</dd></div>
    </dl>
    <div class="confirm-actions">
      <button class="btn btn-ghost" type="button" data-action="close-modal">ยกเลิก</button>
      <button class="btn btn-primary" type="button" data-action="confirm-borrow" data-id="${book.id}">${icon('check', 17)} ยืนยันการยืม</button>
    </div>
  </div>`;
}

export function returnConfirmHtml(loan) {
  const overdue = loan.status === 'overdue';
  const fineText =
    loan.fine > 0
      ? `฿${loan.fine} (เกินกำหนด ${loan.overdueDays} วัน)`
      : 'ไม่มีค่าปรับ';

  return `<div class="confirm-box">
    <div class="confirm-book">
      <span class="confirm-cover">${coverHtml(loan.book, { size: 'sm' })}</span>
      <div>
        <span class="tag">${icon('return', 13)} ยืนยันการคืน</span>
        <h2 class="confirm-title" id="modal-title">คืน “${esc(loan.book?.title || 'หนังสือ')}” ใช่ไหม?</h2>
        <p class="confirm-sub">โดย ${esc(loan.book?.author || '')}</p>
      </div>
    </div>
    <dl class="confirm-facts">
      <div><dt>${icon('calendar', 16)} กำหนดคืน</dt><dd>${formatDate(loan.dueAt)}</dd></div>
      <div><dt>${icon(overdue ? 'alert' : 'clock', 16)} สถานะ</dt><dd>${overdue ? `เกินกำหนดมาแล้ว ${loan.overdueDays} วัน` : 'ยังไม่เลยกำหนดคืน'}</dd></div>
      <div class="${loan.fine > 0 ? 'is-fine' : ''}"><dt>${icon('coins', 16)} ค่าปรับเมื่อคืนวันนี้</dt><dd>${fineText}</dd></div>
    </dl>
    ${loan.fine > 0 ? `<p class="confirm-note">${icon('info', 15)} กรุณาชำระค่าปรับที่เคาน์เตอร์ห้องสมุดหลังยืนยันการคืน</p>` : ''}
    <div class="confirm-actions">
      <button class="btn btn-ghost" type="button" data-action="close-modal">ยกเลิก</button>
      <button class="btn btn-primary" type="button" data-action="confirm-return" data-id="${loan.id}">${icon('return', 17)} ยืนยันการคืน</button>
    </div>
  </div>`;
}

export function renewConfirmHtml(loan) {
  const config = rules();
  const newDueIso = new Date(Date.parse(loan.dueAt) + config.renewDays * DAY_MS).toISOString();

  return `<div class="confirm-box">
    <div class="confirm-book">
      <span class="confirm-cover">${coverHtml(loan.book, { size: 'sm' })}</span>
      <div>
        <span class="tag">${icon('renew', 13)} ต่ออายุการยืม</span>
        <h2 class="confirm-title" id="modal-title">ต่ออายุ “${esc(loan.book?.title || 'หนังสือ')}” ใช่ไหม?</h2>
        <p class="confirm-sub">ขยายเวลาอ่านออกไปอีก ${config.renewDays} วัน</p>
      </div>
    </div>
    <dl class="confirm-facts">
      <div><dt>${icon('calendar', 16)} กำหนดคืนเดิม</dt><dd>${formatDate(loan.dueAt)}</dd></div>
      <div><dt>${icon('sparkles', 16)} กำหนดคืนใหม่</dt><dd>${formatDate(newDueIso)}</dd></div>
      <div><dt>${icon('info', 16)} เงื่อนไข</dt><dd>ต่ออายุได้ 1 ครั้งต่อการยืม</dd></div>
    </dl>
    <div class="confirm-actions">
      <button class="btn btn-ghost" type="button" data-action="close-modal">ยกเลิก</button>
      <button class="btn btn-primary" type="button" data-action="confirm-renew" data-id="${loan.id}">${icon('renew', 17)} ยืนยันการต่ออายุ</button>
    </div>
  </div>`;
}

export function deleteConfirmHtml(book) {
  const active = state.loans.filter(
    (loan) => loan.bookId === book.id && loan.status !== 'returned',
  ).length;

  return `<div class="confirm-box">
    <div class="confirm-book">
      <span class="confirm-cover">${coverHtml(book, { size: 'sm' })}</span>
      <div>
        <span class="tag tag-danger">${icon('trash', 13)} นำออกจากชั้น</span>
        <h2 class="confirm-title" id="modal-title">ลบ “${esc(book.title)}” ใช่ไหม?</h2>
        <p class="confirm-sub">โดย ${esc(book.author)}</p>
      </div>
    </div>
    <p class="confirm-note ${active > 0 ? 'is-warning' : ''}">${
      active > 0
        ? `${icon('alert', 15)} ยังมีหนังสือเล่มนี้ถูกยืมอยู่ ${active} เล่ม กรุณารอรับคืนก่อนจึงจะลบได้`
        : `${icon('info', 15)} หนังสือจะถูกนำออกจากคลังและนักเรียนจะมองไม่เห็นอีก แต่ประวัติการยืมเดิมยังอยู่ครบ`
    }</p>
    <div class="confirm-actions">
      <button class="btn btn-ghost" type="button" data-action="close-modal">ยกเลิก</button>
      ${
        active > 0
          ? `<button class="btn btn-disabled" type="button" disabled>${icon('alert', 17)} รอรับคืนก่อนลบ</button>`
          : `<button class="btn btn-danger" type="button" data-action="confirm-delete-book" data-id="${book.id}">${icon('trash', 17)} ลบหนังสือ</button>`
      }
    </div>
  </div>`;
}

export function bookFormHtml(book = null) {
  const vocabulary = state.ddc || { mainClasses: [], divisions: [], specialSymbols: [] };
  const initialScheme = book?.scheme === 'special' ? 'special' : 'ddc';
  const initialDivision = book?.ddcDivision || '000';
  const initialMain = book?.ddcClass || `${initialDivision[0] || '0'}00`;
  const initialSpecial = book?.specialCode || vocabulary.specialSymbols[0]?.code || 'น';
  const data = book
    ? {
        title: book.title || '',
        author: book.author || '',
        scheme: initialScheme,
        ddcClass: initialMain,
        ddcDivision: initialDivision,
        specialCode: initialSpecial,
        isbn: book.isbn || '',
        description: book.description || '',
        cover: book.cover || 'forest',
        publishedYear: book.publishedYear ?? '',
        pages: book.pages ?? '',
        totalCopies: book.totalCopies ?? 1,
      }
    : {
        title: '',
        author: '',
        scheme: 'ddc',
        ddcClass: '000',
        ddcDivision: '000',
        specialCode: initialSpecial,
        isbn: '',
        description: '',
        cover: 'forest',
        publishedYear: '',
        pages: '',
        totalCopies: 1,
      };

  const maxThaiYear = new Date().getFullYear() + 543 + 1;
  const mainOptions = vocabulary.mainClasses
    .map(
      (item) =>
        `<option value="${item.code}" ${item.code === data.ddcClass ? 'selected' : ''}>${item.code} · ${esc(item.name)}</option>`,
    )
    .join('');
  const divisionOptions = vocabulary.divisions
    .filter((item) => item.main === data.ddcClass)
    .map(
      (item) =>
        `<option value="${item.code}" ${item.code === data.ddcDivision ? 'selected' : ''}>${item.code} · ${esc(item.name)}</option>`,
    )
    .join('');
  const specialOptions = vocabulary.specialSymbols
    .map(
      (item) =>
        `<option value="${esc(item.code)}" ${item.code === data.specialCode ? 'selected' : ''}>${esc(item.code)} · ${esc(item.name)}</option>`,
    )
    .join('');

  const borrowed = book ? Math.max(0, book.totalCopies - book.availableCopies) : 0;
  const initialCode = data.scheme === 'special' ? data.specialCode : data.ddcDivision;
  const initialLabel =
    classificationLabel({
      scheme: data.scheme,
      ddcClass: data.ddcClass,
      ddcDivision: data.ddcDivision,
      specialCode: data.specialCode,
    }) || 'หมวดหมู่';
  const previewBook = {
    title: data.title || 'ชื่อหนังสือของคุณ',
    author: data.author || 'ชื่อผู้แต่ง',
    category: initialLabel,
    cover: data.cover,
  };
  const previewCall = buildCallNumber(initialCode, data.author || 'ชื่อผู้แต่ง') || '—';

  return `<div class="book-form-layout">
    <div class="book-form-preview">
      <p class="preview-label">ปกหนังสือ</p>
      <div id="book-preview" class="book-preview-stage">${coverHtml(previewBook, { size: 'lg' })}</div>
      <div class="preview-callno">
        <small>เลขเรียกหนังสือ</small>
        <strong id="book-call-preview">${esc(previewCall)}</strong>
      </div>
      <p class="preview-note">${icon('sparkles', 14)} เลือกธีมปกและพิมพ์ชื่อเพื่อดูตัวอย่าง</p>
    </div>
    <form class="book-form" data-form="book" novalidate>
      <input type="hidden" name="id" value="${book ? book.id : ''}">
      <div class="form-grid">
        <div class="field field-full">
          <label for="book-title">ชื่อหนังสือ <span class="required" aria-hidden="true">*</span></label>
          <input id="book-title" name="title" type="text" maxlength="180" required value="${esc(data.title)}" data-autofocus placeholder="เช่น สี่แผ่นดิน">
        </div>
        <div class="field">
          <label for="book-author">ผู้แต่ง <span class="required" aria-hidden="true">*</span></label>
          <input id="book-author" name="author" type="text" maxlength="120" required value="${esc(data.author)}" placeholder="เช่น ม.ร.ว. คึกฤทธิ์ ปราโมช">
        </div>
        <fieldset class="field field-full class-fieldset">
          <legend>หมวดหมู่หนังสือ <span class="required" aria-hidden="true">*</span></legend>
          <div class="scheme-toggle" role="radiogroup" aria-label="ระบบจัดหมวดหมู่หนังสือ">
            <label class="scheme-option">
              <input type="radio" name="scheme" value="ddc" ${data.scheme === 'ddc' ? 'checked' : ''}>
              <span><strong>ทศนิยมดิวอี้ (DDC)</strong><small>000–900 · 10 หมวดหลัก และ 100 หมวดย่อย</small></span>
            </label>
            <label class="scheme-option">
              <input type="radio" name="scheme" value="special" ${data.scheme === 'special' ? 'checked' : ''}>
              <span><strong>สัญลักษณ์พิเศษ</strong><small>น · Fic · รส · ยว · พ · อ · Ref · บ แยกชั้นต่างหาก</small></span>
            </label>
          </div>
          <div id="ddc-fields" class="class-fields" ${data.scheme === 'special' ? 'hidden' : ''}>
            <div class="field">
              <label for="book-ddc-class">หมวดหลัก</label>
              <select id="book-ddc-class" name="ddcClass" ${data.scheme === 'special' ? 'disabled' : ''}>${mainOptions}</select>
            </div>
            <div class="field">
              <label for="book-ddc-division">หมวดย่อย</label>
              <select id="book-ddc-division" name="ddcDivision" ${data.scheme === 'special' ? 'disabled' : ''}>${divisionOptions}</select>
            </div>
          </div>
          <div id="special-field" class="class-fields" ${data.scheme === 'special' ? '' : 'hidden'}>
            <div class="field">
              <label for="book-special">สัญลักษณ์บนชั้น</label>
              <select id="book-special" name="specialCode" ${data.scheme === 'special' ? '' : 'disabled'}>${specialOptions}</select>
            </div>
          </div>
          <p class="field-hint">${icon('info', 14)} ระบบสร้างเลขเรียกหนังสือให้อัตโนมัติจากเลขหมู่และชื่อผู้แต่ง</p>
        </fieldset>
        <div class="field">
          <label for="book-isbn">ISBN</label>
          <input id="book-isbn" name="isbn" type="text" maxlength="30" value="${esc(data.isbn)}" placeholder="ไม่บังคับ">
        </div>
        <div class="field">
          <label for="book-year">ปีที่พิมพ์ (พ.ศ.)</label>
          <input id="book-year" name="publishedYear" type="number" min="1000" max="${maxThaiYear}" value="${data.publishedYear}" placeholder="เช่น 2566">
        </div>
        <div class="field">
          <label for="book-pages">จำนวนหน้า</label>
          <input id="book-pages" name="pages" type="number" min="1" max="20000" value="${data.pages}" placeholder="เช่น 240">
        </div>
        <div class="field">
          <label for="book-copies">จำนวนเล่มทั้งหมด <span class="required" aria-hidden="true">*</span></label>
          <input id="book-copies" name="totalCopies" type="number" min="1" max="99" required value="${data.totalCopies}">
          <small class="field-hint">${borrowed > 0 ? `มีเล่มที่ถูกยืมอยู่ ${borrowed} เล่ม` : 'นับรวมทุกเล่มในชั้น'}</small>
        </div>
        <div class="field field-full">
          <label for="book-desc">คำแนะนำหนังสือ</label>
          <textarea id="book-desc" name="description" rows="3" maxlength="1500" placeholder="เรื่องย่อสั้น ๆ ที่ช่วยให้นักเรียนรู้ว่าหนังสือเล่มนี้เกี่ยวกับอะไร">${esc(data.description)}</textarea>
        </div>
        <fieldset class="field field-full cover-fieldset">
          <legend>ธีมปก</legend>
          <div class="cover-picker">
            ${COVERS.map(
              (cover) => `<label class="cover-option">
                <input type="radio" name="cover" value="${cover.id}" ${data.cover === cover.id ? 'checked' : ''}>
                <span class="cover-swatch theme-${cover.id}"><span>${cover.label}</span></span>
              </label>`,
            ).join('')}
          </div>
        </fieldset>
      </div>
      <p class="form-error" role="alert" hidden></p>
      <div class="form-actions">
        <button class="btn btn-ghost" type="button" data-action="close-modal">ยกเลิก</button>
        <button class="btn btn-primary" type="submit">${icon('check', 17)} ${book ? 'บันทึกการแก้ไข' : 'เพิ่มหนังสือเข้าชั้น'}</button>
      </div>
    </form>
  </div>`;
}
