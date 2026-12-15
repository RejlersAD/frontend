import test from 'node:test'
import assert from 'node:assert/strict'
import { actionAge, clearFocus, defaultView, hasFocus, readSelection, readView, registerLink, toggleFocus, viewParams, writeView } from '../src/pages/Procurement/procurementDashboardModel.js'

const roundTrip = view => readView(`?${writeView(view, 2026)}`, 2026)

test('the default view leaves the address clean and every other view survives a refresh', () => {
  assert.equal(writeView(defaultView(2026), 2026).toString(), '')
  for (const change of [
    { period_start: '', period_end: '' }, { period_start: '2025-01-01', period_end: '2025-12-31' }, { period_start: '2026-03-01', period_end: '' }, { period_start: '', period_end: '2026-06-30' },
    { scope: 'project', project: 'p1' }, { scope: 'department', department: 'Civil & Piping' }, { month: '2026-02', supplier: 's1', po_status: 'draft' },
  ]) { const view = { ...defaultView(2026), ...change }; assert.deepEqual(roundTrip(view), view) }
})

test('choosing the same chart item twice clears it and other choices stay', () => {
  const first = toggleFocus(toggleFocus(defaultView(2026), 'month', '2026-02'), 'supplier', 's1')
  assert.deepEqual([first.month, first.supplier, hasFocus(first)], ['2026-02', 's1', true])
  assert.deepEqual([toggleFocus(first, 'month', '2026-02').month, toggleFocus(first, 'month', '2026-02').supplier], ['', 's1'])
  assert.equal(hasFocus(clearFocus(first)), false)
})

test('a register link carries the whole view and only its own register accepts it', () => {
  const view = { ...defaultView(2026), month: '2026-02' }, link = registerLink('approved_requisitions', view)
  assert.ok(link.startsWith('/procurement/requisitions?'))
  const search = link.slice(link.indexOf('?'))
  assert.deepEqual(readSelection(search, 'requisitions'), { set: 'approved_requisitions', ...viewParams(view) })
  assert.equal(readSelection(search, 'orders'), null)
  assert.equal(readSelection('?status=draft', 'orders'), null)
  assert.equal(readSelection('?dashboard=unknown', 'orders'), null)
  assert.equal(registerLink('pending_inspections', view), null)
})

test('action ages read plainly', () => {
  assert.equal(actionAge({ overdue: true, due_date: '2026-01-01', age_days: 1 }), '1 day overdue')
  assert.equal(actionAge({ due_date: '2026-01-05', age_days: 0 }), 'Due 5 Jan')
  assert.equal(actionAge({ due_date: null, age_days: 48 }), '48 days old')
  assert.equal(actionAge({ due_date: null, age_days: null }), 'No due date')
})
