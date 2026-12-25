import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changedFields,
  errorMessage,
  formFromDraft,
  fromLocalInput,
  statusLine,
  toLocalInput,
} from '../src/pages/Sales/salesKickOff.js';

const DRAFT = {
  id: 'k1', revision: 2, status: 'draft', row_version: 3,
  meeting_at: null, location: 'Office',
  attendees: [{ name: 'Kim Lead', role: 'Proposal manager' }],
  agenda: [{ key: 'scope', title: 'Scope', notes: 'Agreed' }, { key: 'risks', title: 'Risks', notes: '' }],
  decisions: [{ id: 'd1', agenda_key: 'scope', category: 'win_theme', text: 'Local experience',
    reference: '', justification: '' }],
};

test('an unchanged form sends nothing', () => {
  assert.deepEqual(changedFields(DRAFT, formFromDraft(DRAFT)), {});
});

test('only changed parts are sent, blank attendee rows are dropped', () => {
  const form = formFromDraft(DRAFT);
  form.location = 'Site';
  form.attendees = [...form.attendees, { name: '', role: '' }];
  form.notes = { ...form.notes, risks: 'Subsea gap' };
  assert.deepEqual(changedFields(DRAFT, form), { location: 'Site', agenda_notes: { risks: 'Subsea gap' } });
  form.decisions = [...form.decisions, { id: '', agenda_key: '', category: 'other', text: 'x',
    reference: '', justification: '' }];
  assert.equal(changedFields(DRAFT, form).decisions.length, 2);
});

test('meeting time round-trips between the input and the API', () => {
  const iso = fromLocalInput('2027-01-10T09:30');
  assert.equal(toLocalInput(iso), '2027-01-10T09:30');
  assert.equal(fromLocalInput(''), null);
  assert.equal(toLocalInput('not a date'), '');
});

test('status line and error messages', () => {
  assert.equal(statusLine(DRAFT, () => ''), 'Draft · Rev 2');
  assert.equal(statusLine({ status: 'approved', revision: 1, approved_by: 'Kim Lead', approved_at: 'x' },
    () => '25 Dec 2026'), 'Approved Rev 1 · Kim Lead · 25 Dec 2026');
  assert.equal(errorMessage({ response: { data: { decisions: ['Decision 1: write the decision.'] } } }),
    'Decision 1: write the decision.');
  assert.equal(errorMessage({ response: { data: { detail: 'Conflict' } } }), 'Conflict');
  assert.equal(errorMessage(new Error('x'), 'Fallback'), 'Fallback');
});
