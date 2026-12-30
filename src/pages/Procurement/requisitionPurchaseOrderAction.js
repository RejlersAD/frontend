import { normalizeRegisterRecord } from './procurementRegisterModel.js';

const LEGACY_APPROVED = new Set(['vp_approved', 'fully_approved']);

export function procurementOrderPermissions(profile) {
  const user = profile?.user || profile || {};
  const roles = profile?.roles || user.roles;
  const admin = Boolean(user.is_superuser
    || (Array.isArray(roles) && roles.some(role => ['super_admin', 'admin'].includes(role?.code))));
  const actions = (profile?.module_actions || user.module_actions)?.procurement_orders;
  const allowed = action => admin || Boolean(actions?.includes(action));
  return { create: allowed('create'), read: allowed('read') };
}

/**
 * What the form's "Create PO" button may do for this requisition.
 *
 * Same conditions as the Recommendation register. Presentation only: the server's
 * convert_to_po action still checks the approvals, supplier, value and numbering.
 */
export function requisitionPurchaseOrderAction(requisition, permissions) {
  const raw = requisition || {};
  const record = normalizeRegisterRecord(
    LEGACY_APPROVED.has(raw.status) ? { ...raw, status: 'approved' } : raw, 'requisitions',
  );
  if (record.linkedPoId) return permissions.read
    ? { kind: 'open', orderId: record.linkedPoId, message: `${raw.linked_po_number || 'A purchase order'} is already linked to this requisition.` }
    : null;
  if (!permissions.create) return null;
  const blocked = message => ({ kind: 'blocked', message });
  if (record.status === 'converted') return blocked('A PO is already recorded for this requisition. Link it from the requisitions list.');
  if (record.status === 'cancelled') return blocked('This requisition is cancelled.');
  if (!raw.id || record.status !== 'approved') return blocked('Create PO becomes available once this requisition is approved.');
  if (!record.poApplicable) return blocked('To create a PO, set "PO Applicable?" to Yes in Business justification.');
  if (record.poReference) return blocked(`PO ${record.poReference} is already recorded here. Link it from the requisitions list.`);
  return { kind: 'create', message: '' };
}
