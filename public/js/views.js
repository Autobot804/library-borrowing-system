import { icon } from './icons.js';
import { compareBooksByShelf } from './ddc.js';
import { coverHtml, escapeHtml as esc } from './covers.js';
import { state } from './state.js';
import {
  borrowState,
  daysLeft,
  formatDate,
  greeting,
  initials,
  roleLabel,
  statusPill,
  todayLong,
} from './format.js';

const DEFAULT_RULES = { maxActiveLoans: 3, loanDays: 14, renewDays: 7, finePerDay: 5 };

function brand({ light = false } = {}) {
  const href = state.user ? '#/home' : '#/';
  return `<a class="brand ${light ? 'brand-light' : ''}" href="${href}" aria-label="ชั้นหนังสือ หน้าแรก">
    <span class="brand-mark">${icon('bookOpen', 22)}</span>
    <span class="brand-text"><span class="brand-name">ชั้นหนังสือ</span><span class="brand-sub">ห้องสมุดโรงเรียน</span></span>
  </a>`;
}

function emptyState({ iconName = 'bookOpen', title, text, action = '' }) {
  return `<div class="empty-state">
    <span class="empty-art">${icon(iconName, 34)}</span>
    <h3>${title}</h3>
    <p>${text}</p>
    ${action}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Shell & loading                                                     */
/* ------------------------------------------------------------------ */

export function navActive(route) {
  if (route === 'admin/books') return 'admin-books';
  if (route === 'admin/loans') return 'admin-loans';
  return route;
}

export function shellHtml(viewHtml, active = 'home') {
  const user = state.user;
  const member = user.role === 'member';
  const rules = state.stats?.rules || DEFAULT_RULES;
  const activeCount = state.stats?.scope === 'member' ? state.stats.activeLoans : 0;
  const overdueCount = state.stats?.scope === 'admin' ? state.stats.overdueLoans : 0;

  const navLink = (key, route, label, iconName, badge = '') =>
    `<a class="nav-link ${active === key ? 'is-active' : ''}" href="#/${route}" ${active === key ? 'aria-current="page"' : ''}>${icon(iconName, 19)}<span class="nav-label">${label}</span>${badge}</a>`;

  const memberLoanBadge =
    activeCount > 0 ? `<span class="nav-badge">${activeCount}</span>` : '';
  const adminOverdueBadge =
    overdueCount > 0 ? `<span class="nav-badge nav-badge-alert">${overdueCount}</span>` : '';

  const sideTip = member
    ? `<div class="side-tip">
        <p class="side-tip-title">${icon('leaf', 15)} จำง่าย ๆ</p>
        <p>ยืมได้ ${rules.maxActiveLoans} เล่ม · ครั้งละ ${rules.loanDays} วัน<br>ต่ออายุเพิ่ม ${rules.renewDays} วัน ได้ 1 ครั้ง</p>
      </div>`
    : `<div class="side-tip">
        <p class="side-tip-title">${icon('leaf', 15)} ข้อมูลห้องสมุด</p>
        <p>ค่าปรับเกินกำหนด ${rules.finePerDay} บาทต่อวัน<br>สมาชิกยืมได้ครั้งละ ${rules.loanDays} วัน</p>
      </div>`;

  const adminSection = member
    ? ''
    : `<p class="side-label side-label-gap">สำหรับบรรณารักษ์</p>
       ${navLink('admin-books', 'admin/books', 'จัดการหนังสือ', 'library')}
       ${navLink('admin-loans', 'admin/loans', 'รายการยืม–คืน', 'sliders', adminOverdueBadge)}`;

  return `<div class="app-shell">
    <div class="sidebar-scrim" data-action="close-sidebar" aria-hidden="true"></div>
    <aside class="sidebar" id="sidebar" aria-label="เมนูหลัก">
      <div class="side-brand">
        ${brand({ light: true })}
        <button class="icon-btn sidebar-close" type="button" data-action="close-sidebar" aria-label="ปิดเมนู">${icon('close', 20)}</button>
      </div>
      <nav class="side-nav" aria-label="เมนูในระบบ">
        <p class="side-label">เมนูหลัก</p>
        ${navLink('home', 'home', 'หน้าแรก', 'home')}
        ${navLink('catalog', 'catalog', 'คลังหนังสือ', 'bookOpen')}
        ${navLink('ddc', 'ddc', 'หมวดหมู่ดิวอี้', 'grid')}
        ${member ? navLink('loans', 'loans', 'การยืมของฉัน', 'bookmark', memberLoanBadge) : ''}
        ${adminSection}
      </nav>
      ${sideTip}
      <div class="side-user">
        <span class="avatar avatar-light" aria-hidden="true">${esc(initials(user.name))}</span>
        <div class="side-user-info">
          <strong>${esc(user.name)}</strong>
          <span>${member ? esc(user.studentId || roleLabel(user.role)) : roleLabel(user.role)}</span>
        </div>
        <button class="icon-btn icon-btn-light" type="button" data-action="logout" aria-label="ออกจากระบบ" title="ออกจากระบบ">${icon('logout', 18)}</button>
      </div>
    </aside>
    <div class="main-shell">
      <header class="mobile-bar">
        ${brand()}
        <button class="icon-btn menu-btn" type="button" data-action="toggle-sidebar" aria-label="เปิดเมนู" aria-controls="sidebar" aria-expanded="false">${icon('menu', 22)}</button>
      </header>
      <main id="main-content" class="main-content" tabindex="-1">${viewHtml}</main>
      <footer class="app-foot">ชั้นหนังสือ · ระบบยืม–คืนหนังสือห้องสมุด</footer>
    </div>
  </div>`;
}

export function skeletonHtml(route) {
  const head = `<div class="sk-page-head"><div class="skeleton sk-title"></div><div class="skeleton sk-line sk-w40"></div></div>`;
  const gridCards = Array.from(
    { length: 8 },
    () =>
      '<div class="skeleton-card"><div class="skeleton sk-cover"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line sk-w60"></div></div>',
  ).join('');
  const listRows = Array.from(
    { length: 3 },
    () =>
      '<div class="skeleton-list-row"><div class="skeleton sk-cover-sm"></div><div class="skeleton-list-text"><div class="skeleton sk-line sk-w40"></div><div class="skeleton sk-line sk-w70"></div><div class="skeleton sk-line sk-w30"></div></div></div>',
  ).join('');

  if (route === 'catalog' || route === 'admin/books' || route === 'ddc') {
    return `${head}<div class="skeleton sk-toolbar"></div><div class="skeleton-grid">${gridCards}</div>`;
  }
  if (route === 'loans') {
    return `${head}<div class="skeleton-mini-row">${'<div class="skeleton sk-mini"></div>'.repeat(3)}</div><div class="skeleton sk-tabs"></div><div class="skeleton-stack">${listRows}</div>`;
  }
  if (route === 'admin/loans') {
    return `${head}<div class="skeleton-mini-row">${'<div class="skeleton sk-mini"></div>'.repeat(4)}</div><div class="skeleton sk-tabs"></div><div class="skeleton sk-table"></div>`;
  }
  return `${head}<div class="skeleton-desk"><div class="skeleton sk-card-big"></div><div class="skeleton sk-side"></div></div><div class="skeleton-grid skeleton-grid-4">${gridCards.slice(0, 4)}</div>`;
}

export function errorView(message) {
  return `<div class="page-error">
    <span class="empty-art empty-art-coral">${icon('alert', 34)}</span>
    <h1>โหลดข้อมูลไม่สำเร็จ</h1>
    <p>${esc(message || 'กรุณาลองใหม่อีกครั้ง')}</p>
    <button class="btn btn-primary" type="button" data-action="retry-load">${icon('renew', 17)} ลองอีกครั้ง</button>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Public: landing & auth                                              */
/* ------------------------------------------------------------------ */

export function landingView() {
  const overview = state.overview;
  const rules = overview?.rules || DEFAULT_RULES;
  const copies = overview?.copies ?? '—';
  const available = overview?.availableCopies ?? '—';
  const ddcClasses = overview?.ddcClasses ?? '—';
  const titles = overview?.titles ?? '—';
  const members = overview?.members ?? '—';

  const heroBooks = [
    {
      title: 'ประตูสู่จักรวาล',
      author: 'ศิรามาศ โกมลจินดา',
      category: '520 ดาราศาสตร์',
      cover: 'ink',
    },
    {
      title: 'เจ้าชายน้อย',
      author: 'อองตวน เดอ แซงเต็กซูเปรี',
      category: 'Fic นวนิยายภาษาต่างประเทศ',
      cover: 'sky',
    },
    {
      title: 'สี่แผ่นดิน',
      author: 'ม.ร.ว. คึกฤทธิ์ ปราโมช',
      category: 'น นวนิยายไทย',
      cover: 'forest',
    },
  ];

  const tickerItems = [
    `ยืมได้ ${rules.maxActiveLoans} เล่มพร้อมกัน`,
    `ครั้งละ ${rules.loanDays} วัน`,
    `ต่ออายุเพิ่ม ${rules.renewDays} วัน`,
    `ค่าปรับ ${rules.finePerDay} บาทต่อวัน`,
    'หมวดหมู่ดิวอี้ DDC 000–900 ครบ 10 หมวด',
  ];
  const tickerGroup = `<div class="ticker-group">${tickerItems
    .map((item) => `<span class="ticker-item">${icon('sparkles', 15)} ${item}</span>`)
    .join('')}</div>`;

  const ruleCards = [
    {
      iconName: 'bookOpen',
      tone: 'tone-sun',
      value: `${rules.maxActiveLoans} เล่ม`,
      title: 'ยืมพร้อมกัน',
      text: `ยืมได้สูงสุด ${rules.maxActiveLoans} เล่มต่อคน คืนเล่มเดิมแล้วก็ยืมเล่มใหม่ได้ทันที`,
    },
    {
      iconName: 'clock',
      tone: 'tone-sky',
      value: `${rules.loanDays} วัน`,
      title: 'ระยะเวลายืม',
      text: `นับจากวันที่กดยืม ระบบจะคำนวณวันคืนให้อัตโนมัติและแสดงชัดเจนในหน้าการยืม`,
    },
    {
      iconName: 'renew',
      tone: 'tone-lilac',
      value: `+${rules.renewDays} วัน`,
      title: 'ต่ออายุได้ 1 ครั้ง',
      text: 'หากยังอ่านไม่จบและยังไม่เลยกำหนด กดต่ออายุเพื่อขยายเวลาได้อีกหนึ่งครั้ง',
    },
    {
      iconName: 'coins',
      tone: 'tone-coral',
      value: `${rules.finePerDay} บาท`,
      title: 'ค่าปรับต่อวัน',
      text: 'คืนเกินกำหนดคิดค่าปรับวันละไม่กี่บาท ระบบคำนวณให้ก่อนยืนยันการคืนทุกครั้ง',
    },
  ];

  return `<div class="landing">
    <header class="landing-nav">
      <div class="landing-nav-inner">
        ${brand()}
        <nav class="landing-links" aria-label="เมนูลัด">
          <a href="#shelf-rules" data-scroll="shelf-rules">กฎการยืม</a>
          <a href="#how-it-works" data-scroll="how-it-works">วิธีใช้งาน</a>
        </nav>
        <a class="btn btn-primary btn-sm" href="#/login">${icon('user', 16)} เข้าสู่ระบบ</a>
      </div>
    </header>

    <main id="main-content" tabindex="-1">
      <section class="hero">
        <div class="hero-bg" aria-hidden="true">
          <span class="hero-blob hero-blob-1"></span>
          <span class="hero-blob hero-blob-2"></span>
          <span class="hero-word">อ่าน</span>
        </div>
        <div class="hero-copy">
          <p class="hero-kicker"><span class="kicker-dot"></span>ห้องสมุดโรงเรียน เปิดทุกวันเรียน</p>
          <h1 class="hero-title">
            <span class="hero-line"><span>หนังสือทุกเล่ม</span></span>
            <span class="hero-line"><span>มีคนรอ<em>พลิกหน้า</em></span></span>
          </h1>
          <p class="hero-lead">ค้นหาตามชื่อ ผู้แต่ง หรือเลขหมู่ดิวอี้ 000–900 แล้วยืมและคืนได้ในไม่กี่คลิก ไม่ต้องรอคิวที่เคาน์เตอร์ หนังสือเล่มต่อไปของคุณอาจอยู่ห่างออกไปเพียงหนึ่งการกดยืม</p>
          <div class="hero-cta">
            <a class="btn btn-primary btn-lg" href="#/login">เริ่มต้นที่ชั้นหนังสือ ${icon('arrowRight', 18)}</a>
            <a class="btn btn-ghost btn-lg" href="#how-it-works" data-scroll="how-it-works">ดูวิธีใช้งาน</a>
          </div>
          <dl class="hero-facts">
            <div><dt>หนังสือในชั้น</dt><dd>${copies}<small>เล่ม</small></dd></div>
            <div><dt>พร้อมให้ยืมตอนนี้</dt><dd>${available}<small>เล่ม</small></dd></div>
            <div><dt>หมวดดิวอี้ DDC</dt><dd>${ddcClasses}<small>หมวดหลัก</small></dd></div>
          </dl>
        </div>

        <div class="hero-stage" aria-label="ตัวอย่างหนังสือในชั้น">
          <span class="stage-shadow" aria-hidden="true"></span>
          <div class="seal" aria-hidden="true">
            <svg viewBox="0 0 120 120" class="seal-ring">
              <defs><path id="sealPath" d="M60,60 m-43,0 a43,43 0 1,1 86,0 a43,43 0 1,1 -86,0"/></defs>
              <text><textPath href="#sealPath" startOffset="0">ยืมหนังสือ • อ่านให้สนุก • คืนตรงเวลา • </textPath></text>
            </svg>
            <span class="seal-core">${icon('bookOpen', 24)}</span>
          </div>
          <div class="hero-book-pos pos-back" style="--rot:-13deg; --tx:-120px; --delay:.15s">
            <div class="hero-book float-slow" style="--float-delay:.2s">${coverHtml(heroBooks[0], { size: 'hero' })}</div>
          </div>
          <div class="hero-book-pos pos-mid" style="--rot:9deg; --tx:110px; --delay:.3s">
            <div class="hero-book float-slow" style="--float-delay:.9s">${coverHtml(heroBooks[1], { size: 'hero' })}</div>
          </div>
          <div class="hero-book-pos pos-front" style="--rot:-3deg; --tx:0px; --delay:.45s">
            <div class="hero-book float-slow" style="--float-delay:.5s">${coverHtml(heroBooks[2], { size: 'hero' })}</div>
          </div>
          <div class="hero-ticket ticket-one">
            <span class="ticket-icon">${icon('calendar', 18)}</span>
            <span><small>กำหนดคืน</small><strong>${rules.loanDays} วัน</strong></span>
          </div>
          <div class="hero-ticket ticket-two">
            <span class="ticket-icon ticket-icon-coral">${icon('bookmark', 18)}</span>
            <span><small>ยืมพร้อมกันได้</small><strong>${rules.maxActiveLoans} เล่ม</strong></span>
          </div>
        </div>
      </section>

      <div class="ticker" aria-hidden="true">
        <div class="ticker-track">${tickerGroup}${tickerGroup}</div>
      </div>

      <section class="rules-section" id="shelf-rules">
        <div class="section-wrap">
          <div class="split-head">
            <div>
              <p class="section-kicker">กฎการยืม</p>
              <h2 class="display-title">กฎบนชั้นหนังสือ</h2>
            </div>
            <p class="split-lead">เข้าใจง่าย ไม่ซับซ้อน แค่สี่ข้อนี้ก็ยืมหนังสือได้ตลอดปีเรียน</p>
          </div>
          <div class="rule-grid">
            ${ruleCards
              .map(
                (card, index) => `<article class="rule-card" style="--i:${index}">
                  <span class="rule-icon ${card.tone}">${icon(card.iconName, 23)}</span>
                  <p class="rule-value">${card.value}</p>
                  <h3>${card.title}</h3>
                  <p>${card.text}</p>
                </article>`,
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="steps-section" id="how-it-works">
        <div class="section-wrap steps-grid">
          <div class="steps-copy">
            <p class="section-kicker section-kicker-light">วิธีใช้งาน</p>
            <h2 class="display-title display-light">จากชั้นหนังสือ<br>ถึงมือคุณ</h2>
            <p>ไม่ต้องกรอกแบบฟอร์มกระดาษ ไม่ต้องรอตรวจสอบ ทุกขั้นตอนจบในหน้าเดียว</p>
            <a class="btn btn-sun btn-lg" href="#/login">เข้าสู่ระบบเลย ${icon('arrowRight', 18)}</a>
          </div>
          <ol class="step-list">
            <li class="step">
              <span class="step-num">1</span>
              <div>
                <h3>เลือกเล่มที่อยากอ่าน</h3>
                <p>ค้นหาจากชื่อหนังสือ ผู้แต่ง ISBN หรือเลือกดูตามหมวดหมู่ดิวอี้ 000–900 และชั้นหนังสือแยกประเภท พร้อมดูจำนวนเล่มที่ว่างแบบเรียลไทม์</p>
              </div>
            </li>
            <li class="step">
              <span class="step-num">2</span>
              <div>
                <h3>กดยืมแล้วรู้กำหนดคืนทันที</h3>
                <p>ระบบตัดจำนวนเล่มในชั้นให้อัตโนมัติ และบอกวันคืนชัดเจนก่อนยืนยันทุกครั้ง</p>
              </div>
            </li>
            <li class="step">
              <span class="step-num">3</span>
              <div>
                <h3>คืนตรงเวลาหรือต่ออายุ</h3>
                <p>กดคืนหนังสือได้จากหน้าการยืมของฉัน หรือต่ออายุเพิ่มอีก ${rules.renewDays} วันได้หนึ่งครั้งหากยังไม่เลยกำหนด</p>
              </div>
            </li>
          </ol>
        </div>
      </section>
    </main>

    <footer class="landing-footer">
      <div class="section-wrap footer-inner">
        ${brand()}
        <p>ระบบยืม–คืนหนังสือห้องสมุด · ${titles} ชื่อเรื่อง · ${members} สมาชิก</p>
        <a href="#/login" class="text-link">เข้าสู่ระบบ ${icon('arrowRight', 15)}</a>
      </div>
    </footer>
  </div>`;
}

export function authView() {
  const mode = state.authMode === 'register' ? 'register' : 'login';
  const rules = state.overview?.rules || DEFAULT_RULES;

  const artBooks = [
    {
      title: 'บทกวีของใบไม้',
      author: 'รวมกวีรุ่นใหม่',
      category: '890 วรรณคดีภาษาอื่น ๆ',
      cover: 'rose',
    },
    {
      title: 'ประตูสู่จักรวาล',
      author: 'ศิรามาศ โกมลจินดา',
      category: '520 ดาราศาสตร์',
      cover: 'ink',
    },
    {
      title: 'สี่แผ่นดิน',
      author: 'ม.ร.ว. คึกฤทธิ์ ปราโมช',
      category: 'น นวนิยายไทย',
      cover: 'forest',
    },
  ];

  const loginForm = `<form class="auth-form" data-form="login" novalidate>
    <div class="field">
      <label for="login-email">อีเมล</label>
      <div class="input-wrap">${icon('mail', 18)}<input id="login-email" name="email" type="email" autocomplete="email" placeholder="name@school.ac.th" required data-autofocus></div>
    </div>
    <div class="field">
      <label for="login-password">รหัสผ่าน</label>
      <div class="input-wrap">${icon('lock', 18)}<input id="login-password" name="password" type="password" autocomplete="current-password" placeholder="รหัสผ่านของคุณ" required minlength="8" maxlength="72"></div>
    </div>
    <p class="form-error" role="alert" hidden></p>
    <button class="btn btn-primary btn-block btn-lg" type="submit">เข้าสู่ระบบ ${icon('arrowRight', 18)}</button>
  </form>`;

  const registerForm = `<form class="auth-form" data-form="register" novalidate>
    <div class="field">
      <label for="register-name">ชื่อ–นามสกุล</label>
      <div class="input-wrap">${icon('user', 18)}<input id="register-name" name="name" type="text" autocomplete="name" placeholder="เช่น สมชาย ใจดี" maxlength="80" required data-autofocus></div>
    </div>
    <div class="field">
      <label for="register-student-id">รหัสนักเรียน <span class="optional">ไม่บังคับ</span></label>
      <div class="input-wrap">${icon('idCard', 18)}<input id="register-student-id" name="studentId" type="text" placeholder="เช่น ม.5/2 เลขที่ 12" maxlength="40"></div>
    </div>
    <div class="field">
      <label for="register-email">อีเมล</label>
      <div class="input-wrap">${icon('mail', 18)}<input id="register-email" name="email" type="email" autocomplete="email" placeholder="name@school.ac.th" required></div>
    </div>
    <div class="field">
      <label for="register-password">รหัสผ่าน</label>
      <div class="input-wrap">${icon('lock', 18)}<input id="register-password" name="password" type="password" autocomplete="new-password" placeholder="8–72 ตัวอักษร มีตัวอักษรและตัวเลข" required minlength="8" maxlength="72"></div>
    </div>
    <p class="form-error" role="alert" hidden></p>
    <button class="btn btn-primary btn-block btn-lg" type="submit">สมัครสมาชิก ${icon('arrowRight', 18)}</button>
  </form>`;

  const demoBox = `<div class="demo-box">
    <div class="demo-head"><strong>ทดลองใช้งานทันที</strong><span>ไม่ต้องสมัคร</span></div>
    <div class="demo-actions">
      <button class="btn btn-soft btn-sm" type="button" data-action="demo-login" data-role="member">${icon('bookOpen', 16)} เข้าในชื่อนักเรียน</button>
      <button class="btn btn-soft btn-sm" type="button" data-action="demo-login" data-role="admin">${icon('library', 16)} เข้าในชื่อบรรณารักษ์</button>
    </div>
    <p class="demo-hint">หรือใช้บัญชี member@library.test · รหัสผ่าน member1234</p>
  </div>`;

  return `<div class="auth-page">
    <aside class="auth-art" aria-hidden="true">
      <div class="auth-art-top">${brand({ light: true })}</div>
      <div class="auth-art-center">
        <p class="auth-quote">“หนังสือคือเพื่อนที่<em>ไม่เคยเดินหนี</em>”</p>
        <p class="auth-quote-sub">ชั้นหนังสือเปิดให้ทุกคนค้นพบเรื่องราวที่ใช่</p>
        <div class="auth-covers">
          <div class="auth-cover auth-cover-1">${coverHtml(artBooks[0], { size: 'md' })}</div>
          <div class="auth-cover auth-cover-2">${coverHtml(artBooks[1], { size: 'md' })}</div>
          <div class="auth-cover auth-cover-3">${coverHtml(artBooks[2], { size: 'md' })}</div>
        </div>
      </div>
      <div class="auth-art-foot"><span>${icon('leaf', 16)} ยืมได้ ${rules.maxActiveLoans} เล่ม · ครั้งละ ${rules.loanDays} วัน</span></div>
    </aside>
    <main id="main-content" class="auth-main" tabindex="-1">
      <div class="auth-top-mobile">${brand()}</div>
      <a class="back-link" href="#/">${icon('arrowLeft', 16)} กลับหน้าแรก</a>
      <div class="auth-card">
        <div class="auth-head">
          <p class="auth-kicker">${mode === 'login' ? 'ยินดีต้อนรับกลับ' : 'สมัครสมาชิกใหม่'}</p>
          <h1>${mode === 'login' ? 'เข้าสู่ชั้นหนังสือ' : 'เริ่มอ่านเล่มแรกกันไหม'}</h1>
          <p>${mode === 'login' ? 'ใช้อีเมลและรหัสผ่านของคุณเพื่อยืมและจัดการหนังสือ' : 'กรอกข้อมูลไม่กี่ช่อง ก็ยืมหนังสือได้ทันที'}</p>
        </div>
        <div class="auth-tabs" role="tablist" aria-label="เลือกเข้าสู่ระบบหรือสมัครสมาชิก">
          <button class="auth-tab ${mode === 'login' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${mode === 'login'}" data-action="auth-mode" data-mode="login">เข้าสู่ระบบ</button>
          <button class="auth-tab ${mode === 'register' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${mode === 'register'}" data-action="auth-mode" data-mode="register">สมัครสมาชิก</button>
        </div>
        ${mode === 'login' ? loginForm : registerForm}
        ${mode === 'login' ? demoBox : `<p class="auth-footnote">${icon('info', 15)} สมัครแล้วเป็นสมาชิกห้องสมุดทันที ยืมได้สูงสุด ${rules.maxActiveLoans} เล่มพร้อมกัน</p>`}
      </div>
    </main>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

function dueItemHtml(loan) {
  const overdue = loan.status === 'overdue';
  const timing = overdue
    ? `เกินกำหนด ${loan.overdueDays} วัน`
    : `เหลืออีก ${Math.max(0, daysLeft(loan.dueAt))} วัน`;
  return `<a class="due-item" href="#/loans">
    <span class="due-item-cover">${coverHtml(loan.book, { size: 'sm' })}</span>
    <span class="due-item-text">
      <strong>${esc(loan.book.title)}</strong>
      <span class="due-item-date">${icon('calendar', 14)} กำหนดคืน ${formatDate(loan.dueAt)}</span>
    </span>
    <span class="due-badge ${overdue ? 'is-overdue' : ''}">${timing}</span>
  </a>`;
}

function memberHome() {
  const user = state.user;
  const stats = state.stats;
  const rules = stats?.rules || DEFAULT_RULES;
  const active = state.loans
    .filter((loan) => loan.status !== 'returned')
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  const recommendations = [...state.books].sort((a, b) => b.id - a.id).slice(0, 4);
  const firstName = user.name.trim().split(/\s+/)[0] || 'เพื่อนนักอ่าน';

  return `<div class="view">
    <header class="page-head">
      <div>
        <p class="page-date">${todayLong()}</p>
        <h1 class="page-title">${greeting()}, ${esc(firstName)}</h1>
        <p class="page-sub">วันนี้อยากอ่านอะไรดี? เลือกหนังสือเล่มถัดไปจากชั้นได้เลย</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-primary" href="#/catalog">${icon('search', 18)} ไปเลือกหนังสือ</a>
      </div>
    </header>

    <div class="member-desk">
      <section class="library-card" aria-label="สรุปการยืมของฉัน">
        <span class="card-orb card-orb-1" aria-hidden="true"></span>
        <span class="card-orb card-orb-2" aria-hidden="true"></span>
        <div class="library-card-top">
          <span class="card-brand">${icon('bookOpen', 18)} ชั้นหนังสือ</span>
          <span class="card-chip">${icon('idCard', 14)} บัตรสมาชิก</span>
        </div>
        <div class="library-card-mid">
          <p class="card-label">ผู้อ่าน</p>
          <h2>${esc(user.name)}</h2>
          <p class="card-id">${esc(user.studentId || user.email)}</p>
        </div>
        <div class="library-card-bottom">
          <div class="card-stat">
            <span class="card-stat-value">${stats?.activeLoans ?? active.length}<span class="card-stat-total">/${rules.maxActiveLoans}</span></span>
            <span class="card-stat-label">กำลังยืม</span>
          </div>
          <div class="card-stat">
            <span class="card-stat-value">${stats?.totalBorrowed ?? state.loans.length}</span>
            <span class="card-stat-label">ยืมทั้งหมด</span>
          </div>
          <div class="card-stat">
            <span class="card-stat-value">฿${stats?.fines ?? 0}</span>
            <span class="card-stat-label">ค่าปรับสะสม</span>
          </div>
          <span class="card-barcode" aria-hidden="true"></span>
        </div>
      </section>

      <section class="panel due-panel" aria-label="หนังสือที่ใกล้ถึงกำหนดคืน">
        <div class="panel-head">
          <div>
            <h2 class="section-title">ใกล้ถึงกำหนดคืน</h2>
            <p class="section-sub">${active.length ? 'เรียงตามวันที่ต้องนำส่ง' : 'ยังไม่มีกำหนดคืน'}</p>
          </div>
          <a class="text-link" href="#/loans">ทั้งหมด ${icon('arrowRight', 15)}</a>
        </div>
        ${
          active.length
            ? `<div class="due-list">${active.slice(0, 2).map(dueItemHtml).join('')}</div>`
            : `<div class="mini-empty">
                <span class="mini-empty-icon">${icon('bookOpen', 26)}</span>
                <div class="mini-empty-text"><strong>ยังไม่มีการยืมที่ค้างอยู่</strong><p>เลือกหนังสือที่ชอบ แล้วยืมได้ทันที</p></div>
                <a class="btn btn-primary btn-sm" href="#/catalog">เลือกหนังสือ</a>
              </div>`
        }
      </section>
    </div>

    <section class="home-section">
      <div class="section-head">
        <div>
          <h2 class="section-title">หนังสือมาใหม่</h2>
          <p class="section-sub">หยิบจากชั้นล่าสุดไปอ่านก่อนใคร</p>
        </div>
        <a class="text-link" href="#/catalog">ดูทั้งหมด ${icon('arrowRight', 15)}</a>
      </div>
      <div class="book-grid">${recommendations.map((book, index) => bookCardHtml(book, index)).join('')}</div>
    </section>
  </div>`;
}

function statCard({ iconName, tone, value, label, note }) {
  return `<article class="stat-card stat-${tone}">
    <span class="stat-icon ${tone}">${icon(iconName, 21)}</span>
    <div class="stat-copy">
      <strong class="stat-value" data-count="${value}">${value}</strong>
      <span class="stat-label">${label}</span>
      <small>${note}</small>
    </div>
  </article>`;
}

function shelfCounts(books = state.books) {
  const mainCounts = new Map();
  const divisionCounts = new Map();
  const specialCounts = new Map();
  for (const book of books) {
    if (book.scheme === 'special') {
      specialCounts.set(book.specialCode, (specialCounts.get(book.specialCode) || 0) + 1);
    } else {
      mainCounts.set(book.ddcClass, (mainCounts.get(book.ddcClass) || 0) + 1);
      divisionCounts.set(book.ddcDivision, (divisionCounts.get(book.ddcDivision) || 0) + 1);
    }
  }
  return { mainCounts, divisionCounts, specialCounts };
}

function adminHome() {
  const s = state.stats || {
    titles: 0,
    copies: 0,
    availableCopies: 0,
    activeLoans: 0,
    overdueLoans: 0,
    members: 0,
    totalLoans: 0,
    returnedLoans: 0,
  };
  const firstName = state.user.name.trim().split(/\s+/)[0] || 'บรรณารักษ์';
  const recent = [...state.loans]
    .sort((a, b) => Date.parse(b.borrowedAt) - Date.parse(a.borrowedAt))
    .slice(0, 5);

  const { mainCounts, specialCounts } = shelfCounts();
  const totalTitles = state.books.length || 1;
  const mainClasses = state.ddc?.mainClasses || [];
  const specialSymbols = state.ddc?.specialSymbols || [];
  const ddcTitles = [...mainCounts.values()].reduce((sum, count) => sum + count, 0);
  const specialTitles = [...specialCounts.values()].reduce((sum, count) => sum + count, 0);

  return `<div class="view">
    <header class="page-head">
      <div>
        <p class="page-date">${todayLong()}</p>
        <h1 class="page-title">${greeting()}, ${esc(firstName)}</h1>
        <p class="page-sub">ภาพรวมห้องสมุดวันนี้ ดูสถานะหนังสือและการเคลื่อนไหวล่าสุดได้ที่นี่</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" type="button" data-action="book-add">${icon('plus', 18)} เพิ่มหนังสือ</button>
      </div>
    </header>

    <section class="stat-grid" aria-label="สรุปภาพรวมห้องสมุด">
      ${statCard({
        iconName: 'library',
        tone: 'tone-sun',
        value: s.copies,
        label: 'เล่มในชั้น',
        note: `${s.titles} ชื่อเรื่อง`,
      })}
      ${statCard({
        iconName: 'bookOpen',
        tone: 'tone-teal',
        value: s.availableCopies,
        label: 'พร้อมให้ยืม',
        note: 'อยู่ในชั้นตอนนี้',
      })}
      ${statCard({
        iconName: 'bookmark',
        tone: 'tone-lilac',
        value: s.activeLoans,
        label: 'กำลังถูกยืม',
        note: `คืนแล้ว ${s.returnedLoans} รายการ`,
      })}
      ${statCard({
        iconName: 'alert',
        tone: 'tone-coral',
        value: s.overdueLoans,
        label: 'เกินกำหนด',
        note: s.overdueLoans > 0 ? 'รอติดตามการคืน' : 'ไม่มีรายการค้าง',
      })}
      ${statCard({
        iconName: 'users',
        tone: 'tone-sky',
        value: s.members,
        label: 'สมาชิก',
        note: 'บัญชีนักเรียน',
      })}
    </section>

    <div class="admin-desk">
      <section class="panel recent-panel">
        <div class="panel-head">
          <div>
            <h2 class="section-title">ความเคลื่อนไหวล่าสุด</h2>
            <p class="section-sub">รายการยืมล่าสุด 5 รายการ</p>
          </div>
          <a class="text-link" href="#/admin/loans">จัดการรายการยืม ${icon('arrowRight', 15)}</a>
        </div>
        ${
          recent.length
            ? `<ul class="activity-list">${recent
                .map(
                  (loan) => `<li class="activity-item">
                    <span class="avatar avatar-sm avatar-tint-${loan.userId % 4}" aria-hidden="true">${esc(initials(loan.member?.name || '?'))}</span>
                    <div class="activity-main">
                      <p class="activity-title"><strong>${esc(loan.member?.name || 'สมาชิก')}</strong> ยืม <strong>${esc(loan.book?.title || 'หนังสือ')}</strong></p>
                      <p class="activity-meta"><span>ยืมเมื่อ ${formatDate(loan.borrowedAt)}</span><span>กำหนดคืน ${formatDate(loan.dueAt)}</span></p>
                    </div>
                    <div class="activity-side">
                      ${statusPill(loan)}
                      ${loan.status !== 'returned' ? `<button class="btn btn-ghost btn-xs" type="button" data-action="return-loan" data-id="${loan.id}">${icon('return', 14)} รับคืน</button>` : ''}
                    </div>
                  </li>`,
                )
                .join('')}</ul>`
            : emptyState({ title: 'ยังไม่มีความเคลื่อนไหว', text: 'เมื่อมีการยืมหรือคืนหนังสือ รายการจะแสดงที่นี่' })
        }
      </section>

      <section class="panel category-panel">
        <div class="panel-head">
          <div>
            <h2 class="section-title">หมวดหมู่ดิวอี้ในชั้น</h2>
            <p class="section-sub">ดิวอี้ ${ddcTitles} เรื่อง · ชั้นแยกประเภท ${specialTitles} เรื่อง</p>
          </div>
        </div>
        ${
          state.books.length
            ? `<div class="bar-list ddc-bars">${mainClasses
                .map((mainClass, index) => {
                  const count = mainCounts.get(mainClass.code) || 0;
                  const width = count ? Math.max(8, Math.round((count / totalTitles) * 100)) : 2;
                  return `<div class="bar-row ${count ? '' : 'is-empty'}">
                    <div class="bar-top"><span title="${esc(mainClass.name)}"><b class="ddc-bar-code">${mainClass.code}</b> ${esc(mainClass.short)}</span><strong>${count} เรื่อง</strong></div>
                    <div class="bar-track"><span class="bar-fill bar-tone-${index % 5}" style="--w:${width}%"></span></div>
                  </div>`;
                })
                .join('')}</div>
              <div class="special-summary" aria-label="สัญลักษณ์พิเศษบนชั้น">${specialSymbols
                .map(
                  (symbol) =>
                    `<span class="special-pill ${specialCounts.get(symbol.code) ? 'has-books' : ''}"><b>${esc(symbol.code)}</b> ${esc(symbol.name)} <em>${specialCounts.get(symbol.code) || 0}</em></span>`,
                )
                .join('')}</div>`
            : '<p class="muted">เพิ่มหนังสือเล่มแรกเพื่อดูสัดส่วนหมวดหมู่</p>'
        }
        <a class="panel-link" href="#/ddc">ดูโครงสร้างดิวอี้ทั้งหมด ${icon('arrowRight', 15)}</a>
      </section>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

function bookCardHtml(book, index) {
  const eligibility = borrowState(book, state);
  const isAdmin = state.user.role === 'admin';

  let action = '';
  if (isAdmin) {
    action = `<button class="btn btn-ghost btn-sm" type="button" data-action="book-edit" data-id="${book.id}">${icon('edit', 15)} แก้ไข</button>`;
  } else if (eligibility.can) {
    action = `<button class="btn btn-primary btn-sm" type="button" data-action="borrow-open" data-id="${book.id}">${icon('bookmark', 15)} ${eligibility.label}</button>`;
  } else {
    action = `<button class="btn btn-disabled btn-sm" type="button" disabled>${esc(eligibility.label)}</button>`;
  }

  const availability =
    book.availableCopies > 0
      ? `ว่าง ${book.availableCopies} จาก ${book.totalCopies} เล่ม`
      : 'หมดชั่วคราว';

  return `<article class="book-card" style="--i:${index}">
    <button class="book-card-cover" type="button" data-action="open-book" data-id="${book.id}" aria-label="ดูรายละเอียด ${esc(book.title)}">
      ${coverHtml(book)}
      <span class="cover-shadow" aria-hidden="true"></span>
    </button>
    <div class="book-card-body">
      <div class="book-card-text">
        <button class="book-card-title" type="button" data-action="open-book" data-id="${book.id}">${esc(book.title)}</button>
        <p class="book-card-author">${esc(book.author)}</p>
        <p class="book-card-class" title="เลขเรียกหนังสือ ${esc(book.callNumber || '')}"><span class="class-code">${esc(book.classCode || book.category)}</span><span class="class-name">${esc(book.className || '')}</span></p>
      </div>
      <p class="book-card-avail ${book.availableCopies > 0 ? 'is-in' : 'is-out'}"><span class="avail-dot"></span>${availability}</p>
      <div class="book-card-actions">${action}</div>
    </div>
  </article>`;
}

export function getFilteredCatalog(current = state) {
  const { q, ddc, division, special, available, sort } = current.catalog;
  const needle = q.trim().toLowerCase();
  const list = current.books.filter((book) => {
    if (ddc && book.ddcClass !== ddc) return false;
    if (division && book.ddcDivision !== division) return false;
    if (special && book.specialCode !== special) return false;
    if (available && book.availableCopies <= 0) return false;
    if (!needle) return true;
    return [
      book.title,
      book.author,
      book.isbn,
      book.category,
      book.classCode,
      book.className,
      book.callNumber,
      book.ddcClass,
      book.ddcDivision,
      book.specialCode,
    ].some((value) => String(value || '').toLowerCase().includes(needle));
  });

  if (sort === 'ddc') {
    list.sort(compareBooksByShelf);
  } else if (sort === 'title') {
    list.sort((a, b) => a.title.localeCompare(b.title, 'th'));
  } else if (sort === 'available') {
    list.sort(
      (a, b) =>
        b.availableCopies - a.availableCopies || a.title.localeCompare(b.title, 'th'),
    );
  } else {
    list.sort((a, b) => b.id - a.id);
  }
  return list;
}

export function catalogGridHtml(books) {
  if (!books.length) {
    if (state.books.length === 0) {
      return emptyState({
        iconName: 'library',
        title: 'ยังไม่มีหนังสือในคลัง',
        text: 'เพิ่มหนังสือเล่มแรกเข้าชั้น แล้วนักเรียนจะยืมได้ทันที',
        action:
          state.user?.role === 'admin'
            ? `<button class="btn btn-primary" type="button" data-action="book-add">${icon('plus', 17)} เพิ่มหนังสือ</button>`
            : '',
      });
    }
    return emptyState({
      iconName: 'search',
      title: 'ไม่พบหนังสือที่ตรงกับเงื่อนไข',
      text: 'ลองเปลี่ยนคำค้นหา เลือกหมวดหมู่ดิวอี้หรือชั้นแยกประเภทใหม่ หรือปิดตัวกรอง “เฉพาะที่ว่าง”',
      action: `<button class="btn btn-primary" type="button" data-action="catalog-reset">ล้างตัวกรองทั้งหมด</button>`,
    });
  }
  return books.map((book, index) => bookCardHtml(book, index)).join('');
}

function catalogView() {
  const vocabulary = state.ddc || { mainClasses: [], divisions: [], specialSymbols: [] };
  const { mainCounts, divisionCounts, specialCounts } = shelfCounts();
  const mainClasses = vocabulary.mainClasses;
  const specialSymbols = vocabulary.specialSymbols;
  const activeMain = state.catalog.ddc;
  const activeMainInfo = mainClasses.find((item) => item.code === activeMain) || null;
  const activeDivisions = activeMain
    ? vocabulary.divisions.filter((item) => item.main === activeMain)
    : [];
  const filtered = getFilteredCatalog();
  const canManage = state.user.role === 'admin';
  const hasFilters = Boolean(
    state.catalog.q ||
      state.catalog.ddc ||
      state.catalog.division ||
      state.catalog.special ||
      state.catalog.available,
  );
  const sortOptions = [
    ['ddc', 'เลขหมู่ดิวอี้ 000–900'],
    ['newest', 'มาใหม่ก่อน'],
    ['title', 'ชื่อ ก–ฮ'],
    ['available', 'มีเล่มว่างมากก่อน'],
  ];

  return `<div class="view">
    <header class="page-head">
      <div>
        <h1 class="page-title">คลังหนังสือ</h1>
        <p class="page-sub">${state.books.length} ชื่อเรื่องในชั้น จัดตามระบบทศนิยมดิวอี้และชั้นแยกประเภท</p>
      </div>
      ${
        canManage
          ? `<div class="page-actions"><button class="btn btn-primary" type="button" data-action="book-add">${icon('plus', 18)} เพิ่มหนังสือ</button></div>`
          : ''
      }
    </header>

    <section class="shelf-toolbar" aria-label="ค้นหาและกรองหนังสือ">
      <div class="search-field">
        ${icon('search', 19)}
        <label class="sr-only" for="catalog-search">ค้นหาหนังสือ</label>
        <input id="catalog-search" type="search" placeholder="ค้นหาชื่อหนังสือ ผู้แต่ง ISBN หรือเลขหมู่ดิวอี้…" value="${esc(state.catalog.q)}" autocomplete="off">
        <button class="search-clear" type="button" data-action="catalog-clear" aria-label="ล้างคำค้นหา" ${state.catalog.q ? '' : 'hidden'}>${icon('close', 16)}</button>
      </div>
      <div class="filter-group">
        <p class="filter-label">${icon('grid', 14)} หมวดหมู่ดิวอี้ (DDC 000–900)</p>
        <div class="chip-row" role="group" aria-label="กรองตามหมวดหมู่ดิวอี้">
          <button class="chip ${!activeMain && !state.catalog.special ? 'is-active' : ''}" type="button" data-action="catalog-class-all" aria-pressed="${!activeMain && !state.catalog.special}">ทั้งหมด</button>
          ${mainClasses
            .map(
              (mainClass) =>
                `<button class="chip chip-ddc ${activeMain === mainClass.code ? 'is-active' : ''}" type="button" data-action="catalog-ddc" data-code="${mainClass.code}" aria-pressed="${activeMain === mainClass.code}" title="${esc(mainClass.name)}"><span class="chip-code">${mainClass.code}</span>${esc(mainClass.short)}<span class="chip-count">${mainCounts.get(mainClass.code) || 0}</span></button>`,
            )
            .join('')}
        </div>
      </div>
      <div class="filter-group">
        <p class="filter-label">${icon('bookmark', 14)} ชั้นหนังสือแยกประเภท (สัญลักษณ์พิเศษ)</p>
        <div class="chip-row" role="group" aria-label="กรองตามสัญลักษณ์พิเศษ">
          ${specialSymbols
            .map(
              (symbol) =>
                `<button class="chip chip-special ${state.catalog.special === symbol.code ? 'is-active' : ''}" type="button" data-action="catalog-special" data-code="${esc(symbol.code)}" aria-pressed="${state.catalog.special === symbol.code}" title="${esc(symbol.note)}"><span class="chip-code">${esc(symbol.code)}</span>${esc(symbol.name)}<span class="chip-count">${specialCounts.get(symbol.code) || 0}</span></button>`,
            )
            .join('')}
        </div>
      </div>
      ${
        activeMain
          ? `<div class="filter-group filter-divisions">
              <p class="filter-label">${icon('library', 14)} หมวดย่อยของ ${activeMain} ${esc(activeMainInfo?.name || '')}</p>
              <div class="chip-row" role="group" aria-label="กรองตามหมวดย่อย ${activeMain}">
                <button class="chip chip-sub ${state.catalog.division ? '' : 'is-active'}" type="button" data-action="catalog-division" data-code="" aria-pressed="${!state.catalog.division}">ทุกหมวดย่อย</button>
                ${activeDivisions
                  .map(
                    (division) =>
                      `<button class="chip chip-sub ${state.catalog.division === division.code ? 'is-active' : ''}" type="button" data-action="catalog-division" data-code="${division.code}" aria-pressed="${state.catalog.division === division.code}"><span class="chip-code">${division.code}</span>${esc(division.name)}${divisionCounts.get(division.code) ? `<span class="chip-count">${divisionCounts.get(division.code)}</span>` : ''}</button>`,
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
      <div class="toolbar-row toolbar-row-end">
        <div class="toolbar-controls">
          <button class="switch-btn ${state.catalog.available ? 'is-on' : ''}" type="button" role="switch" aria-checked="${state.catalog.available}" data-action="catalog-toggle-available"><span class="switch-dot" aria-hidden="true"></span>เฉพาะที่ว่าง</button>
          <label class="select-wrap">
            <span class="sr-only">เรียงลำดับหนังสือ</span>
            <select id="catalog-sort" class="select">
              ${sortOptions.map(([value, label]) => `<option value="${value}" ${state.catalog.sort === value ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
          </label>
        </div>
        ${hasFilters ? `<button class="text-btn" type="button" data-action="catalog-reset">${icon('renew', 14)} ล้างตัวกรองทั้งหมด</button>` : ''}
      </div>
    </section>

    <p class="result-count" id="catalog-count" aria-live="polite">พบ ${filtered.length} จาก ${state.books.length} เล่ม</p>
    <div id="catalog-grid" class="book-grid">${catalogGridHtml(filtered)}</div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Member loans                                                        */
/* ------------------------------------------------------------------ */

function loanCardHtml(loan) {
  const returned = loan.status === 'returned';
  const overdue = loan.status === 'overdue';
  const title = esc(loan.book?.title || 'หนังสือ');
  const author = esc(loan.book?.author || '');
  const dueMs = Date.parse(loan.dueAt);
  const borrowedMs = Date.parse(loan.borrowedAt);
  const totalMs = Math.max(1, dueMs - borrowedMs);
  const pct = returned
    ? 100
    : Math.min(100, Math.max(0, ((Date.now() - borrowedMs) / totalMs) * 100));
  const timing = returned
    ? ''
    : overdue
      ? `เลยกำหนดมาแล้ว ${loan.overdueDays} วัน`
      : `เหลืออีก ${Math.max(0, daysLeft(loan.dueAt))} วัน`;

  const hasTags = loan.renewed || loan.fine > 0;
  const hasBottom = !returned || hasTags;

  const renewDisabled = loan.renewed || overdue;
  const renewLabel = loan.renewed ? 'ต่ออายุแล้ว' : 'ต่ออายุ +7 วัน';
  const renewTitle = loan.renewed
    ? 'รายการนี้ต่ออายุครบหนึ่งครั้งแล้ว'
    : overdue
      ? 'เลยกำหนดแล้ว จึงต่ออายุไม่ได้'
      : 'ขยายกำหนดคืนออกไปอีก 7 วัน';

  return `<article class="loan-card ${overdue ? 'is-overdue' : ''}">
    <div class="loan-cover">${coverHtml(loan.book, { size: 'sm' })}</div>
    <div class="loan-main">
      <div class="loan-top">
        <div class="loan-title-wrap">
          <h3 class="loan-title">${title}</h3>
          <p class="loan-author">${author}</p>
        </div>
        ${statusPill(loan)}
      </div>
      <div class="loan-dates">
        <span class="loan-date"><small>วันที่ยืม</small><strong>${formatDate(loan.borrowedAt)}</strong></span>
        <span class="loan-date"><small>กำหนดคืน</small><strong>${formatDate(loan.dueAt)}</strong></span>
        ${returned ? `<span class="loan-date"><small>วันที่คืน</small><strong>${formatDate(loan.returnedAt)}</strong></span>` : ''}
      </div>
      ${
        returned
          ? ''
          : `<div class="loan-timing">
              <div class="loan-progress" aria-hidden="true"><span class="${overdue ? 'is-overdue' : ''}" style="--w:${pct.toFixed(1)}%"></span></div>
              <p class="loan-timing-text ${overdue ? 'is-overdue' : ''}">${icon(overdue ? 'alert' : 'clock', 14)} ${timing}</p>
            </div>`
      }
      ${
        hasBottom
          ? `<div class="loan-bottom">
              <div class="loan-tags">
                ${loan.renewed ? `<span class="tag">${icon('renew', 13)} ต่ออายุแล้ว</span>` : ''}
                ${loan.fine > 0 ? `<span class="tag tag-fine">${icon('coins', 13)} ${returned ? 'ค่าปรับ' : 'ค่าปรับตอนนี้'} ฿${loan.fine}</span>` : ''}
              </div>
              ${
                returned
                  ? ''
                  : `<div class="loan-actions">
                      <button class="btn btn-ghost btn-sm" type="button" data-action="renew-loan" data-id="${loan.id}" ${renewDisabled ? 'disabled' : ''} title="${renewTitle}">${icon('renew', 15)} ${renewLabel}</button>
                      <button class="btn btn-primary btn-sm" type="button" data-action="return-loan" data-id="${loan.id}">${icon('return', 15)} คืนหนังสือ</button>
                    </div>`
              }
            </div>`
          : ''
      }
    </div>
  </article>`;
}

export function myLoansResultsHtml(current = state) {
  const tab = current.loanTab;
  const all = current.loans;
  let list = all;
  if (tab === 'active') list = all.filter((loan) => loan.status !== 'returned');
  else if (tab === 'history') list = all.filter((loan) => loan.status === 'returned');

  const sorted = [...list].sort((a, b) => {
    const aReturned = a.status === 'returned';
    const bReturned = b.status === 'returned';
    if (aReturned !== bReturned) return aReturned ? 1 : -1;
    if (aReturned) return Date.parse(b.returnedAt) - Date.parse(a.returnedAt);
    return Date.parse(a.dueAt) - Date.parse(b.dueAt);
  });

  if (!sorted.length) {
    if (all.length === 0) {
      return emptyState({
        iconName: 'bookmark',
        title: 'ยังไม่เคยยืมหนังสือ',
        text: 'เลือกหนังสือที่อยากอ่านจากคลัง แล้วกลับมาดูกำหนดคืนได้ที่นี่',
        action: `<a class="btn btn-primary" href="#/catalog">${icon('search', 17)} ไปเลือกหนังสือ</a>`,
      });
    }
    if (tab === 'active') {
      return emptyState({
        iconName: 'check',
        title: 'ไม่มีหนังสือค้างคืน',
        text: 'ตอนนี้คุณคืนหนังสือครบทุกเล่มแล้ว อยากอ่านเล่มต่อไปก็เลือกได้เลย',
        action: `<a class="btn btn-primary" href="#/catalog">${icon('search', 17)} ไปเลือกหนังสือ</a>`,
      });
    }
    return emptyState({
      iconName: 'clock',
      title: 'ยังไม่มีประวัติในหมวดนี้',
      text: 'เมื่อคุณคืนหนังสือแล้ว รายการจะย้ายมาแสดงในประวัตินี้',
    });
  }

  return sorted.map(loanCardHtml).join('');
}

function loansView() {
  const loans = state.loans;
  const active = loans.filter((loan) => loan.status !== 'returned');
  const history = loans.filter((loan) => loan.status === 'returned');
  const rules = state.stats?.rules || DEFAULT_RULES;
  const fines = state.stats?.fines ?? loans.reduce((sum, loan) => sum + loan.fine, 0);
  const nextDue = [...active].sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))[0];

  const tabs = [
    ['active', 'กำลังยืม', active.length],
    ['history', 'ประวัติการยืม', history.length],
    ['all', 'ทั้งหมด', loans.length],
  ];

  return `<div class="view">
    <header class="page-head">
      <div>
        <h1 class="page-title">การยืมของฉัน</h1>
        <p class="page-sub">ติดตามกำหนดคืน ต่ออายุ หรือคืนหนังสือได้จากหน้านี้</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-primary" href="#/catalog">${icon('plus', 18)} ยืมเล่มใหม่</a>
      </div>
    </header>

    <section class="loan-overview" aria-label="สรุปการยืมของฉัน">
      <div class="mini-stat">
        <span class="mini-stat-icon tone-sun">${icon('bookmark', 18)}</span>
        <div><strong>${state.stats?.activeLoans ?? active.length}<small>/${rules.maxActiveLoans} เล่ม</small></strong><span>กำลังยืม</span></div>
      </div>
      <div class="mini-stat">
        <span class="mini-stat-icon tone-sky">${icon('calendar', 18)}</span>
        <div><strong>${nextDue ? formatDate(nextDue.dueAt) : '—'}</strong><span>${nextDue ? (nextDue.status === 'overdue' ? 'เลยกำหนดคืนแล้ว' : 'กำหนดคืนถัดไป') : 'ยังไม่มีกำหนดคืน'}</span></div>
      </div>
      <div class="mini-stat">
        <span class="mini-stat-icon tone-coral">${icon('coins', 18)}</span>
        <div><strong>฿${fines}</strong><span>ค่าปรับสะสม</span></div>
      </div>
    </section>

    <div class="tabs" role="tablist" aria-label="กรองรายการยืม">
      ${tabs
        .map(
          ([key, label, count]) =>
            `<button class="tab ${state.loanTab === key ? 'is-active' : ''}" type="button" role="tab" aria-selected="${state.loanTab === key}" data-action="loan-tab" data-tab="${key}">${label}<span class="tab-count">${count}</span></button>`,
        )
        .join('')}
    </div>
    <div id="my-loans-results" class="loan-list">${myLoansResultsHtml()}</div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Admin: books                                                        */
/* ------------------------------------------------------------------ */

export function filterAdminBooks(books, query) {
  const needle = String(query || '').trim().toLowerCase();
  const sorted = [...books].sort((a, b) => b.id - a.id);
  if (!needle) return sorted;
  return sorted.filter((book) =>
    [
      book.title,
      book.author,
      book.isbn,
      book.category,
      book.classCode,
      book.className,
      book.callNumber,
    ].some((value) => String(value || '').toLowerCase().includes(needle)),
  );
}

export function adminBooksTableHtml(books) {
  if (!books.length) {
    if (!state.books.length) {
      return emptyState({
        iconName: 'library',
        title: 'ยังไม่มีหนังสือในคลัง',
        text: 'เริ่มต้นด้วยการเพิ่มหนังสือเล่มแรก แล้วนักเรียนจะเห็นและยืมได้ทันที',
        action: `<button class="btn btn-primary" type="button" data-action="book-add">${icon('plus', 17)} เพิ่มหนังสือ</button>`,
      });
    }
    return emptyState({
      iconName: 'search',
      title: 'ไม่พบหนังสือที่ค้นหา',
      text: 'ลองใช้คำค้นหาอื่น หรือล้างคำค้นหาเพื่อดูหนังสือทั้งหมด',
      action: `<button class="btn btn-primary" type="button" data-action="admin-book-clear">ล้างคำค้นหา</button>`,
    });
  }

  return `<div class="table-wrap panel">
    <table class="data-table books-table">
      <thead>
        <tr>
          <th scope="col">หนังสือ</th>
          <th scope="col">หมวดหมู่ (ดิวอี้)</th>
          <th scope="col">ISBN</th>
          <th scope="col">จำนวนเล่ม</th>
          <th scope="col" class="th-actions">จัดการ</th>
        </tr>
      </thead>
      <tbody>
        ${books
          .map(
            (book) => `<tr>
              <td>
                <div class="book-cell">
                  <span class="mini-book theme-${book.cover}" aria-hidden="true"></span>
                  <div><strong>${esc(book.title)}</strong><small>${esc(book.author)}</small></div>
                </div>
              </td>
              <td>
                <div class="class-cell">
                  <span class="tag ${book.scheme === 'special' ? 'tag-special' : 'tag-ddc'}"><b>${esc(book.classCode)}</b> ${esc(book.className)}</span>
                  <small class="call-no">${esc(book.callNumber || '')}</small>
                </div>
              </td>
              <td class="cell-isbn">${esc(book.isbn || '—')}</td>
              <td><span class="copies"><strong>${book.availableCopies}</strong> / ${book.totalCopies}<small>ว่าง</small></span></td>
              <td>
                <div class="row-actions">
                  <button class="icon-btn icon-btn-soft" type="button" data-action="book-edit" data-id="${book.id}" aria-label="แก้ไข ${esc(book.title)}" title="แก้ไข">${icon('edit', 16)}</button>
                  <button class="icon-btn icon-btn-soft icon-btn-danger" type="button" data-action="book-delete" data-id="${book.id}" aria-label="ลบ ${esc(book.title)}" title="ลบ">${icon('trash', 16)}</button>
                </div>
              </td>
            </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </div>`;
}

function adminBooksView() {
  const filtered = filterAdminBooks(state.books, state.adminBookQ);
  return `<div class="view">
    <header class="page-head">
      <div>
        <h1 class="page-title">จัดการหนังสือ</h1>
        <p class="page-sub">${state.books.length} ชื่อเรื่องในคลัง เพิ่ม แก้ไข หรือนำหนังสือออกจากชั้นได้ที่นี่</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary" type="button" data-action="book-add">${icon('plus', 18)} เพิ่มหนังสือ</button>
      </div>
    </header>

    <section class="shelf-toolbar shelf-toolbar-simple" aria-label="ค้นหาหนังสือสำหรับจัดการ">
      <div class="search-field">
        ${icon('search', 19)}
        <label class="sr-only" for="admin-book-search">ค้นหาหนังสือเพื่อจัดการ</label>
        <input id="admin-book-search" type="search" placeholder="ค้นหาชื่อหนังสือ ผู้แต่ง ISBN หรือหมวดหมู่ดิวอี้…" value="${esc(state.adminBookQ)}" autocomplete="off">
        <button class="search-clear" type="button" data-action="admin-book-clear" aria-label="ล้างคำค้นหา" ${state.adminBookQ ? '' : 'hidden'}>${icon('close', 16)}</button>
      </div>
    </section>

    <p class="result-count" id="admin-book-count" aria-live="polite">แสดง ${filtered.length} จาก ${state.books.length} เล่ม</p>
    <div id="admin-books-results">${adminBooksTableHtml(filtered)}</div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Admin: loans                                                        */
/* ------------------------------------------------------------------ */

export function adminLoansResultsHtml(current = state) {
  const needle = current.adminLoanQ.trim().toLowerCase();
  const tab = current.adminLoanTab;
  const list = current.loans.filter((loan) => {
    if (tab === 'active' && loan.status === 'returned') return false;
    if (tab === 'overdue' && loan.status !== 'overdue') return false;
    if (tab === 'returned' && loan.status !== 'returned') return false;
    if (!needle) return true;
    return [
      loan.book?.title,
      loan.book?.author,
      loan.member?.name,
      loan.member?.email,
      loan.member?.studentId,
    ].some((value) => String(value || '').toLowerCase().includes(needle));
  });

  const sorted = [...list].sort((a, b) => {
    const aReturned = a.status === 'returned';
    const bReturned = b.status === 'returned';
    if (aReturned !== bReturned) return aReturned ? 1 : -1;
    if (aReturned) return Date.parse(b.returnedAt) - Date.parse(a.returnedAt);
    return Date.parse(a.dueAt) - Date.parse(b.dueAt);
  });

  if (!sorted.length) {
    const hasFilter = current.loans.length > 0 && (needle || tab !== 'all');
    if (hasFilter) {
      return emptyState({
        iconName: 'search',
        title: 'ไม่พบรายการที่ตรงกับเงื่อนไข',
        text: 'ลองเปลี่ยนคำค้นหา หรือดูรายการยืมทั้งหมด',
        action: `<button class="btn btn-primary" type="button" data-action="admin-loan-reset">ดูรายการทั้งหมด</button>`,
      });
    }
    return emptyState({
      iconName: 'bookmark',
      title: 'ยังไม่มีรายการยืม',
      text: 'เมื่อสมาชิกเริ่มยืมหนังสือ รายการทั้งหมดจะแสดงที่นี่',
    });
  }

  return `<div class="table-wrap panel">
    <table class="data-table loans-table">
      <thead>
        <tr>
          <th scope="col">ผู้ยืม</th>
          <th scope="col">หนังสือ</th>
          <th scope="col">กำหนดคืน</th>
          <th scope="col">สถานะ</th>
          <th scope="col">ค่าปรับ</th>
          <th scope="col" class="th-actions">จัดการ</th>
        </tr>
      </thead>
      <tbody>
        ${sorted
          .map((loan) => {
            const returned = loan.status === 'returned';
            return `<tr>
              <td>
                <div class="member-cell">
                  <span class="avatar avatar-sm avatar-tint-${loan.userId % 4}" aria-hidden="true">${esc(initials(loan.member?.name || '?'))}</span>
                  <div><strong>${esc(loan.member?.name || 'สมาชิก')}</strong><small>${esc(loan.member?.studentId || loan.member?.email || '')}</small></div>
                </div>
              </td>
              <td>
                <div class="book-cell">
                  <span class="mini-book theme-${loan.book?.cover || 'forest'}" aria-hidden="true"></span>
                  <div><strong>${esc(loan.book?.title || 'หนังสือ')}</strong><small>${esc(loan.book?.category || '')}</small></div>
                </div>
              </td>
              <td><div class="date-cell"><strong>${formatDate(loan.dueAt)}</strong><small>ยืมเมื่อ ${formatDate(loan.borrowedAt)}</small></div></td>
              <td><div class="status-cell">${statusPill(loan)}${returned ? `<small>คืนเมื่อ ${formatDate(loan.returnedAt)}</small>` : ''}</div></td>
              <td>${loan.fine > 0 ? `<span class="fine-amount">฿${loan.fine}</span>` : '<span class="muted">—</span>'}</td>
              <td>${
                returned
                  ? '<span class="muted">เสร็จสิ้น</span>'
                  : `<button class="btn btn-primary btn-xs" type="button" data-action="return-loan" data-id="${loan.id}">${icon('return', 14)} รับคืน</button>`
              }</td>
            </tr>`;
          })
          .join('')}
      </tbody>
    </table>
  </div>`;
}

function adminLoansView() {
  const loans = state.loans;
  const active = loans.filter((loan) => loan.status !== 'returned');
  const overdue = loans.filter((loan) => loan.status === 'overdue');
  const returned = loans.filter((loan) => loan.status === 'returned');
  const finesCollected = state.stats?.finesCollected ?? 0;

  const tabs = [
    ['all', 'ทั้งหมด', loans.length],
    ['active', 'กำลังยืม', active.length],
    ['overdue', 'เกินกำหนด', overdue.length],
    ['returned', 'คืนแล้ว', returned.length],
  ];

  return `<div class="view">
    <header class="page-head">
      <div>
        <h1 class="page-title">รายการยืม–คืน</h1>
        <p class="page-sub">ตรวจสอบสถานะและรับคืนหนังสือของสมาชิกทุกคนได้ในที่เดียว</p>
      </div>
    </header>

    <section class="loan-overview loan-overview-4" aria-label="สรุปรายการยืมทั้งห้องสมุด">
      <div class="mini-stat">
        <span class="mini-stat-icon tone-lilac">${icon('bookmark', 18)}</span>
        <div><strong>${active.length}<small> รายการ</small></strong><span>กำลังยืม</span></div>
      </div>
      <div class="mini-stat">
        <span class="mini-stat-icon tone-coral">${icon('alert', 18)}</span>
        <div><strong>${overdue.length}<small> รายการ</small></strong><span>เกินกำหนด</span></div>
      </div>
      <div class="mini-stat">
        <span class="mini-stat-icon tone-teal">${icon('check', 18)}</span>
        <div><strong>${returned.length}<small> รายการ</small></strong><span>คืนแล้ว</span></div>
      </div>
      <div class="mini-stat">
        <span class="mini-stat-icon tone-sun">${icon('coins', 18)}</span>
        <div><strong>฿${finesCollected}</strong><span>ค่าปรับที่เก็บได้</span></div>
      </div>
    </section>

    <div class="loans-toolbar">
      <div class="tabs" role="tablist" aria-label="กรองรายการยืมทั้งห้องสมุด">
        ${tabs
          .map(
            ([key, label, count]) =>
              `<button class="tab ${state.adminLoanTab === key ? 'is-active' : ''}" type="button" role="tab" aria-selected="${state.adminLoanTab === key}" data-action="admin-loan-tab" data-tab="${key}">${label}<span class="tab-count">${count}</span></button>`,
          )
          .join('')}
      </div>
      <div class="search-field search-field-sm">
        ${icon('search', 18)}
        <label class="sr-only" for="admin-loan-search">ค้นหารายการยืม</label>
        <input id="admin-loan-search" type="search" placeholder="ค้นหาสมาชิกหรือชื่อหนังสือ…" value="${esc(state.adminLoanQ)}" autocomplete="off">
        <button class="search-clear" type="button" data-action="admin-loan-clear" aria-label="ล้างคำค้นหา" ${state.adminLoanQ ? '' : 'hidden'}>${icon('close', 16)}</button>
      </div>
    </div>

    <div id="admin-loans-results">${adminLoansResultsHtml()}</div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Dewey Decimal Classification                                        */
/* ------------------------------------------------------------------ */

function ddcView() {
  const vocabulary = state.ddc || {
    mainClasses: [],
    divisions: [],
    specialSymbols: [],
    callNumberNote: '',
  };
  const { mainCounts, divisionCounts, specialCounts } = shelfCounts();
  const total = state.books.length;
  const ddcTitles = [...mainCounts.values()].reduce((sum, count) => sum + count, 0);
  const specialTitles = [...specialCounts.values()].reduce((sum, count) => sum + count, 0);

  return `<div class="view ddc-view">
    <header class="page-head">
      <div>
        <p class="page-date">Dewey Decimal Classification · D.D.C.</p>
        <h1 class="page-title">หมวดหมู่ดิวอี้</h1>
        <p class="page-sub">ระบบทศนิยมดิวอี้แบ่งหนังสือจากหมวดใหญ่ 10 หมวด ไปสู่หมวดย่อย 100 หมวด และมีชั้นหนังสือแยกประเภทตามสัญลักษณ์พิเศษของห้องสมุด</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-primary" href="#/catalog">${icon('bookOpen', 18)} ดูหนังสือทั้งหมด</a>
      </div>
    </header>

    <section class="ddc-hero" aria-label="สรุประบบทศนิยมดิวอี้">
      <div class="ddc-stat"><span class="ddc-stat-icon tone-sun">${icon('grid', 20)}</span><strong>${vocabulary.mainClasses.length}</strong><span>หมวดหลัก (000–900)</span></div>
      <div class="ddc-stat"><span class="ddc-stat-icon tone-teal">${icon('library', 20)}</span><strong>${vocabulary.divisions.length}</strong><span>หมวดย่อย (หลักสิบ)</span></div>
      <div class="ddc-stat"><span class="ddc-stat-icon tone-coral">${icon('bookmark', 20)}</span><strong>${vocabulary.specialSymbols.length}</strong><span>สัญลักษณ์พิเศษ</span></div>
      <div class="ddc-stat ddc-stat-wide"><span class="ddc-stat-icon tone-lilac">${icon('bookOpen', 20)}</span><strong>${total}</strong><span>ชื่อเรื่องในชั้น · ดิวอี้ ${ddcTitles} · แยกประเภท ${specialTitles}</span></div>
    </section>

    <p class="ddc-callno-note">${icon('info', 15)} <span>${esc(vocabulary.callNumberNote || 'เลขเรียกหนังสือ = เลขหมู่ + เลขผู้แต่ง')} <span class="callno-example">ตัวอย่าง 025.433 อ 555</span></span></p>

    <section class="ddc-section" aria-labelledby="ddc-main-title">
      <div class="section-head">
        <div>
          <h2 class="section-title" id="ddc-main-title">หมวดหมู่หลัก 10 หมวด</h2>
          <p class="section-sub">เลือกหมวดหลักหรือหมวดย่อยเพื่อดูหนังสือบนชั้นนั้น</p>
        </div>
      </div>
      <div class="ddc-class-grid">
        ${vocabulary.mainClasses
          .map((mainClass, index) => {
            const count = mainCounts.get(mainClass.code) || 0;
            const divisions = vocabulary.divisions.filter((item) => item.main === mainClass.code);
            return `<article class="ddc-class-card" style="--i:${index}">
              <button class="ddc-class-head" type="button" data-action="ddc-browse" data-kind="ddc" data-code="${mainClass.code}">
                <span class="ddc-code">${mainClass.code}</span>
                <span class="ddc-class-name"><strong>${esc(mainClass.name)}</strong><small>${esc(mainClass.english)}</small></span>
                <span class="ddc-badge">${count} เรื่อง ${icon('arrowRight', 14)}</span>
              </button>
              <ul class="ddc-division-list">
                ${divisions
                  .map((division) => {
                    const divCount = divisionCounts.get(division.code) || 0;
                    return `<li><button class="ddc-division ${divCount ? 'has-books' : ''}" type="button" data-action="ddc-browse" data-kind="division" data-code="${division.code}">
                      <span class="ddc-div-code">${division.code}</span>
                      <span class="ddc-div-name">${esc(division.name)}</span>
                      ${divCount ? `<span class="ddc-div-count">${divCount}</span>` : ''}
                    </button></li>`;
                  })
                  .join('')}
              </ul>
            </article>`;
          })
          .join('')}
      </div>
    </section>

    <section class="ddc-section ddc-special-section" aria-labelledby="ddc-special-title">
      <div class="section-head">
        <div>
          <h2 class="section-title" id="ddc-special-title">ชั้นหนังสือแยกประเภท</h2>
          <p class="section-sub">หนังสือกลุ่มนี้ใช้สัญลักษณ์ย่อแทนเลขหมู่ และแยกชั้นจากหนังสือดิวอี้ตามเอกสาร</p>
        </div>
      </div>
      <div class="ddc-special-grid">
        ${vocabulary.specialSymbols
          .map((symbol, index) => {
            const count = specialCounts.get(symbol.code) || 0;
            return `<button class="ddc-special-card" type="button" data-action="ddc-browse" data-kind="special" data-code="${esc(symbol.code)}" style="--i:${index}">
              <span class="ddc-special-code">${esc(symbol.code)}</span>
              <span class="ddc-special-name">${esc(symbol.name)}</span>
              <span class="ddc-special-note">${esc(symbol.note)}</span>
              <span class="ddc-special-count">${count} เรื่อง ${icon('arrowRight', 13)}</span>
            </button>`;
          })
          .join('')}
      </div>
    </section>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Route dispatcher                                                    */
/* ------------------------------------------------------------------ */

export function routeView(route) {
  switch (route) {
    case 'ddc':
      return ddcView();
    case 'catalog':
      return catalogView();
    case 'loans':
      return loansView();
    case 'admin/books':
      return adminBooksView();
    case 'admin/loans':
      return adminLoansView();
    case 'home':
    default:
      return state.user.role === 'admin' ? adminHome() : memberHome();
  }
}
