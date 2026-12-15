import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_HELP_DESK_FILTERS, HELP_DESK_STATUSES, HR_TOPICS, activeFilterCount, balanceText, chartScale, conversationOf, dueText, durationText, helpDeskQuery, percentText, shiftPeriod, statusLabel } from '../src/config/hrHelpDesk.config.js'

test('only filters that are set are sent, trimmed, with the queue and page', () => {
  assert.deepEqual(helpDeskQuery('open', EMPTY_HELP_DESK_FILTERS), { view: 'open', page: 1 })
  assert.deepEqual(helpDeskQuery('mine', { ...EMPTY_HELP_DESK_FILTERS, search: '  leave ', topic: 'visa' }, 3),
    { view: 'mine', page: 3, search: 'leave', topic: 'visa' })
})
test('sorting and blank text do not count as filters', () => {
  assert.equal(activeFilterCount({ ...EMPTY_HELP_DESK_FILTERS, sort: 'due', search: '  ' }), 0)
  assert.equal(activeFilterCount({ ...EMPTY_HELP_DESK_FILTERS, status: 'new', overdue: '1' }), 2)
})
test('deadlines read plainly and never call a waiting or finished enquiry overdue', () => {
  const now = Date.parse('2026-09-24T12:00:00Z'), due_at = '2026-09-24T07:30:00Z'
  assert.equal(dueText({ status: 'new', due_at }, now), 'Overdue by 4 h')
  assert.equal(dueText({ status: 'new', due_at: '2026-09-27T13:00:00Z' }, now), 'Due in 3 days')
  assert.equal(dueText({ status: 'waiting_user', due_at }, now), 'Waiting on employee')
  assert.equal(dueText({ status: 'closed', due_at }, now), 'Completed')
  assert.equal(dueText({ status: 'new', due_at: null }, now), 'No deadline')
})
test('the original request is not repeated, but a later identical message or an HR note is kept', () => {
  const first = { id: 1, sender_type: 'requester', body: 'Hello ' }
  const note = { id: 2, sender_type: 'team', is_internal: true, body: 'Hello' }
  assert.deepEqual(conversationOf({ message: 'Hello', messages: [first, note, { ...first, id: 3 }] }).map(row => row.id), [2, 3])
  assert.deepEqual(conversationOf({ message: 'Hello', messages: [note] }).map(row => row.id), [2])
  assert.deepEqual(conversationOf(null), [])
})
test('every status has a label and topics are unique', () => {
  for (const status of Object.keys(HELP_DESK_STATUSES)) assert.notEqual(statusLabel(status), 'Not recorded')
  assert.equal(statusLabel('something-else'), 'Not recorded')
  assert.equal(new Set(HR_TOPICS.map(([value]) => value)).size, HR_TOPICS.length)
})
test('report periods move by whole weeks and months, across years', () => {
  assert.equal(shiftPeriod({ kind: 'week', date: '2026-12-28' }, 1), '2027-01-04')
  assert.equal(shiftPeriod({ kind: 'month', date: '2026-03-01' }, -1), '2026-02-01')
  assert.equal(shiftPeriod({ kind: 'month', date: '2026-12-01' }, 1), '2027-01-01')
})
test('report figures read plainly and chart ticks are whole numbers', () => {
  assert.equal(percentText({ replies_due: 0, replies_on_time: 0 }), '—')
  assert.equal(percentText({ replies_due: 3, replies_on_time: 2 }), '67%')
  assert.equal(durationText(0.4), 'under 1 hour')
  assert.equal(durationText(60), '2.5 days')
  assert.equal(balanceText({ opening: 1, received: 3, reopened: 0, handled: 2, closing: 2 }, false), '1 open at the start + 3 received − 2 handled = 2 open at the end')
  assert.deepEqual(chartScale([0, 0]), { top: 1, ticks: [0, 1] })
  assert.deepEqual(chartScale([3]).ticks, [0, 1, 2, 3])
  assert.deepEqual(chartScale([17]).ticks, [0, 5, 10, 15, 20])
  assert.deepEqual(chartScale([130]).ticks, [0, 50, 100, 150])
})
