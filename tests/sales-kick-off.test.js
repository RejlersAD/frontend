import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changedFields,
  complianceTally,
  emptyAction,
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

const FULL = {
  ...DRAFT,
  agenda: [...DRAFT.agenda, { key: 'objectives', title: 'Objectives', optional: true, included: false, notes: '' }],
  compliance: { 'TR-2': { status: 'comply', note: 'In scope' } },
  clarifications: [{ id: 'Q-1', question: 'How many trains?', include: true, origin: 'tender',
    source_file: 'SOW.pdf', source_page: 'p. 4' }],
  actions: [{ id: 'A-1', task: 'Submit the proposal', owner: '', due: '2027-03-15', status: 'open',
    agenda_key: 'schedule', origin: 'suggested' }],
};

test('team entries are sent only when they change', () => {
  assert.deepEqual(changedFields(FULL, formFromDraft(FULL)), {});
  const form = formFromDraft(FULL);
  form.included = { objectives: true };
  form.compliance = { ...form.compliance, 'TR-1': { status: 'open', note: '' } };   // still "open": not sent
  assert.deepEqual(changedFields(FULL, form), { agenda_included: { objectives: true } });
  form.compliance = { ...form.compliance, 'TR-1': { status: 'deviation', note: '' } };
  form.actions = [{ ...form.actions[0], owner: 'Kim Lead' }, emptyAction()];
  form.clarifications = [{ ...form.clarifications[0], include: false }];
  const changes = changedFields(FULL, form);
  assert.deepEqual(changes.compliance, { 'TR-2': { status: 'comply', note: 'In scope' },
    'TR-1': { status: 'deviation', note: '' } });
  assert.equal(changes.actions[0].owner, 'Kim Lead');
  assert.equal(changes.actions.length, 2);
  assert.equal(changes.clarifications[0].include, false);
});

test('compliance tally counts requirements without a status as open', () => {
  const items = [{ id: 'TR-1' }, { id: 'TR-2' }, { id: 'TR-3' }];
  assert.deepEqual(complianceTally(items, FULL.compliance), { open: 2, comply: 1 });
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
