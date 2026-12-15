/**
 * Wording for "Status & age", "Current owner" and "Next step" in the Recommendation register.
 *
 * Presentation only. The stored status is never changed here, and the actions returned are
 * suggestions: the page shows one only when its existing permission check allows it, and the
 * server still makes every decision.
 *
 * "PR Completed" means every recorded approval is settled or historical, nothing has been sent
 * back for approval, and either the purchase order is linked or no purchase order is needed.
 */
const APPROVED = new Set(['approved', 'complete', 'completed']);
const REJECTED = new Set(['rejected', 'not_approved', 'declined']);
const PENDING = new Set(['pending', 'in_review', 'under_review']);
const FIELD_NAMES = {
  'Purchase description': 'description', Requester: 'requester', 'Project or department': 'project',
  Supplier: 'supplier', 'Positive recommendation value': 'value', 'Verified currency': 'currency',
  'Company PR number': 'PR number', 'Approval workflow': 'approval route', 'Assigned approvers': 'approvers',
};
const CHECK_NAMES = {
  description: 'description', supplier: 'supplier', value: 'price', approvals: 'approvals', number: 'PR number',
};
export const PR_COMPLETED = 'PR Completed';
export const PROCUREMENT_TEAM = 'Procurement team';

const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
const list = names => names.length < 2 ? names.join('')
  : names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const detail = (...parts) => parts.filter(Boolean).join(' · ');
const isAssigned = step => Boolean(text(step.raw.user_id) || text(step.raw.approver_id) || text(step.raw.user_email) || text(step.raw.approver_email));
const unique = values => [...new Set(values.filter(Boolean))];

function approvalEvidence(steps, raw) {
  if (steps.some(step => REJECTED.has(step.status))) return 'rejected';
  if (steps.length) return steps.every(step => APPROVED.has(step.status)) ? 'complete' : 'incomplete';
  // Imported records can carry the approval on the signed document instead of as stages.
  const metadata = raw.price_remarks_data || {};
  return raw.approved_at || raw.approved_by || metadata.signed_document_verification?.signed_off === true
    || metadata.po_link_previous_status === 'approved' ? 'complete' : 'incomplete';
}

function reviewState(r, steps, active) {
  const { raw } = r;
  const linked = r.linkedPoId ? `PO ${text(raw.linked_po_number) || r.poReference || ''} already linked`.replace('  ', ' ') : '';
  const base = { statusLabel: r.statusLabel, tone: r.tone, showAge: true };
  if (!steps.length) return { ...base, key: 'review_no_route', currentOwner: PROCUREMENT_TEAM, nextStep: 'Choose the approvers', nextDetail: 'No approval route is recorded', attention: true, action: 'approvers' };
  const blocked = !active.length || raw.current_approval === null
    || steps.some(step => REJECTED.has(step.status) || step.raw.signature_review_required === true);
  if (blocked) return { ...base, key: 'review_blocked', currentOwner: PROCUREMENT_TEAM, nextStep: 'Correct the approval record', nextDetail: 'No one can approve until it is corrected', attention: true, action: 'open' };
  const assigned = active.filter(isAssigned);
  if (!assigned.length) return { ...base, key: 'review_unassigned', currentOwner: 'Approver not assigned', nextStep: `Assign an approver for ${active[0].label}`, nextDetail: detail(PROCUREMENT_TEAM, linked), attention: true, action: 'assign' };
  const laterLevels = new Set(steps.filter(step => PENDING.has(step.status) && !step.active).map(step => step.level)).size;
  const names = unique(assigned.map(step => step.assignee)).join(', ');
  return {
    ...base, key: 'review', currentOwner: active.length > assigned.length ? `${names}, approver not assigned` : names,
    nextStep: active.length === 1 ? `Approve or reject: ${active[0].label}` : `Approve or reject: ${active.length} approvals at this level`,
    nextDetail: detail(names, laterLevels ? `then ${laterLevels} more ${laterLevels === 1 ? 'level' : 'levels'}` : 'final approval', linked),
    attention: r.reviewOverdue, action: 'review',
  };
}

function approvedState(r, steps, evidence) {
  const { raw, status } = r;
  const base = evidence === 'complete' ? { statusLabel: 'Approved', tone: 'green', showAge: false }
    : evidence === 'rejected' ? { statusLabel: 'Approval rejected', tone: 'red', showAge: false }
      : { statusLabel: 'Approval not fully recorded', tone: 'amber', showAge: false };
  const number = text(raw.linked_po_number) || r.poReference;
  if (evidence === 'rejected') return { ...base, key: 'approval_rejected', currentOwner: PROCUREMENT_TEAM, nextStep: 'Resolve the rejected approval', nextDetail: number && `PO ${number}`, attention: true, action: 'open' };
  // A live "approved" PR with an open stage cannot convert; a converted one is history.
  if (evidence === 'incomplete' && status === 'approved' && steps.length) {
    const open = steps.filter(step => !APPROVED.has(step.status));
    return { ...base, key: 'approved_open_stage', currentOwner: PROCUREMENT_TEAM, nextStep: 'Check the unfinished approval', nextDetail: list(unique(open.map(step => step.label))), attention: true, action: 'open' };
  }
  if (r.linkedPoId) return {
    ...base, key: 'completed', currentOwner: PR_COMPLETED, nextStep: 'Continue with the purchase order',
    nextDetail: number || 'Purchase order linked', poLink: true, attention: false, action: null,
  };
  if (r.poReference) return { ...base, key: 'link_po', currentOwner: PROCUREMENT_TEAM, nextStep: `Link PO ${r.poReference}`, nextDetail: 'The number is recorded but the order is not linked', attention: true, action: 'link' };
  if (status === 'converted') return { ...base, key: 'converted_no_po', currentOwner: PROCUREMENT_TEAM, nextStep: 'Find and link the purchase order', nextDetail: 'Marked as converted, but no PO number is recorded', attention: true, action: 'link' };
  if (!r.poApplicable) return { ...base, key: 'completed_no_po', currentOwner: PR_COMPLETED, nextStep: 'No further action', nextDetail: 'No purchase order is needed', attention: false, action: null };
  if (r.readyForPO) return { ...base, key: 'ready_for_po', currentOwner: PROCUREMENT_TEAM, nextStep: 'Create purchase order', nextDetail: PROCUREMENT_TEAM, attention: false, action: 'convert' };
  const checks = r.readiness.filter(check => CHECK_NAMES[check.key] && check.ready !== true);
  const failed = checks.filter(check => check.ready === false);
  // Unknown is not failed: the server can still match the supplier while creating the order.
  return failed.length
    ? { ...base, key: 'fix_before_po', currentOwner: PROCUREMENT_TEAM, nextStep: `Correct ${list(failed.map(check => CHECK_NAMES[check.key]))}`, nextDetail: 'Then create the purchase order', attention: true, action: 'correct' }
    : { ...base, key: 'check_before_po', currentOwner: PROCUREMENT_TEAM, nextStep: `Confirm ${list(checks.map(check => CHECK_NAMES[check.key]))}`, nextDetail: 'Then create the purchase order', attention: true, action: 'check_convert' };
}

/** Every stored state, including incomplete and imported records, resolves to one entry. */
export function recommendationRegisterState(r) {
  const { raw, status, approvalSteps: steps } = r;
  const active = steps.filter(step => step.active && PENDING.has(step.status));
  const requester = r.requester === 'Not recorded' ? 'Requester not recorded' : r.requester;
  const base = { statusLabel: r.statusLabel, tone: r.tone, showAge: true };
  if (status === 'draft') return r.incompleteFields.length
    ? { ...base, key: 'draft_incomplete', currentOwner: requester, nextStep: `Add ${list(r.incompleteFields.map(field => FIELD_NAMES[field] || field.toLowerCase()))}`, nextDetail: 'Then submit for approval', attention: true, action: 'edit' }
    : { ...base, key: 'draft_ready', currentOwner: requester, nextStep: 'Submit for approval', nextDetail: requester, attention: r.staleDraft, action: 'submit' };
  if (r.isReview) return reviewState(r, steps, active);
  if (r.approvalRecovery) return {
    ...reviewState({ ...r, linkedPoId: null }, steps, active), key: 'approval_requested_again', statusLabel: 'Approval requested again', tone: 'amber',
    attention: true,
  };
  if (['approved', 'converted'].includes(status)) return approvedState(r, steps, approvalEvidence(steps, raw));
  if (status === 'rejected') {
    const step = steps.find(item => REJECTED.has(item.status));
    const by = text(step?.raw.rejected_by_name);
    const referral = raw.resolution_referral;
    const target = referral?.status === 'open' ? ({ moe: 'MoE', mop: 'MoP' })[text(referral.target).toLowerCase()] : '';
    return { ...base, key: target ? 'rejected_referred' : 'rejected', currentOwner: requester,
      nextStep: target ? `Agree the changes with ${target}` : 'Revise and resubmit',
      nextDetail: detail(by && `Rejected by ${by}`, target && 'then revise and resubmit'),
      reason: text(raw.rejection_reason), attention: true, action: 'revise' };
  }
  if (status === 'cancelled') {
    const by = text(raw.price_remarks_data?.cancellation?.cancelled_by_name);
    return { ...base, key: 'cancelled', currentOwner: 'No owner (cancelled)', nextStep: 'No further action', nextDetail: by && `Cancelled by ${by}`, attention: false, action: null };
  }
  return { ...base, key: 'unknown', currentOwner: PROCUREMENT_TEAM, nextStep: 'Check this record', nextDetail: 'Its status is not recognised', attention: true, action: 'open' };
}
