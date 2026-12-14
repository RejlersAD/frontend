import { convertToAed } from '../../config/procurement.config.js';

const number = value => value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);
const code = value => String(value || 'AED').trim().toUpperCase();

/**
 * The PR budget is always in AED, whatever the PR or PO currency.
 * price_remarks_data.budget_in_aed holds a budget known to be AED. A record
 * saved before this rule can still hold a budget in its PR currency: it is
 * reported as needsAed, never converted or relabelled, until someone enters the
 * AED amount. The backend (requisition_budget.py) follows the same rule.
 */
export function recommendationBudget(record) {
  const metadata = record?.price_remarks_data || {};
  const aed = number(metadata.budget_in_aed);
  const amount = aed ?? number(record?.estimated_budget);
  const currency = aed !== null || amount === null ? 'AED'
    : code(metadata.budget_recorded_currency || record?.budget_currency || record?.currency);
  return { amount, currency, needsAed: currency !== 'AED' };
}

export function recommendationBudgetInAed(record) {
  const { amount, currency } = recommendationBudget(record);
  return convertToAed(amount, currency);
}

/** Pricing metadata once a budget has been entered in AED. */
export function withAedBudget(metadata, amount) {
  const next = { ...(metadata || {}), budget_in_aed: amount };
  delete next.budget_recorded_currency;
  return next;
}

/** Keep the budget's own currency when only the PR currency changes. */
export function withRecordedBudgetCurrency(record) {
  const { amount, currency, needsAed } = recommendationBudget(record);
  if (amount === null) return record.price_remarks_data || {};
  return needsAed
    ? { ...(record.price_remarks_data || {}), budget_recorded_currency: currency }
    : withAedBudget(record.price_remarks_data, String(amount));
}

/** A budget can stand in for a missing price only in the same currency. */
export function budgetAsPrice(record) {
  return recommendationBudget(record).currency === code(record?.currency) ? record?.estimated_budget : null;
}
