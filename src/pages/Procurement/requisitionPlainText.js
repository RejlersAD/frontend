/**
 * Purchase description and purchase recommendation share one text column each.
 * Unformatted text stays plain text, exactly as before; HTML is stored only
 * once someone uses formatting. backend/.../requisition_rich_text.py applies
 * the same test, so keep the two tag lists identical.
 */
const RICH_TAG = /<\/?(?:p|div|br|span|b|strong|i|em|u|s|strike|font|a|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|colgroup|col|caption|h[1-6]|blockquote|pre|code|sub|sup|hr)(?:\s+[\w:-]+\s*=[^<>]*|\s*\/?)>/i;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export const isRichText = value => typeof value === 'string' && RICH_TAG.test(value);

/** Readable text for lists, search, spreadsheets and single-line fields. */
export function richTextToPlain(value) {
  if (!isRichText(value)) return value || '';
  return value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/[^\S\t]+/g, ' ')
    .replace(/(?:<\/(?:p|div|h[1-6])>|<br\s*\/?>)\s*(?=<\/t[dh]>)/gi, '')
    .replace(/<\/t[dh]>\s*(?=<t[dh]\b)/gi, '\t')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<br\s*\/?>\s*(?=<\/(?:p|div|li|h[1-6])>)/gi, '')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|tr|h[1-6]|blockquote|caption|pre)>/gi, '\n')
    .replace(/<[a-z/!][^>]*>/gi, '')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (match, code) => {
      if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? match;
      const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .replace(/[\u200B\uFEFF]/g, '').replace(/\xa0/g, ' ')
    .replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
