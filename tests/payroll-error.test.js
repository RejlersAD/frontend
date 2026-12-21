import test from 'node:test'
import assert from 'node:assert/strict'
import { payrollError } from '../src/utils/payrollError.js'

const failed = (status, data) => ({ message: `Request failed with status code ${status}`, response: { status, data } })

test('a refusal shows the reason the server gave', () => {
  assert.equal(payrollError(failed(409, { code: 'x', error: 'Reason' })), 'Reason')
  assert.equal(payrollError(failed(403, { detail: 'Not assigned.' })), 'Not assigned.')
  assert.equal(payrollError(failed(400, ['Select a month.'])), 'Select a month.')
  assert.equal(payrollError(failed(400, { amount: ['Enter a number.'] })), 'Enter a number.')
})

test('a person never sees a bare status code or an HTML page', () => {
  for (const [status, data] of [[403, undefined], [404, ''], [409, new Blob(['{}'])], [500, '<h1>Server Error</h1>'], [502, null], [418, {}]]) {
    const text = payrollError(failed(status, data))
    assert.ok(text && !/status code|<h1>/.test(text), `${status}: ${text}`)
  }
})

test('a network failure keeps its own message', () => {
  assert.equal(payrollError(new Error('Network Error')), 'Network Error')
})
