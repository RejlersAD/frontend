import assert from 'node:assert/strict';
import test from 'node:test';
import { approvalDetails } from '../src/components/approvals/approvalQueue.js';
import { budgetAsPrice, recommendationBudget, recommendationBudgetInAed, withAedBudget, withRecordedBudgetCurrency } from '../src/pages/Procurement/recommendationBudget.js';

test('an entered budget is AED whatever the PR currency', () => {
  for (const currency of ['AED', 'USD', 'EUR', 'GBP', 'SAR', 'INR']) {
    const record = { estimated_budget: '65000.00', currency, price_remarks_data: withAedBudget({ payment_terms: 'Net 30' }, '65000.00') };
    assert.deepEqual(recommendationBudget(record), { amount: 65000, currency: 'AED', needsAed: false });
    assert.equal(recommendationBudgetInAed(record), 65000, currency);
    assert.equal(record.price_remarks_data.payment_terms, 'Net 30');
  }
});

test('an older budget keeps its own currency until AED is entered', () => {
  const old = { estimated_budget: '65000.00', currency: 'USD', price_remarks_data: {} };
  assert.deepEqual(recommendationBudget(old), { amount: 65000, currency: 'USD', needsAed: true });
  // Changing the PR currency must not turn USD 65,000 into AED 65,000.
  const changed = { ...old, currency: 'AED', price_remarks_data: withRecordedBudgetCurrency(old) };
  assert.deepEqual(recommendationBudget(changed), { amount: 65000, currency: 'USD', needsAed: true });
  const confirmed = { ...changed, estimated_budget: '240000', price_remarks_data: withAedBudget(changed.price_remarks_data, '240000') };
  assert.deepEqual(recommendationBudget(confirmed), { amount: 240000, currency: 'AED', needsAed: false });
  assert.equal('budget_recorded_currency' in confirmed.price_remarks_data, false);
});

test('an AED budget stays AED when the PR currency changes', () => {
  const record = { estimated_budget: '100000.00', currency: 'AED' };
  const changed = { ...record, currency: 'USD', price_remarks_data: withRecordedBudgetCurrency(record) };
  assert.deepEqual(recommendationBudget(changed), { amount: 100000, currency: 'AED', needsAed: false });
});

test('missing budgets stay missing and zero stays zero', () => {
  assert.equal(recommendationBudget({ currency: 'USD', price_remarks_data: { budget_in_aed: '' } }).amount, null);
  assert.equal(recommendationBudgetInAed({ currency: 'USD' }), null);
  assert.equal(recommendationBudget({ estimated_budget: '0.00' }).amount, 0);
});

test('an AED budget never stands in for a foreign price', () => {
  const metadata = { budget_in_aed: '100000.00' };
  assert.equal(budgetAsPrice({ estimated_budget: '100000.00', currency: 'USD', price_remarks_data: metadata }), null);
  assert.equal(budgetAsPrice({ estimated_budget: '100000.00', currency: 'USD', budget_currency: 'AED' }), null);
  assert.equal(budgetAsPrice({ estimated_budget: '100000.00', currency: 'AED', price_remarks_data: metadata }), '100000.00');
  const pr = { _approvalType: 'procurement', currency: 'USD', estimated_budget: '100000.00', price_remarks_data: metadata };
  assert.equal(approvalDetails(pr).currency, 'AED');
  assert.equal(approvalDetails({ ...pr, total_price: '500.00' }).currency, 'USD');
});
