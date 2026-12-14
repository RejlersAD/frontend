import assert from 'node:assert/strict';
import test from 'node:test';
import { isRichText, richTextToPlain } from '../src/pages/Procurement/requisitionPlainText.js';

test('engineering notation is not mistaken for formatting', () => {
  for (const value of ['Valve <DN50>', 'a < b and c > d', 'x <b and y> z', 'A\tB\nC', '']) {
    assert.equal(isRichText(value), false, value);
    assert.equal(richTextToPlain(value), value);
  }
  assert.equal(richTextToPlain(null), '');
});

test('formatted text becomes readable lines with tabbed table cells', () => {
  assert.equal(richTextToPlain('<p><b>Scope</b> of&nbsp;work</p><table><tbody><tr><th>Item</th><th>Price</th></tr><tr><td><div>SIL &amp; PHA</div></td><td>&lt;100&gt;</td></tr></tbody></table><ul><li>On site</li></ul>'),
    'Scope of work\nItem\tPrice\nSIL & PHA\t<100>\n• On site');
});
