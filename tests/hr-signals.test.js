import test from 'node:test'
import assert from 'node:assert/strict'
import { daysUntil, hiringBottleneck, relativeDay } from '../src/pages/HR/hrSignals.js'

const now = new Date(2026, 8, 24, 14) // Thursday afternoon
const hire = (id, extra) => ({ id, name: `Person ${id}`, stage: 'ready', next_action: 'create', attention: true, joining_date: null, ...extra })

test('days are counted by calendar date and worded plainly', () => {
  assert.deepEqual(['2026-09-24', '2026-09-25', '2026-09-23', null, 'not a date'].map(value => daysUntil(value, now)), [0, 1, -1, null, null])
  assert.deepEqual([0, 1, -1, 5, -5, null].map(relativeDay), ['today', 'tomorrow', 'yesterday', 'in 5 days', '5 days ago', ''])
})

test('the bottleneck is the one stage with most people waiting for HR', () => {
  assert.deepEqual(hiringBottleneck([hire(1), hire(2), hire(3, { stage: 'offer' })]), { stage: 'ready', count: 2 })
  assert.equal(hiringBottleneck([hire(1), hire(2, { stage: 'offer' })]), null)
  assert.equal(hiringBottleneck([]), null)
})
