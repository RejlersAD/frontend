import assert from 'node:assert/strict'
import test from 'node:test'
import { awaitsArrival, buildEmployeeJourney, inScope, isUpcoming, journeyActions, journeyState, otherRegistrations, withJourney } from '../src/pages/HR/employeeJourneyData.js'

const hire = (id, extra = {}) => ({ id, reference: `CAN-000${id}`, name: `Person ${id}`, position: 'Engineer', status: 'Selected', stage: 'ready', joining_date: null, next_step: 'Create the employee record', next_action: 'create', attention: true, in_forms: false, employee: null, onboarding: null, ...extra })
const form = (candidate, extra = {}) => ({ candidate, reference: `CAN-000${candidate}`, name: `Person ${candidate}`, email: `p${candidate}@example.test`, position: 'Engineer', department: 'Process', state: 'submitted', submitted_at: '2026-12-22T08:00:00Z', can_convert: false, also_registered: [], ...extra })
const hired = (id, caseId, extra = {}) => hire(id, { status: 'Hired', stage: 'onboarding', next_step: 'Finish the onboarding tasks', next_action: 'onboarding', attention: false, employee: { user_id: 20 + id, number: `RAD-${id}` }, onboarding: { id: caseId, status: 'initiated', tasks: 4, done: 1, overdue: 0 }, ...extra })
const kase = (id, status = 'initiated', extra = {}) => ({ id, status, employee_name: `Case ${id}`, employee_email: `case${id}@example.test`, ...extra })
const ids = journey => journey.early.map(record => record.id)
const actions = record => journeyActions(record).map(item => item.id)

test('each source gives its own stage', () => {
  const { early } = buildEmployeeJourney({ hires: [hire(1), hire(5, { status: 'Joined', stage: 'joined' })], forms: [form(2)] })
  assert.deepEqual(early.map(record => [record.id, record.stage]), [[1, 'new_hire'], [5, 'joined'], [2, 'form']])
})

test('a new hire with a submitted form appears once, at the form stage', () => {
  const { early } = buildEmployeeJourney({ hires: [hire(1, { in_forms: true, next_action: 'form' })], forms: [form(1)] })
  assert.equal(early.length, 1)
  assert.equal(early[0].stage, 'form')
  assert.equal(early[0].hire.id, 1)
})

test('a new hire with an onboarding case is shown only by that case, matched by case ID', () => {
  const journey = buildEmployeeJourney({ cases: [kase(9)], hires: [hired(1, 9)], forms: [form(1)] })
  assert.deepEqual(journey.early, [])
  const record = withJourney({ ...kase(9), workflow: 'onboarding' }, journey.byCase)
  assert.equal(record.hire.id, 1)
  assert.equal(record.employee_name, 'Case 9')
  const exit = { ...kase(9), workflow: 'offboarding' }
  assert.equal(withJourney(exit, journey.byCase), exit)
})

test('a cancelled or missing case keeps the person visible with their next step', () => {
  for (const cases of [[kase(9, 'cancelled')], []]) {
    const { early } = buildEmployeeJourney({ cases, hires: [hired(1, 9)] })
    assert.deepEqual([early[0].id, early[0].stage, actions(early[0])], [1, 'new_hire', ['onboarding']])
  }
})

test('people without an email, or with the same name, are never joined', () => {
  const cases = [kase(9, 'initiated', { employee_email: '', employee_name: 'Same Name' })]
  const hires = [hire(1, { name: 'Same Name' }), hire(2, { name: 'Same Name' })]
  const forms = [form(3, { name: 'Same Name', email: '' }), form(4, { name: 'Same Name', email: '' })]
  assert.deepEqual(ids(buildEmployeeJourney({ cases, hires, forms })), [1, 2, 3, 4])
})

test('two registrations with the same email become one row that keeps both next steps', () => {
  const { early } = buildEmployeeJourney({ hires: [hire(3)], forms: [form(7, { also_registered: ['CAN-0003', 'CAN-0008'] })] })
  assert.deepEqual(ids({ early }), [7])
  assert.deepEqual(early[0].linked.map(record => [record.id, actions(record)]), [[3, ['create']]])
  assert.deepEqual(otherRegistrations(early[0]), ['CAN-0008'])
})

test('an email already in onboarding joins the active case, ignoring letter case', () => {
  const journey = buildEmployeeJourney({ cases: [kase(9, 'training', { employee_email: 'P7@Example.test' })], forms: [form(7)] })
  assert.deepEqual(journey.early, [])
  const record = withJourney({ ...kase(9), workflow: 'onboarding' }, journey.byCase)
  assert.deepEqual([record.linked[0].id, record.attention], [7, true])
})

test('a returning employee with a finished case still shows the new form', () => {
  const cases = [kase(9, 'completed', { employee_email: 'p7@example.test' })]
  assert.deepEqual(ids(buildEmployeeJourney({ cases, forms: [form(7)] })), [7])
})

test('every form and hire action is kept', () => {
  const only = (hires, forms) => buildEmployeeJourney({ hires, forms }).early[0]
  assert.deepEqual(actions(only([], [form(1)])), ['form'])
  assert.equal(journeyActions(only([], [form(1)]))[0].label, 'Review form')
  assert.equal(journeyActions(only([], [form(1, { state: 'correction_requested' })]))[0].label, 'View form')
  assert.deepEqual(actions(only([], [form(1, { state: 'verified', can_convert: true })])), ['form', 'create'])
  assert.deepEqual(actions(only([hire(1, { in_forms: true, next_action: 'candidate' })], [form(1, { state: 'verified' })])), ['form', 'candidate'])
  for (const next_action of ['create', 'candidate', 'joining', 'onboarding']) assert.deepEqual(actions(only([hire(1, { next_action })], [])), [next_action])
  // The forms list is down: the hire still leads to the form.
  assert.deepEqual(actions(only([hire(1, { in_forms: true, next_action: 'form' })], [])), ['form'])
})

test('a finished checklist stays open work until the person has joined', () => {
  const at = extra => withJourney({ ...kase(9, 'completed'), workflow: 'onboarding' }, buildEmployeeJourney({ cases: [kase(9, 'completed')], hires: [hired(1, 9, extra)] }).byCase)
  const due = at({ next_action: 'joining', next_step: 'Confirm they arrived', attention: true })
  assert.deepEqual([awaitsArrival(due), due.attention, actions(due)], [true, true, ['joining']])
  assert.equal(awaitsArrival(at({ stage: 'joined' })), false)
  assert.equal(awaitsArrival({ ...kase(9, 'completed'), workflow: 'onboarding' }), false)
})

test('state text, scope and upcoming dates', () => {
  const record = buildEmployeeJourney({ hires: [hire(1, { in_forms: true, next_step: 'Record the answer to the offer', next_action: 'candidate' })], forms: [form(1, { state: 'verified' })] }).early[0]
  assert.deepEqual([journeyState(record).label, journeyState(record).next], ['Verified', 'Record the answer to the offer'])
  assert.equal(inScope(record, { entity: 'all', department: 'Process' }), true)
  assert.equal(inScope(record, { entity: 'RAD', department: 'all' }), false)
  const now = new Date(2026, 11, 24)
  assert.deepEqual(['2026-12-23', '2026-12-24', '2027-01-23', '2027-01-24', null].map(date => isUpcoming(date, '30', now)), [false, true, true, false, false])
  assert.equal(isUpcoming('2028-01-01', 'all', now), true)
})
