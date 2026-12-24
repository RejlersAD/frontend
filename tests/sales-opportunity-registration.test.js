import test from 'node:test'
import assert from 'node:assert/strict'
import { businessDate, emailSourcePath, initialProposalDeadline, openEmailSources, opportunityMoney, opportunityTotal, opportunityTotalState } from '../src/pages/Sales/salesOpportunityRegistration.js'
test('only open saved emails that can still become an opportunity are offered, newest first and once', () => {
  const rows = [
    { id: 'old', status: 'received', can_create_opportunity: true, received_at: '2026-10-01T08:00:00Z' },
    { id: 'new', status: 'under_review', can_create_opportunity: true, received_at: '2026-10-02T08:00:00Z' },
    { id: 'new', status: 'under_review', can_create_opportunity: true, received_at: '2026-10-02T08:00:00Z' },
    { id: 'converted', status: 'received', can_create_opportunity: true, opportunity: 'deal-1' },
    { id: 'rejected', status: 'rejected', can_create_opportunity: true },
    { id: 'no-access', status: 'received', can_create_opportunity: false },
    null,
  ]
  assert.deepEqual(openEmailSources(rows).map(row => row.id), ['new', 'old'])
  assert.deepEqual(openEmailSources(undefined), [])
  assert.equal(emailSourcePath('a b/c'), '/sales/email-intake?view=imported&email=a+b%2Fc')
})
test('opening dates follow Dubai midnight and invalid source dates remain unknown', () => {
  assert.equal(businessDate('2026-09-29T22:30:00Z'), '2026-09-30')
  assert.equal(businessDate('invalid'), '')
})

test('review classification cannot turn a source EOI response date into a proposal deadline', () => {
  assert.equal(initialProposalDeadline({ request_type_code: 'EOI', due_date: '2026-10-10' }, 'tender_opportunity'), '')
  assert.equal(initialProposalDeadline({ classification: { code: 'eoi' }, deadline_date: '2026-10-10' }, 'rfq'), '')
  assert.equal(initialProposalDeadline({ request_type_code: 'RFT', due_date: '2026-10-10' }, 'tender_opportunity'), '2026-10-10')
})
test('partial and mixed-currency totals cannot appear complete, while explicit zero remains known', () => {
  const read = row => row.value
  assert.match(opportunityTotal([{ value: '100', currency: 'AED' }, { value: null, currency: 'AED' }], read), /Incomplete/)
  assert.equal(opportunityTotal([{ value: null, currency: '' }], read), 'Not provided')
  assert.equal(opportunityTotal([{ value: '100', currency: 'AED' }, { value: '10', currency: '' }], read), 'Currency totals unavailable')
  assert.equal(opportunityTotal([{ value: '100', currency: 'AED' }, { value: '10', currency: 'OMR' }], read), 'Currency totals unavailable')
  assert.match(opportunityTotal([{ value: '0', currency: 'AED' }], read), /0/)
  assert.equal(opportunityTotal([{ value: '0', currency: 'AED' }], read).includes('Not provided'), false)
})
test('dashboard totals say why there is no figure instead of "Not provided"', () => {
  const read = row => row.value
  assert.deepEqual(opportunityTotalState([], read), { state: 'empty', value: '—', count: 0, unpriced: 0 })
  const unpriced = opportunityTotalState([{ value: null, currency: 'AED' }, { value: '', currency: 'AED' }], read)
  assert.deepEqual([unpriced.state, unpriced.value, unpriced.unpriced, unpriced.count], ['unpriced', 'Unpriced', 2, 2])
  const partial = opportunityTotalState([{ value: '100', currency: 'AED' }, { value: null, currency: 'AED' }], read)
  assert.equal(partial.state, 'priced')
  assert.match(partial.value, /100/)
  assert.equal(partial.unpriced, 1)
  assert.equal(opportunityTotalState([{ value: '100', currency: 'AED' }, { value: '10', currency: 'OMR' }], read).value, 'Mixed currencies')
  assert.equal(opportunityTotalState([{ value: '100', currency: '' }], read).value, 'Currency not set')
  const zero = opportunityTotalState([{ value: '0', currency: 'AED' }], read)
  assert.equal(zero.state, 'priced')
  assert.match(zero.value, /AED\s?0/)
  const large = opportunityTotalState([{ value: '1250000', currency: 'AED' }], read)
  assert.match(large.value, /1,250,000/)
  assert.match(large.short, /1\.25M/)
  assert.equal(opportunityTotalState([], read).short, undefined)
})
test('unknown amounts and malformed currencies remain readable without invented zero or currency', () => {
  assert.equal(opportunityMoney(null, 'AED'), 'Not provided')
  assert.match(opportunityMoney('100', ''), /currency not provided/)
  assert.match(opportunityMoney('100', 'not-a-currency'), /currency not verified/)
})
