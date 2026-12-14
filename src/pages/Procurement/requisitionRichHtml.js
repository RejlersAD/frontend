import createDOMPurify from 'dompurify';
import { isRichText } from './requisitionPlainText.js';

const ALLOWED_TAGS = ['p', 'div', 'br', 'span', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'font', 'a', 'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code', 'sub', 'sup', 'hr'];
const ALLOWED_ATTR = ['style', 'href', 'colspan', 'rowspan', 'color', 'align', 'start'];
// Page size, fonts and spacing belong to the company form, not to pasted text.
const ALLOWED_STYLES = ['text-align', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'color', 'background-color', 'vertical-align'];

const escapeHtml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Safe HTML in the form's own typography. Requires a browser. */
export function cleanRichHtml(value) {
  const purifier = createDOMPurify(window);
  purifier.addHook('afterSanitizeAttributes', node => {
    if (!node.hasAttribute('style')) return;
    const kept = ALLOWED_STYLES.map(name => [name, node.style.getPropertyValue(name)])
      .filter(([name, style]) => style && !/url\(|expression/i.test(style) && !(name === 'background-color' && /^(?:transparent|rgba\(0, 0, 0, 0\)|initial)$/i.test(style)));
    if (kept.length) node.setAttribute('style', kept.map(([name, style]) => `${name}: ${style}`).join('; '));
    else node.removeAttribute('style');
  });
  return purifier.sanitize(String(value || ''), { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false });
}

/** Stored value to editor content; line breaks and tabs in old text survive. */
export function toEditorHtml(value) {
  if (!value) return '';
  if (isRichText(value)) return cleanRichHtml(value);
  return value.replace(/\r\n?/g, '\n').split('\n').map(line => `<div>${line ? escapeHtml(line) : '<br>'}</div>`).join('');
}

/** Editor content to stored value; plain when nothing was formatted. */
export function fromEditorHtml(html) {
  const clean = cleanRichHtml(html);
  const parsed = new DOMParser().parseFromString(clean, 'text/html').body;
  const formatted = [...parsed.querySelectorAll('*')].some(node => !['DIV', 'P', 'BR', 'SPAN'].includes(node.tagName) || node.attributes.length);
  if (formatted) return clean;
  const lines = [''];
  const walk = node => [...node.childNodes].forEach(child => {
    if (child.nodeType === 3) { lines[lines.length - 1] += child.data.replace(/\xa0/g, ' '); return; }
    if (child.tagName === 'BR') {
      // The last break in a line only holds the empty line open.
      if (child.nextSibling) lines.push('');
      return;
    }
    if (child.tagName === 'SPAN') { walk(child); return; }
    if (child.previousSibling) lines.push('');
    walk(child);
    if (child.nextSibling && !['DIV', 'P'].includes(child.nextSibling.tagName)) lines.push('');
  });
  walk(parsed);
  const plain = lines.join('\n');
  // Text that itself looks like a tag must stay escaped HTML.
  return isRichText(plain) ? clean : plain.trim() ? plain : '';
}
