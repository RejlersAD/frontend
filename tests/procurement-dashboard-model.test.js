import test from 'node:test'
import assert from 'node:assert/strict'
import { actionAge, clearFocus, defaultView, hasFocus, readSelection, readView, registerLink, toggleFocus, viewParams, writeView } from '../src/pages/Procurement/procurementDashboardModel.js'
import { chartMonth, overviewRows, valueRows } from '../src/pages/Procurement/purchaseOrderAnalysisModel.js'

const roundTrip = view => readView(`?${writeView(view, 2026)}`, 2026)

test('the default view leaves the address clean and every other view survives a refresh', () => {
  assert.equal(writeView(defaultView(2026), 2026).toString(), '')
  for (const change of [
    { period_start: '', period_end: '' }, { period_start: '2025-01-01', period_end: '2025-12-31' }, { period_start: '2026-03-01', period_end: '' }, { period_start: '', period_end: '2026-06-30' },
    { scope: 'project', project: 'p1' }, { scope: 'department', department: 'Civil & Piping' }, { month: '2026-02', supplier: 's1', po_status: 'draft' }, { day: '2026-02-10', icv: '25-50' },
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

test('issued orders are counted per day, month and year without inventing figures', () => {
  const row = (key, bucket, count, total) => ({ [key]: bucket, amount: '10', order_count: count, cumulative_amount: total })
  const report = { as_of_date: '2026-03-05', issued_periods: { current: { day: '2026-03-05', month: '2026-03', year: '2026' }, days: [row('day', '2026-01-31', 1, '10'), row('day', '2026-02-02', 2, '20'), row('day', '2026-02-04', 1, null)], years: [row('year', '2025', 4, '10'), row('year', '2026', 4, '20')] }, spend_trend: { months: [row('month', '2026-02', 3, '20')] } }
  const view = defaultView(2026), days = overviewRows(report, 'day', view)
  assert.equal(days.length, 28)
  assert.deepEqual(days.slice(0, 5).map(item => [item.order_count, item.cumulative_amount]), [[0, '10'], [2, '20'], [0, '20'], [1, null], [0, null]])
  assert.equal(chartMonth(report, { ...view, month: '2026-01' }), '2026-01')
})

test('chosen projects narrow the list, and a choice that disappears never hides everything', () => {
  const row = (id, project, amount) => ({ project_id: id, project, name: project, amount })
  const report = { order_analysis: { projects: [row('b', 'P10', '5'), row('a', 'P2', '3'), row(null, 'No project linked', '1')] }, issued_periods: { projects: { month: [row('a', 'P2', '3')], day: [], year: [row('c', 'P3', '9')] } } }
  assert.deepEqual(valueRows(report, 'project', '', []).options.map(option => option.label), ['P2', 'P3', 'P10', 'No project linked'])
  assert.deepEqual(valueRows(report, 'project', '', ['a', 'none']).rows.map(item => item.project), ['P2', 'No project linked'])
  assert.deepEqual([valueRows(report, 'project', 'month', ['b']).rows.length, valueRows(report, 'project', 'month', ['b']).total], [0, 1])
  assert.equal(valueRows(report, 'project', '', ['gone']).rows.length, 3)
  const services = { order_analysis: { services: [{ service_id: null, service: 'None recorded', amount: '2' }, { service_id: 'scan', service: 'Scan', amount: '1' }] } }
  assert.deepEqual(valueRows(services, 'service', '', ['none']).rows.map(item => item.label), ['None recorded'])
  assert.deepEqual(valueRows({}, 'project', 'day', []), { rows: [], total: 0, active: [], options: [] })
})
