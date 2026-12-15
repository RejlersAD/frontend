import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blocksProblem, blocksToDoc, docToBlocks, sameBlocks, textMatches, wordCount,
} from '../src/pages/Sales/proposalDocumentModel.js';

const cite = [{ file: 'ITT.pdf', page: 3 }];
const stored = [
  { type: 'part', text: 'METHOD STATEMENT' },
  { type: 'heading', text: 'Scope of services', level: 2 },
  { type: 'paragraph', text: 'Rejlers will deliver the FEED.', citations: cite },
  { type: 'bullets', text: 'The scope includes:', items: ['Process review', 'Design basis'], citations: cite },
  { type: 'table', text: '', columns: ['Deliverable', 'Status'], rows: [['Design basis', 'In review']], citations: [] },
];

test('stored blocks survive the editor round trip with their refs', () => {
  const blocks = docToBlocks(blocksToDoc(stored));
  assert.deepEqual(blocks, [
    { type: 'part', text: 'METHOD STATEMENT', ref: 0 },
    { type: 'heading', text: 'Scope of services', level: 2, ref: 1 },
    { type: 'paragraph', text: 'Rejlers will deliver the FEED.', ref: 2 },
    { type: 'bullets', text: 'The scope includes:', items: ['Process review', 'Design basis'], ref: 3 },
    { type: 'table', text: '', columns: ['Deliverable', 'Status'], rows: [['Design basis', 'In review']], ref: 4 },
  ]);
  assert.equal(sameBlocks(stored, blocks), true);
});

test('edited and new content: reworded keeps ref, new has none, empty paragraphs dropped', () => {
  const doc = blocksToDoc(stored);
  doc.content[2].content = [{ type: 'text', text: 'Rejlers will  deliver the FEED study.' }];
  doc.content.splice(3, 0, { type: 'paragraph', attrs: { ref: null, role: null }, content: [{ type: 'text', text: 'New reviewer text.' }] });
  doc.content.push({ type: 'paragraph', attrs: { ref: null, role: null }, content: [] });
  const blocks = docToBlocks(doc);
  // Spaces are kept as typed (as printed); only tabs become a space.
  assert.deepEqual(blocks[2], { type: 'paragraph', text: 'Rejlers will  deliver the FEED study.', ref: 2 });
  assert.deepEqual(blocks[3], { type: 'paragraph', text: 'New reviewer text.' });
  assert.equal(blocks.length, 6);
  assert.equal(sameBlocks(stored, blocks), false);
});

test('an introduction separated from its list becomes its own paragraph', () => {
  const doc = blocksToDoc(stored);
  const at = doc.content.findIndex((node) => node.attrs?.role === 'intro');
  doc.content.splice(at + 1, 0, { type: 'paragraph', attrs: { ref: null, role: null }, content: [{ type: 'text', text: 'Inserted.' }] });
  const blocks = docToBlocks(doc);
  assert.deepEqual(blocks.slice(3, 6).map((block) => block.type), ['paragraph', 'paragraph', 'bullets']);
  assert.equal(blocks[5].text, '');
});

test('a new table takes its header row as columns', () => {
  const doc = { type: 'doc', content: [{ type: 'table', attrs: { ref: null }, content: [
    { type: 'tableRow', content: [{ type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Item' }] }] }] },
    { type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph', content: [] }] }] },
  ] }] };
  assert.deepEqual(docToBlocks(doc), [{ type: 'table', text: '', columns: ['Item'], rows: [['']] }]);
});

test('problems mirror the server limits', () => {
  assert.match(blocksProblem([{ type: 'part', text: 'X', ref: 0 }]), /at least one/);
  assert.match(blocksProblem([{ type: 'paragraph', text: 'a <b>b</b>' }]), /markup/);
  assert.match(blocksProblem([{ type: 'table', text: '', columns: ['A', ''], rows: [['', '']] }]), /column needs a name/);
  assert.match(blocksProblem([{ type: 'table', text: '', columns: 'ABCDEFGHI'.split(''), rows: [[]] }]), /8 columns/);
  assert.equal(blocksProblem(docToBlocks(blocksToDoc(stored))), '');
});

test('word count and search positions', () => {
  assert.equal(wordCount([{ type: 'paragraph', text: 'one two' }, { type: 'bullets', text: '', items: ['three'] }]), 3);
  assert.deepEqual(textMatches([{ text: 'Design basis and design review', start: 10 }], 'design'), [{ from: 10, to: 16 }, { from: 27, to: 33 }]);
  assert.deepEqual(textMatches([{ text: 'abc', start: 1 }], ''), []);
});

test('reviewer formatting, numbered and nested lists and header-less tables round-trip', () => {
  const formatted = [
    { type: 'heading', text: 'Overview', level: 1, align: 'center' },
    { type: 'paragraph', text: 'Bold and red text', align: 'justify', indent: { left: 18, first: -9 },
      runs: [{ text: 'Bold', bold: true }, { text: ' and ' }, { text: 'red text', color: '#C00000', size: 12, font: 'Calibri', highlight: '#FFFF00' }] },
    { type: 'bullets', text: '', items: ['One', 'Detail', 'Two'], markers: ['number', 'bullet', 'number'], levels: [0, 1, 0],
      item_runs: [null, [{ text: 'Detail', italic: true }], null] },
    { type: 'table', text: '', header: false, columns: ['', ''], rows: [['From:', 'Rejlers']], cell_runs: { '0:0': [{ text: 'From:', bold: true }] } },
  ];
  const blocks = docToBlocks(blocksToDoc(formatted));
  assert.deepEqual(blocks.map((block) => Object.fromEntries(Object.entries(block).filter(([key]) => key !== 'ref'))), formatted);
  assert.deepEqual(blocks.map((block) => block.ref), [0, 1, 2, 3]);
  assert.equal(sameBlocks(formatted, blocks), true);
});

test('Shift+Enter line breaks round-trip in paragraphs, formatted runs and table cells', () => {
  const withBreaks = [
    { type: 'paragraph', text: 'Mr. Ahmed Ali\nContracts Manager' },
    { type: 'paragraph', text: 'Bold line\nplain line', runs: [{ text: 'Bold line\n', bold: true }, { text: 'plain line' }] },
    { type: 'table', text: '', header: false, columns: ['', ''], rows: [['To:', 'ADNOC Onshore\nAbu Dhabi']] },
  ];
  const doc = blocksToDoc(withBreaks);
  assert.deepEqual(doc.content[0].content.map((node) => node.type), ['text', 'hardBreak', 'text']);
  const blocks = docToBlocks(doc).map(({ ref, ...block }) => block);
  assert.deepEqual(blocks, withBreaks);
  // Typing: spaces before a break are dropped (not visible); spaces after it indent the next line
  // as printed and are kept; a break at the end is not kept.
  const typed = { type: 'doc', content: [{ type: 'paragraph', attrs: { ref: null }, content: [
    { type: 'text', text: 'Line one ' }, { type: 'hardBreak' }, { type: 'text', text: ' Line two' }, { type: 'hardBreak' }] }] };
  assert.deepEqual(docToBlocks(typed), [{ type: 'paragraph', text: 'Line one\n Line two' }]);
  // Search and comments: a break matches a space.
  assert.deepEqual(textMatches([{ text: 'Line one\nLine two', start: 1 }], 'one line'), [{ from: 6, to: 14 }]);
});

test('blank lines between blocks are kept, not at the ends; paragraph spacing round-trips', () => {
  const doc = { type: 'doc', content: [
    { type: 'paragraph', attrs: { ref: null }, content: [] },
    { type: 'paragraph', attrs: { ref: null, lineSpacing: 1.15, spaceBefore: 12, spaceAfter: 0 }, content: [{ type: 'text', text: 'First' }] },
    { type: 'paragraph', attrs: { ref: null }, content: [] },
    { type: 'paragraph', attrs: { ref: null }, content: [{ type: 'text', text: 'Second' }] },
    { type: 'paragraph', attrs: { ref: null }, content: [] },
  ] };
  const blocks = docToBlocks(doc);
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'First', space_before: 12, space_after: 0, line_spacing: 1.15 },
    { type: 'paragraph', text: '' },
    { type: 'paragraph', text: 'Second' },
  ]);
  assert.deepEqual(docToBlocks(blocksToDoc(blocks)).map(({ ref, ...block }) => block), blocks);
  assert.equal(blocksProblem(blocks), '');
  assert.match(blocksProblem([{ type: 'paragraph', text: '' }]), /at least one/);
  // A sourced paragraph whose text is cleared is removed, not kept as a blank line.
  const sourced = blocksToDoc([{ type: 'paragraph', text: 'Cited.' }, { type: 'paragraph', text: 'Kept.' }]);
  sourced.content[0].content = [];
  assert.deepEqual(docToBlocks(sourced), [{ type: 'paragraph', text: 'Kept.', ref: 1 }]);
});

test('opening a section in the editor and saving it keeps the stored text and layout', () => {
  const original = [
    { type: 'paragraph', text: 'Weekly reports.  He will be close to the projects.' },
    { type: 'paragraph', text: 'Primavera P6: software for all Project\n        Schedules' },
    { type: 'table', text: '', header: false, columns: ['Term', 'Separator', 'Definition'], table_layout: 'definitions',
      rows: [['COMPANY', ':', 'ADNOC']] },
    { type: 'table', text: '', columns: ['No.', 'Qualification'], rows: [['1.', 'Text']], caption_rows: ['RFT No: 1'],
      column_shares: [6, 94], header_fill: '', header_align: 'center' },
  ];
  const doc = blocksToDoc(original);
  const saved = docToBlocks(doc);
  assert.equal(saved[0].text, original[0].text);   // double spaces are kept
  assert.equal(saved[1].text, original[1].text);   // the indent after a line break is kept
  assert.equal(sameBlocks(original, saved), true);
  // Tables are shown with the printed layout (display attributes; the server keeps them by ref).
  assert.equal(doc.content[2].attrs.layout, 'definitions');
  assert.deepEqual(doc.content[3].attrs.widths, [6, 94]);
  assert.deepEqual(doc.content[3].attrs.captionRows, ['RFT No: 1']);
  assert.equal(doc.content[3].attrs.headerFill, 'none');
  assert.equal(doc.content[3].attrs.headerAlign, 'center');
});

test('a generated paragraph longer than the edit limit can keep its length', () => {
  const long = 'x '.repeat(2600).trim();
  const original = [{ type: 'paragraph', text: long }];
  assert.equal(blocksProblem([{ type: 'paragraph', text: long, ref: 0 }], original), '');
  assert.match(blocksProblem([{ type: 'paragraph', text: long }], original), /longer than 4000/);
  assert.match(blocksProblem([{ type: 'paragraph', text: `${long} more`, ref: 0 }], original), /longer than 5199/);
});

test('unformatted runs collapse to plain text', () => {
  const doc = blocksToDoc([{ type: 'paragraph', text: 'plain', runs: [{ text: 'plain' }] }]);
  assert.deepEqual(docToBlocks(doc), [{ type: 'paragraph', text: 'plain', ref: 0 }]);
});
