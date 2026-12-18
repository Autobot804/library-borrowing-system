export const COVERS = [
  { id: 'forest', label: 'เขียวป่า' },
  { id: 'coral', label: 'ส้มอิฐ' },
  { id: 'sun', label: 'เหลืองทอง' },
  { id: 'ink', label: 'กรมท่า' },
  { id: 'lilac', label: 'ม่วงลาเวนเดอร์' },
  { id: 'sky', label: 'ฟ้าใส' },
  { id: 'rose', label: 'ชมพูกุหลาบ' },
  { id: 'moss', label: 'เขียวมอส' },
];

const COVER_IDS = new Set(COVERS.map((cover) => cover.id));
const SIZES = new Set(['sm', 'md', 'lg', 'hero']);

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export function coverHtml(book, { size = 'md' } = {}) {
  const cover = COVER_IDS.has(book?.cover) ? book.cover : 'forest';
  const sizeClass = SIZES.has(size) ? size : 'md';
  const title = escapeHtml(book?.title || 'ชื่อหนังสือ');
  const author = escapeHtml(book?.author || 'ชื่อผู้แต่ง');
  const category = escapeHtml(book?.category || 'หนังสือ');

  return `<span class="book-cover theme-${cover} size-${sizeClass}" role="img" aria-label="ปกหนังสือ ${title}">
    <span class="cover-art" aria-hidden="true"></span>
    <span class="cover-content" aria-hidden="true">
      <span class="cover-category">${category}</span>
      <span class="cover-title">${title}</span>
      <span class="cover-author">${author}</span>
    </span>
  </span>`;
}
