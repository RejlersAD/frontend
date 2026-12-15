// Made-up recommendations, one for every state the register can show.
const stage = (level, name, status, extra = {}) => ({ level, stage: `Level ${level}`, role: 'Approver', user_id: String(level + 70), user_name: name, status, ...extra })
const pending = () => [stage(1, 'Asha Rao', 'pending'), stage(2, 'Omar Nadir', 'pending')]
const approved = () => [stage(1, 'Asha Rao', 'approved'), stage(2, 'Omar Nadir', 'approved')]
const order = { linked_po_id: '101', linked_po_number: 'RAD-PRJ-PUR-0101_2026', po_number_reference: 'RAD-PRJ-PUR-0101_2026' }
const requested = { evidence_requested_at: '2026-09-10T09:00:00Z' }

/** [name, saved values, status label, shows days, current owner, next step, detail, action] */
export const REGISTER_STATES = [
  ['complete draft', { status: 'draft', approval_workflow_config: pending() }, 'Draft', true, 'Maya Hassan', 'Submit for approval', 'Maya Hassan', 'submit'],
  ['incomplete draft', { status: 'draft', approval_workflow_config: pending(), vendor: null, vendor_name: '', vendor_details: null, supplier_name: '', total_price: null }, 'Draft', true, 'Maya Hassan', 'Add supplier and value', 'Then submit for approval', 'edit'],
  ['first approval', { status: 'submitted', approval_workflow_config: pending() }, 'Submitted', true, 'Asha Rao', 'Approve or reject: Level 1', 'Asha Rao · then 1 more level', 'review'],
  ['last approval with a linked PO', { status: 'in_review', ...order, approval_workflow_config: [approved()[0], pending()[1]] }, 'Under review', true, 'Omar Nadir', 'Approve or reject: Level 2', 'Omar Nadir · final approval · PO RAD-PRJ-PUR-0101_2026 already linked', 'review'],
  ['overdue parallel approvals', { status: 'in_review', review_due_at: '2026-09-14T09:00:00Z', approval_workflow_config: [stage(1, 'Asha Rao', 'pending'), stage(1, 'Lena Berg', 'pending', { user_id: '90' })] }, 'Review overdue', true, 'Asha Rao, Lena Berg', 'Approve or reject: 2 approvals at this level', 'Asha Rao, Lena Berg · final approval', 'review'],
  ['approver missing', { status: 'submitted', can_reassign_approvers: true, approval_workflow_config: [stage(1, 'Assigned Employee', 'pending', { user_id: '' })] }, 'Submitted', true, 'Approver not assigned', 'Assign an approver for Level 1', 'Procurement team', 'assign'],
  ['no approval route', { status: 'submitted', approval_workflow_config: [] }, 'Submitted', true, 'Procurement team', 'Choose the approvers', 'No approval route is recorded', 'approvers'],
  ['approval blocked by the server', { status: 'in_review', current_approval: null, approval_workflow_config: pending() }, 'Under review', true, 'Procurement team', 'Correct the approval record', 'No one can approve until it is corrected', 'open'],
  ['rejected', { status: 'rejected', can_reopen: true, rejection_reason: 'Scope is not clear.', approval_workflow_config: [stage(1, 'Asha Rao', 'rejected', { rejected_by_name: 'Asha Rao' }), pending()[1]] }, 'Rejected', true, 'Maya Hassan', 'Revise and resubmit', 'Rejected by Asha Rao', 'revise'],
  ['rejected and referred', { status: 'rejected', can_reopen: true, resolution_referral: { target: 'mop', status: 'open' }, approval_workflow_config: [stage(1, 'Asha Rao', 'rejected', { rejected_by_name: 'Asha Rao' })] }, 'Rejected', true, 'Maya Hassan', 'Agree the changes with MoP', 'Rejected by Asha Rao · then revise and resubmit', 'revise'],
  ['approved and ready', { status: 'approved', approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Create purchase order', 'Procurement team', 'convert'],
  ['approved, supplier not confirmed', { status: 'approved', vendor: null, vendor_details: null, approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Confirm supplier', 'Then create the purchase order', 'check_convert'],
  ['approved, details wrong', { status: 'approved', total_price: '0', vendor_details: { id: 21, status: 'inactive' }, approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Correct supplier and price', 'Then create the purchase order', 'correct'],
  ['approved, PO number typed but not linked', { status: 'approved', po_number_reference: 'RAD-PRJ-PUR-0102_2026', approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Link PO RAD-PRJ-PUR-0102_2026', 'The number is recorded but the order is not linked', 'link'],
  ['approved, no PO needed', { status: 'approved', po_applicable: false, approval_workflow_config: approved() }, 'Approved', false, 'PR Completed', 'No further action', 'No purchase order is needed', null],
  ['approved, stage still open', { status: 'approved', approval_workflow_config: [approved()[0], pending()[1]] }, 'Approval not fully recorded', false, 'Procurement team', 'Check the unfinished approval', 'Level 2', 'open'],
  ['converted', { status: 'converted', ...order, approval_workflow_config: approved() }, 'Approved', false, 'PR Completed', 'Continue with the purchase order', 'RAD-PRJ-PUR-0101_2026', null],
  ['converted from a signed document', { status: 'converted', ...order, approval_workflow_config: [], price_remarks_data: { signed_document_verification: { signed_off: true } } }, 'Approved', false, 'PR Completed', 'Continue with the purchase order', 'RAD-PRJ-PUR-0101_2026', null],
  ['converted, old approvals missing', { status: 'converted', ...order, approval_workflow_config: pending() }, 'Approval not fully recorded', false, 'PR Completed', 'Continue with the purchase order', 'RAD-PRJ-PUR-0101_2026', null],
  ['converted, PO not linked', { status: 'converted', po_number_reference: 'RAD-PRJ-PUR-0103_2026', approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Link PO RAD-PRJ-PUR-0103_2026', 'The number is recorded but the order is not linked', 'link'],
  ['converted, no PO recorded', { status: 'converted', approval_workflow_config: approved() }, 'Approved', false, 'Procurement team', 'Find and link the purchase order', 'Marked as converted, but no PO number is recorded', 'link'],
  ['converted, approval requested again', { status: 'converted', ...order, approval_workflow_config: [approved()[0], stage(2, 'Omar Nadir', 'pending', requested)] }, 'Approval requested again', true, 'Omar Nadir', 'Approve or reject: Level 2', 'Omar Nadir · final approval', 'review'],
  ['converted, later rejected', { status: 'converted', ...order, approval_workflow_config: [approved()[0], stage(2, 'Omar Nadir', 'rejected')] }, 'Approval rejected', false, 'Procurement team', 'Resolve the rejected approval', 'PO RAD-PRJ-PUR-0101_2026', 'open'],
  ['cancelled', { status: 'cancelled', approval_workflow_config: pending(), price_remarks_data: { cancellation: { cancelled_by_name: 'Maya Hassan' } } }, 'Cancelled', true, 'No owner (cancelled)', 'No further action', 'Cancelled by Maya Hassan', null],
  ['unrecognised status', { status: 'legacy_value', approval_workflow_config: [] }, 'Unknown', true, 'Procurement team', 'Check this record', 'Its status is not recognised', 'open'],
]

const base = {
  issued_by: 7, requested_by: 7, requester_name: 'Maya Hassan', supplier_name: 'Atlas Industrial Supplies', vendor: 21,
  vendor_name: 'Atlas Industrial Supplies', vendor_details: { id: 21, name: 'Atlas Industrial Supplies', status: 'active' },
  enterprise_project_code: '5900985', enterprise_project_name: 'Engineering upgrade', description_reason: 'Made-up test record.',
  total_price: '128000', currency: 'AED', requisition_type: 'project', priority: 'normal', price_remarks_data: {}, attachments: [],
  selected_vendors: [], items: [], linked_po_id: null, linked_po_number: null, po_number_reference: '', po_applicable: true,
  review_due_at: null, approved_at: null, approved_by: null, updated_at: '2026-09-14T09:00:00Z', created_at: '2026-09-01T08:00:00Z',
}
export const registerStateRecords = () => REGISTER_STATES.map(([name, values], index) => ({
  ...base, id: `00000000-0000-4000-8000-${String(index + 301).padStart(12, '0')}`,
  pr_number: `RAD-PRJ-PR-${String(index + 301).padStart(4, '0')}_2026`, product_service: `Test: ${name}`, ...values,
}))
