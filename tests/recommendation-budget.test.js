import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendationBudget, recommendationBudgetInAed, withoutImportedBudget } from '../src/pages/Procurement/recommendationBudget.js';

test('a typed budget keeps the PR currency and converts only for AED columns', () => {
  for (const [currency, aed] of [['AED', 65000], ['USD', 238712.5], ['EUR', 260000], ['GBP', 304200], ['SAR', 63654.5], ['INR', 2860]]) {
    const record = { estimated_budget: '65000.00', currency };
    assert.deepEqual(recommendationBudget(record), { amount: 65000, currency, importedAed: false });
    assert.equal(recommendationBudgetInAed(record), aed, currency);
  }
});

test('an imported AED budget is never relabelled or converted again', () => {
  const record = { estimated_budget: '850000.00', currency: 'USD', price_remarks_data: { budget_in_aed: '850000.00' } };
  assert.deepEqual(recommendationBudget(record), { amount: 850000, currency: 'AED', importedAed: true });
  assert.equal(recommendationBudgetInAed(record), 850000);
  assert.equal(recommendationBudget({ ...record, price_remarks_data: withoutImportedBudget(record.price_remarks_data) }).currency, 'USD');
});

test('missing budgets stay missing and zero stays zero', () => {
  assert.equal(recommendationBudget({ currency: 'USD', price_remarks_data: { budget_in_aed: '' } }).amount, null);
  assert.equal(recommendationBudgetInAed({ currency: 'USD' }), null);
  assert.equal(recommendationBudget({ estimated_budget: '0.00' }).amount, 0);
});
