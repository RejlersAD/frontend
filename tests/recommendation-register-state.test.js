import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRegisterRecords, normalizeRegisterRecord, registerMetrics } from '../src/pages/Procurement/procurementRegisterModel.js';
import { REGISTER_STATES, registerStateRecords } from './fixtures/recommendation-register-states.js';

const now = new Date('2026-09-15T12:00:00Z');
const records = registerStateRecords().map(raw => normalizeRegisterRecord(raw, 'purchaseRequisitions', '7', now));

REGISTER_STATES.forEach(([name, , label, showAge, owner, next, nextDetail, action], index) => {
  test(`register wording: ${name}`, () => {
    const record = records[index], state = record.registerState;
    assert.deepEqual(
      [record.statusLabel, state.showAge, record.currentOwner, record.nextStep, state.nextDetail, state.action],
      [label, showAge, owner, next, nextDetail, action],
    );
  });
});

test('wording never changes the stored status, filters or counts', () => {
  assert.deepEqual(records.map(record => record.status), REGISTER_STATES.map(([, values]) => values.status));
  const count = status => filterRegisterRecords(records, { status }, '7', now).length;
  assert.equal(count('converted'), REGISTER_STATES.filter(([, values]) => values.status === 'converted').length);
  assert.equal(count('approved'), REGISTER_STATES.filter(([, values]) => values.status === 'approved').length);
  for (const metric of registerMetrics(records, 'purchaseRequisitions')) assert.equal(metric.value, count(metric.filter));
  assert.equal(filterRegisterRecords(records, { search: 'PR Completed' }, '7', now).length, records.filter(record => record.currentOwner === 'PR Completed').length);
});

test('an unusable record still gets a sensible value in every column', () => {
  for (const status of ['', null, 'draft', 'submitted', 'in_review', 'approved', 'rejected', 'cancelled', 'converted', 'under_review']) {
    for (const approval_workflow_config of [undefined, null, 'bad', [null, 'bad'], [{}]]) {
      const record = normalizeRegisterRecord({ id: 'x', status, approval_workflow_config, price_remarks_data: null }, 'purchaseRequisitions', '7', now);
      for (const value of [record.statusLabel, record.currentOwner, record.nextStep]) assert.ok(value && !/undefined|null/.test(value), `${status}: ${value}`);
      assert.notEqual(record.currentOwner, 'PR Completed');
    }
  }
});
