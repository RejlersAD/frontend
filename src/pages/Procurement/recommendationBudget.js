import { convertToAed } from '../../config/procurement.config.js';

const number = value => value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);

/**
 * The budget and the currency it was recorded in.
 * Signed PDF and Excel imports record an AED budget in the pricing metadata;
 * a budget typed on the form is in the PR currency. The Word export
 * (requisition_word_export.py) follows the same order.
 */
export function recommendationBudget(record = {}) {
  const imported = number(record?.price_remarks_data?.budget_in_aed);
  if (imported !== null) return { amount: imported, currency: 'AED', importedAed: true };
  return { amount: number(record?.estimated_budget), currency: record?.currency || 'AED', importedAed: false };
}

export function recommendationBudgetInAed(record) {
  const { amount, currency } = recommendationBudget(record);
  return convertToAed(amount, currency);
}

/** Pricing metadata once a budget has been typed in the PR currency. */
export function withoutImportedBudget(metadata) {
  const next = { ...(metadata || {}) };
  delete next.budget_in_aed;
  return next;
}
