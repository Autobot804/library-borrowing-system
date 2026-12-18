import { state, resetData } from './state.js';
import { icon } from './icons.js';
import { coverHtml, escapeHtml as esc } from './covers.js';
import { buildCallNumber, classificationLabel } from './ddc.js';
import { borrowState, formatDate } from './format.js';
import {
  adminBooksTableHtml,
  adminLoansResultsHtml,
  authView,
  catalogGridHtml,
  errorView,
  filterAdminBooks,
  getFilteredCatalog,
  landingView,
  navActive,
  routeView,
  shellHtml,
  skeletonHtml,
} from './views.js';
import {
  bookDetailHtml,
  bookFormHtml,
  borrowConfirmHtml,
  deleteConfirmHtml,
  renewConfirmHtml,
  returnConfirmHtml,
} from './modals.js';

const appEl = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const KNOWN_ROUTES = new Set(['home', 'catalog', 'ddc', 'loans', 'admin/books', 'admin/loans']);
const ADMIN_ROUTES = new Set(['admin/books', 'admin/loans']);
const DEMO_ACCOUNTS = {
  member: { email: 'member@library.test', password: 'member1234', label: 'นักเรียน' },
  admin: { email: 'admin@library.test', password: 'admin1234', label: 'บรรณารักษ์' },
};
const ROUTE_TITLES = {
  home: 'หน้าแรก',
  catalog: 'คลังหนังสือ',
  ddc: 'หมวดหมู่ดิวอี้',
  loans: 'การยืมของฉัน',
  'admin/books': 'จัดการหนังสือ',
  'admin/loans': 'รายการยืม–คืน',
};

let renderSeq = 0;
let lastFocus = null;
let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

/* ------------------------------------------------------------------ */
/* API & small helpers                                                 */
/* ------------------------------------------------------------------ */

async function api(path, { method = 'GET', body } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    const error = new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์ทำงานอยู่');
    error.status = 0;
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  let data = null;
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error?.message || 'ทำรายการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    error.status = response.status;
    error.code = data?.error?.code;
    throw error;
  }
  return data;
}

function firstName(name = '') {
  return String(name).trim().split(/\s+/)[0] || 'เพื่อนนักอ่าน';
}

function getBook(id) {
  return state.books.find((book) => book.id === Number(id));
}

function getLoan(id) {
  return state.loans.find((loan) => loan.id === Number(id));
}

function getRoute() {
  return window.location.hash
    .replace(/^#\/?/, '')
    .split('?')[0]
    .replace(/\/+$/, '');
}

function setBusy(button, busy, text = 'กำลังดำเนินการ...') {
  if (!button) return;
  if (busy) {
    if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(text)}</span>`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

function showFormError(element, message) {
  if (!element) return;
  element.textContent = message;
  element.hidden = false;
  element.classList.remove('shake');
  void element.offsetWidth;
  element.classList.add('shake');
}

function hideFormError(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = '';
}

function focusField(form, name) {
  const field = form?.elements?.namedItem(name);
  if (field && typeof field.focus === 'function') field.focus();
}

function focusMatching(selector, dataKey, value) {
  const nodes = [...document.querySelectorAll(selector)];
  const target = nodes.find((node) => (node.dataset[dataKey] ?? '') === value);
  if (target) target.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* Toasts & confetti                                                   */
/* ------------------------------------------------------------------ */

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check';
  toast.innerHTML = `<span class="toast-icon">${icon(iconName, 18)}</span><p>${esc(message)}</p><button class="toast-close" type="button" aria-label="ปิดการแจ้งเตือน">${icon('close', 15)}</button>`;
  toastRoot.appendChild(toast);
  while (toastRoot.children.length > 4) toastRoot.firstElementChild?.remove();

  requestAnimationFrame(() => toast.classList.add('is-visible'));

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    toast.classList.remove('is-visible');
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 280);
  };
  toast.querySelector('.toast-close')?.addEventListener('click', remove);
  window.setTimeout(remove, type === 'error' ? 5200 : 3800);
}

function burstConfetti(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 22) {
  if (reducedMotion.matches) return;
  const colors = ['#F2B84B', '#E4572E', '#1F5F5B', '#C8B6E8', '#A9D6E5', '#F3EFE4'];
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  layer.setAttribute('aria-hidden', 'true');

  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement('span');
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 300}px`);
    piece.style.setProperty('--dy', `${-Math.random() * 170 - 50}px`);
    piece.style.setProperty('--fall', `${220 + Math.random() * 160}px`);
    piece.style.setProperty('--rot', `${(Math.random() - 0.5) * 620}deg`);
    piece.style.animationDelay = `${Math.random() * 70}ms`;
    if (index % 4 === 0) piece.classList.add('is-round');
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1400);
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

function openModal(html, { label = 'หน้าต่างโต้ตอบ', size = 'md' } = {}) {
  window.clearTimeout(closeModal.timer);
  const wasClosed = !modalRoot.classList.contains('is-open') && !modalRoot.firstChild;
  if (wasClosed) {
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-card modal-${size}" role="dialog" aria-modal="true" aria-label="${esc(label)}">
      <button class="modal-close" type="button" data-action="close-modal" aria-label="ปิดหน้าต่าง">${icon('close', 20)}</button>
      <div class="modal-scroll">${html}</div>
    </div>`;
  document.body.classList.add('modal-open');

  requestAnimationFrame(() => {
    modalRoot.classList.add('is-open');
    const target =
      modalRoot.querySelector('[data-autofocus]') ||
      modalRoot.querySelector(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
    if (target) target.focus({ preventScroll: true });
  });
}

function closeModal(immediate = false) {
  const hasModal = modalRoot.classList.contains('is-open') || Boolean(modalRoot.firstChild);
  if (!hasModal) return;

  window.clearTimeout(closeModal.timer);
  modalRoot.classList.remove('is-open');
  document.body.classList.remove('modal-open');

  const finish = () => {
    modalRoot.innerHTML = '';
    const target = lastFocus;
    lastFocus = null;
    if (target && document.contains(target)) target.focus({ preventScroll: true });
  };

  if (immediate || reducedMotion.matches) finish();
  else closeModal.timer = window.setTimeout(finish, 220);
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

function openSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  sidebar.classList.add('is-open');
  document.querySelector('.sidebar-scrim')?.classList.add('is-open');
  document.body.classList.add('sidebar-open');
  const menuButton = document.querySelector('.menu-btn');
  menuButton?.setAttribute('aria-expanded', 'true');
  sidebar.querySelector('.sidebar-close')?.focus({ preventScroll: true });
}

function closeSidebar(restoreFocus = false) {
  const sidebar = document.getElementById('sidebar');
  document.body.classList.remove('sidebar-open');
  document.querySelector('.sidebar-scrim')?.classList.remove('is-open');
  document.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false');
  if (sidebar) sidebar.classList.remove('is-open');
  if (restoreFocus) {
    document.querySelector('.menu-btn')?.focus({ preventScroll: true });
  }
}

/* ------------------------------------------------------------------ */
/* Rendering & routing                                                 */
/* ------------------------------------------------------------------ */

function afterPaint() {
  appEl.querySelectorAll('.chip-row').forEach((row) => {
    const active = row.querySelector('.chip.is-active');
    if (!active || row.clientWidth === 0 || row.scrollWidth <= row.clientWidth) return;
    const rowRect = row.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    if (activeRect.left < rowRect.left || activeRect.right > rowRect.right) {
      row.scrollLeft += activeRect.left - rowRect.left - (rowRect.width - activeRect.width) / 2;
    }
  });

  const counters = appEl.querySelectorAll('[data-count]');
  if (reducedMotion.matches) {
    counters.forEach((element) => {
      element.textContent = element.dataset.count;
    });
    return;
  }

  counters.forEach((element) => {
    const target = Number(element.dataset.count) || 0;
    if (target <= 0) {
      element.textContent = '0';
      return;
    }
    const startedAt = performance.now();
    const duration = 700;
    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function paintActive() {
  const route = state.activeRoute || 'home';
  appEl.innerHTML = shellHtml(routeView(route), navActive(route));
  afterPaint();
}

async function loadAllData() {
  const [booksResponse, loansResponse, statsResponse] = await Promise.all([
    api('/books'),
    api('/loans'),
    api('/stats'),
  ]);
  state.books = booksResponse.books;
  state.loans = loansResponse.loans;
  state.stats = statsResponse;
}

async function reloadActive() {
  const seq = ++renderSeq;
  try {
    await loadAllData();
    if (seq !== renderSeq) return;
    paintActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    showToast(error.message, 'error');
  }
}

function handleSessionExpired() {
  state.user = null;
  resetData();
  closeModal(true);
  closeSidebar();
  showToast('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง', 'error');
  if (window.location.hash === '#/login') handleRoute();
  else window.location.hash = '#/login';
}

async function handleRoute({ scroll = true } = {}) {
  const seq = ++renderSeq;
  closeModal(true);
  closeSidebar();

  const route = getRoute();

  if (!state.user) {
    if (route !== '' && route !== 'login') {
      window.location.hash = '#/login';
      return;
    }
    if (route === 'login') {
      document.title = 'เข้าสู่ระบบ · ชั้นหนังสือ';
      appEl.innerHTML = authView();
    } else {
      document.title = 'ชั้นหนังสือ · ระบบยืม–คืนหนังสือห้องสมุด';
      appEl.innerHTML = landingView();
    }
    return;
  }

  if (route === '' || route === 'login') {
    window.location.hash = '#/home';
    return;
  }

  if (!KNOWN_ROUTES.has(route) || (ADMIN_ROUTES.has(route) && state.user.role !== 'admin')) {
    if (ADMIN_ROUTES.has(route)) showToast('หน้านี้สำหรับบรรณารักษ์เท่านั้น', 'error');
    window.location.hash = '#/home';
    return;
  }

  document.title = `${ROUTE_TITLES[route]} · ชั้นหนังสือ`;
  appEl.innerHTML = shellHtml(skeletonHtml(route), navActive(route));

  try {
    await loadAllData();
    if (seq !== renderSeq) return;
    state.activeRoute = route;
    paintActive();
    if (scroll) window.scrollTo(0, 0);
  } catch (error) {
    if (seq !== renderSeq) return;
    if (error.status === 401) return handleSessionExpired();
    appEl.innerHTML = shellHtml(errorView(error.message), navActive(route));
  }
}

async function init() {
  bindEvents();

  const [meResult, overviewResult, ddcResult] = await Promise.allSettled([
    api('/auth/me'),
    api('/overview'),
    api('/ddc'),
  ]);
  state.user = meResult.status === 'fulfilled' ? meResult.value.user : null;
  state.overview = overviewResult.status === 'fulfilled' ? overviewResult.value : null;
  state.ddc = ddcResult.status === 'fulfilled' ? ddcResult.value : null;

  if (meResult.status === 'rejected' && overviewResult.status === 'rejected') {
    showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองรีเฟรชหน้าเว็บ', 'error');
  }

  window.addEventListener('hashchange', () => handleRoute());
  await handleRoute();
}

/* ------------------------------------------------------------------ */
/* Auth actions                                                        */
/* ------------------------------------------------------------------ */

async function completeAuth(user, message) {
  state.user = user;
  resetData();
  showToast(message, 'success');
  if (window.location.hash === '#/home') await handleRoute();
  else window.location.hash = '#/home';
}

async function handleAuthSubmit(form, mode) {
  const errorEl = form.querySelector('.form-error');
  const button = form.querySelector('button[type="submit"]');
  hideFormError(errorEl);

  const formData = new FormData(form);
  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');

  let payload;
  if (mode === 'login') {
    if (!email || !password) {
      showFormError(errorEl, 'กรุณากรอกอีเมลและรหัสผ่านให้ครบ');
      focusField(form, !email ? 'email' : 'password');
      return;
    }
    payload = { email, password };
  } else {
    const name = String(formData.get('name') || '').trim();
    const studentId = String(formData.get('studentId') || '').trim();
    if (name.length < 2) {
      showFormError(errorEl, 'กรุณากรอกชื่อ–นามสกุลอย่างน้อย 2 ตัวอักษร');
      focusField(form, 'name');
      return;
    }
    if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) {
      showFormError(errorEl, 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@school.ac.th');
      focusField(form, 'email');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      showFormError(errorEl, 'รหัสผ่านต้องมี 8–72 ตัวอักษร');
      focusField(form, 'password');
      return;
    }
    if (!/\p{L}/u.test(password) || !/[0-9]/.test(password)) {
      showFormError(errorEl, 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข');
      focusField(form, 'password');
      return;
    }
    payload = { name, studentId, email, password };
  }

  setBusy(button, true, mode === 'login' ? 'กำลังเข้าสู่ระบบ...' : 'กำลังสมัครสมาชิก...');
  try {
    const data = await api(mode === 'login' ? '/auth/login' : '/auth/register', {
      method: 'POST',
      body: payload,
    });
    await completeAuth(
      data.user,
      mode === 'login'
        ? `ยินดีต้อนรับกลับ, ${firstName(data.user.name)}`
        : `สมัครสมาชิกสำเร็จ ยินดีต้อนรับ ${firstName(data.user.name)}`,
    );
  } catch (error) {
    showFormError(errorEl, error.message);
    setBusy(button, false);
  }
}

async function handleDemoLogin(button) {
  const account = DEMO_ACCOUNTS[button.dataset.role];
  if (!account) return;
  setBusy(button, true, `กำลังเข้าในชื่อ${account.label}...`);
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email: account.email, password: account.password },
    });
    await completeAuth(data.user, `ยินดีต้อนรับกลับ, ${firstName(data.user.name)}`);
  } catch (error) {
    showToast(error.message, 'error');
    setBusy(button, false);
  }
}

async function handleLogout(button) {
  if (button) {
    button.disabled = true;
    button.classList.add('is-busy');
  }
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {
    // ออกจากระบบฝั่งหน้าเว็บได้แม้เซิร์ฟเวอร์ไม่ตอบสนอง
  }
  state.user = null;
  resetData();
  closeModal(true);
  closeSidebar();
  showToast('ออกจากระบบแล้ว พบกันใหม่นะ', 'info');
  if (window.location.hash === '#/' || window.location.hash === '') await handleRoute();
  else window.location.hash = '#/';
}

/* ------------------------------------------------------------------ */
/* Book & loan actions                                                 */
/* ------------------------------------------------------------------ */

function openBookDetail(id) {
  const book = getBook(id);
  if (!book) return;
  openModal(bookDetailHtml(book), { label: `รายละเอียดหนังสือ ${book.title}`, size: 'wide' });
}

function openBorrowConfirm(id) {
  const book = getBook(id);
  if (!book) return;
  const eligibility = borrowState(book, state);
  if (!eligibility.can) {
    showToast(eligibility.label, 'info');
    return;
  }
  openModal(borrowConfirmHtml(book), { label: `ยืนยันการยืม ${book.title}` });
}

function openReturnConfirm(id) {
  const loan = getLoan(id);
  if (!loan) return;
  if (loan.status === 'returned') {
    showToast('รายการนี้คืนหนังสือแล้ว', 'info');
    return;
  }
  openModal(returnConfirmHtml(loan), { label: `ยืนยันการคืน ${loan.book?.title || 'หนังสือ'}` });
}

function openRenewConfirm(id) {
  const loan = getLoan(id);
  if (!loan) return;
  if (loan.status === 'returned') {
    showToast('รายการนี้คืนหนังสือแล้ว', 'info');
    return;
  }
  if (loan.renewed) {
    showToast('รายการนี้ต่ออายุครบหนึ่งครั้งแล้ว', 'info');
    return;
  }
  if (loan.status === 'overdue') {
    showToast('เลยกำหนดคืนแล้ว จึงต่ออายุไม่ได้ กรุณาคืนหนังสือ', 'info');
    return;
  }
  openModal(renewConfirmHtml(loan), { label: `ยืนยันการต่ออายุ ${loan.book?.title || 'หนังสือ'}` });
}

function openBookForm(id = null) {
  const book = id ? getBook(id) : null;
  if (id && !book) {
    showToast('ไม่พบหนังสือเล่มนี้ในคลัง', 'error');
    return;
  }
  openModal(bookFormHtml(book), {
    label: book ? `แก้ไขหนังสือ ${book.title}` : 'เพิ่มหนังสือเข้าชั้น',
    size: 'wide',
  });
}

function openDeleteConfirm(id) {
  const book = getBook(id);
  if (!book) return;
  openModal(deleteConfirmHtml(book), { label: `ยืนยันการลบ ${book.title}` });
}

async function doBorrow(button, id) {
  const book = getBook(id);
  const title = book?.title || 'หนังสือ';
  setBusy(button, true, 'กำลังยืม...');
  try {
    const data = await api('/loans', { method: 'POST', body: { bookId: id } });
    closeModal();
    showToast(`ยืม “${title}” แล้ว กำหนดคืน ${formatDate(data.loan.dueAt)}`, 'success');
    burstConfetti(lastPointer.x, lastPointer.y, 24);
    await reloadActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    setBusy(button, false);
    showToast(error.message, 'error');
  }
}

async function doReturn(button, id) {
  const loan = getLoan(id);
  const title = loan?.book?.title || 'หนังสือ';
  setBusy(button, true, 'กำลังรับคืน...');
  try {
    const data = await api(`/loans/${id}/return`, { method: 'POST' });
    closeModal();
    if (data.loan.fine > 0) {
      showToast(`คืน “${title}” แล้ว ค่าปรับ ${data.loan.fine} บาท`, 'info');
    } else {
      showToast(`คืน “${title}” แล้ว ขอบคุณที่ส่งคืนตรงเวลา`, 'success');
    }
    burstConfetti(lastPointer.x, lastPointer.y, 20);
    await reloadActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    setBusy(button, false);
    showToast(error.message, 'error');
  }
}

async function doRenew(button, id) {
  const loan = getLoan(id);
  const title = loan?.book?.title || 'หนังสือ';
  setBusy(button, true, 'กำลังต่ออายุ...');
  try {
    const data = await api(`/loans/${id}/renew`, { method: 'POST' });
    closeModal();
    showToast(`ต่ออายุ “${title}” แล้ว กำหนดคืนใหม่ ${formatDate(data.loan.dueAt)}`, 'success');
    burstConfetti(lastPointer.x, lastPointer.y, 12);
    await reloadActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    setBusy(button, false);
    showToast(error.message, 'error');
  }
}

async function doDeleteBook(button, id) {
  const book = getBook(id);
  const title = book?.title || 'หนังสือ';
  setBusy(button, true, 'กำลังลบ...');
  try {
    await api(`/books/${id}`, { method: 'DELETE' });
    closeModal();
    showToast(`นำ “${title}” ออกจากชั้นแล้ว`, 'success');
    burstConfetti(lastPointer.x, lastPointer.y, 12);
    await reloadActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    setBusy(button, false);
    showToast(error.message, 'error');
  }
}

function selectedScheme(form) {
  return form.querySelector('input[name="scheme"]:checked')?.value === 'special' ? 'special' : 'ddc';
}

function syncSchemeFields(form) {
  const scheme = selectedScheme(form);
  const ddcFields = form.querySelector('#ddc-fields');
  const specialField = form.querySelector('#special-field');
  if (ddcFields) {
    ddcFields.hidden = scheme !== 'ddc';
    ddcFields.querySelectorAll('select').forEach((select) => {
      select.disabled = scheme !== 'ddc';
    });
  }
  if (specialField) {
    specialField.hidden = scheme !== 'special';
    specialField.querySelectorAll('select').forEach((select) => {
      select.disabled = scheme !== 'special';
    });
  }
}

function syncDivisionOptions(form) {
  const mainSelect = form.querySelector('[name="ddcClass"]');
  const divisionSelect = form.querySelector('[name="ddcDivision"]');
  if (!mainSelect || !divisionSelect) return;
  const divisions = (state.ddc?.divisions || []).filter((item) => item.main === mainSelect.value);
  const previous = divisionSelect.value;
  const preferred = divisions.some((item) => item.code === previous)
    ? previous
    : divisions[0]?.code || `${mainSelect.value[0] || '0'}00`;
  divisionSelect.innerHTML = divisions
    .map(
      (item) =>
        `<option value="${item.code}" ${item.code === preferred ? 'selected' : ''}>${item.code} · ${esc(item.name)}</option>`,
    )
    .join('');
  divisionSelect.value = preferred;
}

function readClassification(form) {
  const scheme = selectedScheme(form);
  if (scheme === 'special') {
    return {
      scheme,
      ddcClass: null,
      ddcDivision: null,
      specialCode: form.querySelector('[name="specialCode"]')?.value || '',
    };
  }
  const main = form.querySelector('[name="ddcClass"]')?.value || '000';
  const division = form.querySelector('[name="ddcDivision"]')?.value || `${main[0] || '0'}00`;
  return {
    scheme,
    ddcClass: `${division[0] || main[0] || '0'}00`,
    ddcDivision: division,
    specialCode: null,
  };
}

function updateBookPreview(form) {
  const preview = document.getElementById('book-preview');
  if (!preview || !form) return;
  const author = String(form.querySelector('[name="author"]')?.value || '').trim();
  const title = String(form.querySelector('[name="title"]')?.value || '').trim();
  const coverInput = form.querySelector('input[name="cover"]:checked');
  const classification = readClassification(form);
  const code = classification.scheme === 'special' ? classification.specialCode : classification.ddcDivision;
  const label = classificationLabel(classification) || code || 'หมวดหมู่';
  const previewBook = {
    title: title || 'ชื่อหนังสือของคุณ',
    author: author || 'ชื่อผู้แต่ง',
    category: label,
    cover: coverInput?.value || 'forest',
  };
  preview.innerHTML = coverHtml(previewBook, { size: 'lg' });
  const callPreview = document.getElementById('book-call-preview');
  if (callPreview) callPreview.textContent = buildCallNumber(code, author || 'ชื่อผู้แต่ง') || '—';
}

async function handleBookSubmit(form) {
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const errorEl = form.querySelector('.form-error');
  hideFormError(errorEl);

  const formData = new FormData(form);
  const id = String(formData.get('id') || '');
  const yearRaw = String(formData.get('publishedYear') ?? '').trim();
  const pagesRaw = String(formData.get('pages') ?? '').trim();
  const coverInput = form.querySelector('input[name="cover"]:checked');

  const payload = {
    title: String(formData.get('title') || '').trim(),
    author: String(formData.get('author') || '').trim(),
    ...readClassification(form),
    isbn: String(formData.get('isbn') || '').trim(),
    description: String(formData.get('description') || '').trim(),
    cover: coverInput?.value || 'forest',
    publishedYear: yearRaw ? Number(yearRaw) : null,
    pages: pagesRaw ? Number(pagesRaw) : null,
    totalCopies: Number(formData.get('totalCopies')),
  };

  const button = form.querySelector('button[type="submit"]');
  setBusy(button, true, 'กำลังบันทึก...');

  try {
    const data = id
      ? await api(`/books/${id}`, { method: 'PUT', body: payload })
      : await api('/books', { method: 'POST', body: payload });
    closeModal();
    showToast(
      id
        ? `บันทึกการแก้ไข “${data.book.title}” แล้ว`
        : `เพิ่ม “${data.book.title}” เข้าชั้นหนังสือแล้ว`,
      'success',
    );
    burstConfetti(lastPointer.x, lastPointer.y, 14);
    await reloadActive();
  } catch (error) {
    if (error.status === 401) return handleSessionExpired();
    showFormError(errorEl, error.message);
    setBusy(button, false);
  }
}

/* ------------------------------------------------------------------ */
/* In-place search updates                                             */
/* ------------------------------------------------------------------ */

function syncClear(action, visible) {
  document.querySelectorAll(`.search-clear[data-action="${action}"]`).forEach((button) => {
    button.hidden = !visible;
  });
}

function updateCatalogResults() {
  const books = getFilteredCatalog(state);
  const grid = document.getElementById('catalog-grid');
  if (grid) grid.innerHTML = catalogGridHtml(books);
  const count = document.getElementById('catalog-count');
  if (count) count.textContent = `พบ ${books.length} จาก ${state.books.length} เล่ม`;
}

function updateAdminBooksResults() {
  const books = filterAdminBooks(state.books, state.adminBookQ);
  const wrap = document.getElementById('admin-books-results');
  if (wrap) wrap.innerHTML = adminBooksTableHtml(books);
  const count = document.getElementById('admin-book-count');
  if (count) count.textContent = `แสดง ${books.length} จาก ${state.books.length} เล่ม`;
}

function updateAdminLoansResults() {
  const wrap = document.getElementById('admin-loans-results');
  if (wrap) wrap.innerHTML = adminLoansResultsHtml(state);
}

function clearTextSearch(kind) {
  if (kind === 'catalog') {
    state.catalog.q = '';
    const input = document.getElementById('catalog-search');
    if (input) input.value = '';
    updateCatalogResults();
    syncClear('catalog-clear', false);
    input?.focus();
    return;
  }
  if (kind === 'admin-book') {
    state.adminBookQ = '';
    const input = document.getElementById('admin-book-search');
    if (input) input.value = '';
    updateAdminBooksResults();
    syncClear('admin-book-clear', false);
    input?.focus();
    return;
  }
  if (kind === 'admin-loan') {
    state.adminLoanQ = '';
    const input = document.getElementById('admin-loan-search');
    if (input) input.value = '';
    updateAdminLoansResults();
    syncClear('admin-loan-clear', false);
    input?.focus();
  }
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function bindEvents() {
  document.addEventListener(
    'pointerdown',
    (event) => {
      lastPointer = { x: event.clientX, y: event.clientY };
    },
    true,
  );

  document.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const scrollLink = target.closest('a[data-scroll]');
    if (scrollLink) {
      event.preventDefault();
      document.getElementById(scrollLink.dataset.scroll)?.scrollIntoView({
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
        block: 'start',
      });
      return;
    }

    const skipLink = target.closest('a.skip-link');
    if (skipLink) {
      event.preventDefault();
      const main = document.getElementById('main-content');
      if (main) {
        main.focus({ preventScroll: true });
        main.scrollIntoView({
          behavior: reducedMotion.matches ? 'auto' : 'smooth',
          block: 'start',
        });
      }
      return;
    }

    if (target.closest('.sidebar a')) closeSidebar();

    const element = target.closest('[data-action]');
    if (!element) return;
    const action = element.dataset.action;

    switch (action) {
      case 'close-modal':
        closeModal();
        break;
      case 'toggle-sidebar': {
        const sidebar = document.getElementById('sidebar');
        if (sidebar?.classList.contains('is-open')) closeSidebar(true);
        else openSidebar();
        break;
      }
      case 'close-sidebar':
        closeSidebar(true);
        break;
      case 'auth-mode': {
        state.authMode = element.dataset.mode === 'register' ? 'register' : 'login';
        if (!state.user) {
          appEl.innerHTML = authView();
          document.title =
            state.authMode === 'register'
              ? 'สมัครสมาชิก · ชั้นหนังสือ'
              : 'เข้าสู่ระบบ · ชั้นหนังสือ';
          requestAnimationFrame(() => {
            document.querySelector('.auth-form input')?.focus({ preventScroll: true });
          });
        }
        break;
      }
      case 'demo-login':
        await handleDemoLogin(element);
        break;
      case 'logout':
        await handleLogout(element);
        break;
      case 'retry-load':
        await handleRoute({ scroll: false });
        break;

      case 'open-book':
        openBookDetail(Number(element.dataset.id));
        break;
      case 'borrow-open':
        openBorrowConfirm(Number(element.dataset.id));
        break;
      case 'confirm-borrow':
        await doBorrow(element, Number(element.dataset.id));
        break;
      case 'return-loan':
        openReturnConfirm(Number(element.dataset.id));
        break;
      case 'confirm-return':
        await doReturn(element, Number(element.dataset.id));
        break;
      case 'renew-loan':
        openRenewConfirm(Number(element.dataset.id));
        break;
      case 'confirm-renew':
        await doRenew(element, Number(element.dataset.id));
        break;
      case 'book-add':
        openBookForm(null);
        break;
      case 'book-edit':
        openBookForm(Number(element.dataset.id));
        break;
      case 'book-delete':
        openDeleteConfirm(Number(element.dataset.id));
        break;
      case 'confirm-delete-book':
        await doDeleteBook(element, Number(element.dataset.id));
        break;

      case 'catalog-class-all': {
        state.catalog.ddc = '';
        state.catalog.division = '';
        state.catalog.special = '';
        paintActive();
        document.querySelector('[data-action="catalog-class-all"]')?.focus({ preventScroll: true });
        break;
      }
      case 'catalog-ddc': {
        const code = element.dataset.code || '';
        state.catalog.ddc = state.catalog.ddc === code ? '' : code;
        state.catalog.division = '';
        state.catalog.special = '';
        paintActive();
        focusMatching('[data-action="catalog-ddc"]', 'code', code);
        break;
      }
      case 'catalog-special': {
        const code = element.dataset.code || '';
        state.catalog.special = state.catalog.special === code ? '' : code;
        state.catalog.ddc = '';
        state.catalog.division = '';
        paintActive();
        focusMatching('[data-action="catalog-special"]', 'code', code);
        break;
      }
      case 'catalog-division': {
        state.catalog.division = element.dataset.code || '';
        paintActive();
        focusMatching('[data-action="catalog-division"]', 'code', state.catalog.division || '');
        break;
      }
      case 'ddc-browse': {
        const kind = element.dataset.kind;
        const code = element.dataset.code || '';
        state.catalog = {
          q: '',
          ddc: kind === 'ddc' ? code : kind === 'division' ? `${code[0]}00` : '',
          division: kind === 'division' ? code : '',
          special: kind === 'special' ? code : '',
          available: false,
          sort: 'ddc',
        };
        if (window.location.hash === '#/catalog') paintActive();
        else window.location.hash = '#/catalog';
        break;
      }
      case 'catalog-toggle-available':
        state.catalog.available = !state.catalog.available;
        paintActive();
        document
          .querySelector('[data-action="catalog-toggle-available"]')
          ?.focus({ preventScroll: true });
        break;
      case 'catalog-reset':
        state.catalog = { q: '', ddc: '', division: '', special: '', available: false, sort: 'ddc' };
        paintActive();
        requestAnimationFrame(() => {
          document.getElementById('catalog-search')?.focus({ preventScroll: true });
        });
        break;
      case 'catalog-clear':
        clearTextSearch('catalog');
        break;
      case 'admin-book-clear':
        clearTextSearch('admin-book');
        break;
      case 'admin-loan-clear':
        clearTextSearch('admin-loan');
        break;
      case 'loan-tab':
        state.loanTab = element.dataset.tab || 'active';
        paintActive();
        focusMatching('[data-action="loan-tab"]', 'tab', state.loanTab);
        break;
      case 'admin-loan-tab':
        state.adminLoanTab = element.dataset.tab || 'all';
        paintActive();
        focusMatching('[data-action="admin-loan-tab"]', 'tab', state.adminLoanTab);
        break;
      case 'admin-loan-reset':
        state.adminLoanTab = 'all';
        state.adminLoanQ = '';
        paintActive();
        focusMatching('[data-action="admin-loan-tab"]', 'tab', 'all');
        break;
      default:
        break;
    }
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();

    if (form.dataset.form === 'login') {
      await handleAuthSubmit(form, 'login');
    } else if (form.dataset.form === 'register') {
      await handleAuthSubmit(form, 'register');
    } else if (form.dataset.form === 'book') {
      await handleBookSubmit(form);
    }
  });

  document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target.id === 'catalog-search') {
      state.catalog.q = target.value;
      updateCatalogResults();
      syncClear('catalog-clear', target.value.length > 0);
      return;
    }
    if (target.id === 'admin-book-search') {
      state.adminBookQ = target.value;
      updateAdminBooksResults();
      syncClear('admin-book-clear', target.value.length > 0);
      return;
    }
    if (target.id === 'admin-loan-search') {
      state.adminLoanQ = target.value;
      updateAdminLoansResults();
      syncClear('admin-loan-clear', target.value.length > 0);
      return;
    }

    const bookForm = target.closest('[data-form="book"]');
    if (bookForm) {
      if (target.name === 'scheme') syncSchemeFields(bookForm);
      else if (target.id === 'book-ddc-class') syncDivisionOptions(bookForm);
      updateBookPreview(bookForm);
    }
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (target.id === 'catalog-sort') {
      state.catalog.sort = target.value;
      paintActive();
      document.getElementById('catalog-sort')?.focus({ preventScroll: true });
      return;
    }

    const bookForm = target.closest('[data-form="book"]');
    if (bookForm) {
      if (target.name === 'scheme') syncSchemeFields(bookForm);
      else if (target.id === 'book-ddc-class') syncDivisionOptions(bookForm);
      updateBookPreview(bookForm);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (modalRoot.classList.contains('is-open')) {
        closeModal();
      } else if (document.getElementById('sidebar')?.classList.contains('is-open')) {
        closeSidebar(true);
      }
      return;
    }

    if (event.key === 'Tab' && modalRoot.classList.contains('is-open')) {
      const focusable = [
        ...modalRoot.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => !element.hidden && element.offsetParent !== null && !element.closest('[hidden]'));
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

init();
