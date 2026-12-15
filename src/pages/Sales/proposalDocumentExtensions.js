import { Extension, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import ListItem from '@tiptap/extension-list-item';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Underline from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import FontFamily from '@tiptap/extension-font-family';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { textMatches } from './proposalDocumentModel';

/** Fixed method-statement chapter heading: shown like Heading 1, never edited. */
const ProposalPart = Node.create({
  name: 'proposalPart',
  group: 'block',
  atom: true,
  selectable: false,
  draggable: false,
  addAttributes: () => ({ ref: { default: null }, text: { default: '' }, align: { default: null } }),
  parseHTML: () => [],
  renderHTML: ({ node }) => ['h1', {
    class: 'spde-part', contenteditable: 'false', title: 'Chapter heading set by the proposal plan',
    ...(node.attrs.align ? { style: `text-align: ${node.attrs.align}` } : {}),
  }, node.attrs.text],
});

/**
 * Tables shown with the layout the server prints: column widths (fixed shares or by content),
 * header shading and alignment, a company form's caption rows and the borderless definitions
 * layout. Display only: these attributes are not saved; the server keeps them by `ref`.
 */
const ProposalTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      layout: { default: null, rendered: false },
      widths: { default: null, rendered: false },
      headerFill: { default: null, rendered: false },
      headerAlign: { default: null, rendered: false },
      captionRows: { default: null, rendered: false },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const { layout, widths, headerFill, headerAlign, captionRows } = node.attrs;
    const count = node.firstChild?.childCount || 1;
    const shares = Array.isArray(widths) && widths.length === count ? widths : null;
    const style = [
      headerFill ? `--spde-header-fill: ${headerFill === 'none' ? 'transparent' : headerFill}` : '',
      headerAlign ? `--spde-header-align: ${headerAlign}` : '',
    ].filter(Boolean).join('; ');
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes,
      layout === 'definitions' ? { class: 'spde-table-definitions' } : {}, style ? { style } : {});
    const colgroup = ['colgroup', ...Array.from({ length: count }, (_, index) => ['col', shares ? { style: `width: ${shares[index].toFixed(3)}%` } : {}])];
    const caption = captionRows?.length
      ? [['caption', { class: 'spde-caption-rows', contenteditable: 'false' }, ...captionRows.map((text) => ['div', text])]]
      : [];
    return ['table', attrs, ...caption, colgroup, ['tbody', 0]];
  },
});

/** Font size in points on the text style mark (rendered by the server as run size). */
const FontSize = Extension.create({
  name: 'fontSize',
  addGlobalAttributes: () => [{
    types: ['textStyle'],
    attributes: {
      fontSize: {
        default: null,
        parseHTML: (element) => (/^\d+(\.\d+)?pt$/.test(element.style.fontSize) ? element.style.fontSize : null),
        renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
      },
    },
  }],
  addCommands: () => ({
    setFontSize: (size) => ({ chain }) => chain().setMark('textStyle', { fontSize: size }).run(),
    unsetFontSize: () => ({ chain }) => chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
  }),
});

/** Paragraph left and first-line indent in points, set with the ruler. */
const Indent = Extension.create({
  name: 'paragraphIndent',
  addGlobalAttributes: () => [{
    types: ['paragraph', 'heading'],
    attributes: {
      indentLeft: { default: null, keepOnSplit: true, parseHTML: () => null, renderHTML: (attrs) => (attrs.indentLeft ? { style: `margin-left: ${attrs.indentLeft}pt` } : {}) },
      indentFirst: { default: null, keepOnSplit: true, parseHTML: () => null, renderHTML: (attrs) => (attrs.indentFirst ? { style: `text-indent: ${attrs.indentFirst}pt` } : {}) },
    },
  }],
});

const hasValue = (value) => value !== null && value !== undefined && value !== '';

/** Arial's single line height as a multiple of the font size (Word "Single"). */
export const SINGLE_LINE = 1.15;

/**
 * Line spacing (a multiple of single) and space before/after a paragraph in points, as in Word.
 * Spacing is padding, so the space after one paragraph and before the next add up as in Word
 * (CSS margins would collapse to the larger one).
 */
const Spacing = Extension.create({
  name: 'paragraphSpacing',
  addGlobalAttributes: () => [{
    types: ['paragraph', 'heading'],
    attributes: {
      lineSpacing: { default: null, keepOnSplit: true, parseHTML: () => null, renderHTML: (attrs) => (hasValue(attrs.lineSpacing) ? { style: `line-height: ${Math.round(SINGLE_LINE * attrs.lineSpacing * 1000) / 1000}` } : {}) },
      spaceBefore: { default: null, keepOnSplit: true, parseHTML: () => null, renderHTML: (attrs) => (hasValue(attrs.spaceBefore) ? { style: `padding-top: ${attrs.spaceBefore}pt` } : {}) },
      spaceAfter: { default: null, keepOnSplit: true, parseHTML: () => null, renderHTML: (attrs) => (hasValue(attrs.spaceAfter) ? { style: `padding-bottom: ${attrs.spaceAfter}pt` } : {}) },
    },
  }],
});

/** Links blocks to the stored block they came from. Never copied on Enter or taken from pasted HTML. */
const BlockRef = Extension.create({
  name: 'blockRef',
  addGlobalAttributes: () => [{
    types: ['paragraph', 'heading', 'bulletList', 'orderedList', 'table'],
    attributes: {
      ref: { default: null, keepOnSplit: false, parseHTML: () => null, renderHTML: (attrs) => (Number.isInteger(attrs.ref) ? { 'data-ref': attrs.ref } : {}) },
      role: { default: null, keepOnSplit: false, parseHTML: () => null, renderHTML: (attrs) => (attrs.role ? { 'data-role': attrs.role } : {}) },
      // A tender figure's source line, printed under its caption.
      note: { default: null, keepOnSplit: false, parseHTML: () => null, renderHTML: (attrs) => (attrs.note ? { 'data-note': attrs.note } : {}) },
    },
  }],
});

const textBlocks = (doc) => {
  const blocks = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      // One character per inline leaf (a line break), so offsets stay document positions.
      let text = '';
      node.forEach((child) => { text += child.isText ? child.text : '\n'.repeat(child.nodeSize); });
      blocks.push({ text, start: pos + 1 });
      return false;
    }
    return true;
  });
  return blocks;
};

export const searchKey = new PluginKey('proposalSearch');
export const commentKey = new PluginKey('proposalComments');

/** Find & replace highlights. State: { query, active, matches }. */
const Search = Extension.create({
  name: 'proposalSearch',
  addProseMirrorPlugins: () => [new Plugin({
    key: searchKey,
    state: {
      init: () => ({ query: '', active: 0, matches: [] }),
      apply(tr, value, _old, state) {
        const meta = tr.getMeta(searchKey);
        const query = meta?.query ?? value.query;
        if (!meta && !tr.docChanged) return value;
        const matches = textMatches(textBlocks(state.doc), query);
        const active = Math.min(meta?.active ?? value.active, Math.max(0, matches.length - 1));
        return { query, active, matches };
      },
    },
    props: {
      decorations(state) {
        const { matches, active } = searchKey.getState(state);
        return DecorationSet.create(state.doc, matches.map((match, index) => Decoration.inline(match.from, match.to,
          { class: index === active ? 'spde-find spde-find-active' : 'spde-find' })));
      },
    },
  })],
});

/** Review comments shown on the text they quote. Meta: { quotes: [{ id, quote, resolved, selected }] }. */
const Comments = Extension.create({
  name: 'proposalComments',
  addOptions: () => ({ onSelect: null }),
  addProseMirrorPlugins() {
    const { onSelect } = this.options;
    return [new Plugin({
      key: commentKey,
      state: {
        init: () => [],
        apply: (tr, value) => tr.getMeta(commentKey) ?? value,
      },
      props: {
        decorations(state) {
          const blocks = textBlocks(state.doc);
          const decorations = [];
          for (const item of commentKey.getState(state)) {
            const quote = item.quote.replace(/\s+/g, ' ').trim();
            const [match] = quote.length >= 3 ? textMatches(blocks, quote) : [];
            if (match) {
              decorations.push(Decoration.inline(match.from, match.to, {
                class: `spde-comment${item.resolved ? ' is-resolved' : ''}${item.selected ? ' is-selected' : ''}`,
                'data-comment-id': String(item.id),
              }));
            }
          }
          return DecorationSet.create(state.doc, decorations);
        },
        handleClick(view, _pos, event) {
          const target = event.target instanceof Element ? event.target.closest('[data-comment-id]') : null;
          if (target && onSelect) onSelect(target.getAttribute('data-comment-id'));
          return false;
        },
      },
    })];
  },
});

/** Everything the Rejlers renderer rebuilds in the PDF and Word file. No code or quotes. Shift+Enter
 * is a line break inside the paragraph (stored as "\n"); Enter starts a new paragraph. */
export function proposalExtensions({ onCommentSelect } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      code: false, codeBlock: false, blockquote: false, horizontalRule: false, listItem: false,
      hardBreak: { keepMarks: true },
    }),
    ListItem.extend({ content: 'paragraph (bulletList | orderedList)*' }),
    Underline,
    TextStyle,
    FontFamily,
    FontSize,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'], defaultAlignment: null }),
    Indent,
    Spacing,
    ProposalPart,
    BlockRef,
    ProposalTable.configure({ resizable: false, allowTableNodeSelection: false }),
    TableRow,
    TableHeader.extend({ content: 'paragraph' }),
    TableCell.extend({ content: 'paragraph' }),
    Search,
    Comments.configure({ onSelect: onCommentSelect }),
  ];
}
