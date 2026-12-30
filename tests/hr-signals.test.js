import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSignals, hiringBottleneck, relativeDay, signalSummary } from '../src/pages/HR/hrSignals.js'

const now = new Date(2026, 8, 24, 14) // Thursday afternoon
const find = (signals, id) => signals.find(signal => signal.id === id)
const hire = (id, extra) => ({ id, name: `Person ${id}`, stage: 'ready', next_action: 'create', attention: true, joining_date: null, ...extra })

test('nothing loaded or nothing waiting gives no signals', () => {
  for (const input of [{ now }, { now, hiring: { rows: [], alerts: {} }, lifecycleRequests: [], pending: { pendingLeaveCount: 0 }, attendance: { late: null, notCheckedIn: null } }]) assert.deepEqual(buildSignals(input), [])
  assert.equal(signalSummary([]), '')
})

test('urgent items come first and the summary names the first one', () => {
  const signals = buildSignals({
    now, hiring: { rows: [hire(1)], alerts: { arrival: 2 } }, pending: { pendingOvertimeCount: 1, pendingOvertime: [], pendingAlertsCount: 3 },
    lifecycleRequests: [{ request_type: 'Offboarding', request_id: 9, employee_name: 'Leaver', effective_date: '2026-09-24' }],
  })
  assert.deepEqual(signals.map(signal => [signal.id, signal.level]), [['arrivals', 'now'], ['offboarding', 'now'], ['overtime', 'soon'], ['ready', 'soon'], ['payroll-alerts', 'watch']])
  assert.equal(signalSummary(signals), '2 items to do now. Start with: confirm 2 arrivals.')
  assert.equal(find(signals, 'offboarding').route, '/hr/onboarding?tab=offboarding&record_id=9')
  assert.equal(find(signals, 'overtime').route, '/hr/leave?view=encashment&ot_status=pending')
})

test('dates decide the level', () => {
  const level = (id, input) => find(buildSignals({ now, ...input }), id).level
  const leave = start => ({ pending: { pendingLeaveCount: 1, pendingLeave: [{ id: 4, start_date: start }] } })
  assert.equal(level('leave', leave('2026-09-27')), 'now')
  assert.equal(level('leave', leave('2026-09-28')), 'soon')
  assert.equal(level('ready', { hiring: { rows: [hire(1, { joining_date: '2026-10-01' })] } }), 'now')
  assert.equal(level('ready', { hiring: { rows: [hire(1, { joining_date: '2026-10-02' })] } }), 'soon')
  const exit = date => ({ lifecycleRequests: [{ request_type: 'Offboarding', effective_date: date }] })
  assert.equal(level('offboarding', exit('2026-10-01')), 'soon')
  assert.equal(level('offboarding', exit('2026-10-02')), 'watch')
  assert.equal(level('offboarding', exit(null)), 'watch')
  assert.deepEqual([0, 1, -1, 5, -5, null].map(relativeDay), ['today', 'tomorrow', 'yesterday', 'in 5 days', '5 days ago', ''])
})

test('attendance stays quiet in the morning, at weekends and without enough history', () => {
  const pattern = [100, 102, 98, 60].map((present, index) => ({ date: `2026-09-${21 + index}`, present }))
  const ids = (at, extra = {}) => buildSignals({ now: at, attendance: { notCheckedIn: 40, pattern, ...extra } }).map(signal => signal.id)
  assert.deepEqual(ids(now), ['low', 'missing'])
  assert.deepEqual(ids(new Date(2026, 8, 24, 9)), [])
  assert.deepEqual(ids(new Date(2026, 8, 26, 14)), [])
  assert.deepEqual(ids(now, { pattern: pattern.slice(1) }), ['missing'])
})

test('a department is named only when it clearly has the most late arrivals', () => {
  const late = departments => find(buildSignals({ now, attendance: { late: departments.length, dailyRows: departments.map(department => ({ department, is_late: true })) } }), 'late').reason
  assert.equal(late(['A', 'A', 'B']), 'A has the most (2).')
  assert.equal(late(['A', 'A', 'B', 'B']), 'No single department stands out.')
})

test('the bottleneck is the one stage with most people waiting for HR', () => {
  assert.deepEqual(hiringBottleneck([hire(1), hire(2), hire(3, { stage: 'offer' })]), { stage: 'ready', count: 2 })
  assert.equal(hiringBottleneck([hire(1), hire(2, { stage: 'offer' })]), null)
  assert.equal(hiringBottleneck([]), null)
})
