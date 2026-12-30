import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../../services/api.service';
import { radaiConfirm } from '../../services/radaiDialog';
import { procurementOrderPermissions, requisitionPurchaseOrderAction } from './requisitionPurchaseOrderAction';

const errorText = value => Array.isArray(value) ? value.map(errorText).join(' ') : typeof value === 'string' ? value : '';

/** Creates the draft PO through the register's existing conversion, then opens it. */
const RequisitionCreatePurchaseOrder = ({ requisition, unsavedChanges, saveChanges, disabled }) => {
  const navigate = useNavigate();
  const profile = useSelector(state => state.rbac?.currentUser || state.auth?.user);
  const permissions = procurementOrderPermissions(profile);
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const action = failure?.orderId && permissions.read
    ? { kind: 'open', orderId: failure.orderId, message: failure.message }
    : requisitionPurchaseOrderAction(requisition, permissions);
  if (!action) return null;

  const createOrder = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    try {
      const label = requisition.pr_number || 'this requisition';
      if (!await radaiConfirm(
        `Create a draft purchase order from ${label}? ${unsavedChanges ? 'Your unsaved changes will be saved first. ' : ''}The supplier, items, prices and project are copied for you, and the PO approvers are notified.`,
        { confirmLabel: 'Create PO', cancelLabel: 'Cancel' },
      )) return;
      setCreating(true);
      if (unsavedChanges) {
        // The form reports its own save errors; never create a PO from old values.
        const saved = await saveChanges();
        if (!saved) return;
        const next = requisitionPurchaseOrderAction(saved, permissions);
        if (next?.kind !== 'create') {
          if (mounted.current) setFailure({ message: next?.message || 'The PO was not created. Reload this requisition and try again.' });
          return;
        }
      }
      const { data } = await apiClient.post(`/procurement/requisitions/${requisition.id}/convert_to_po/`, {}, { suppressErrorToast: true });
      const order = data?.purchase_order;
      toast.success(`Draft ${order?.po_number || 'purchase order'} created from ${label}.`);
      if (mounted.current) navigate(order?.id ? `/procurement/orders/${order.id}` : '/procurement/orders');
    } catch (error) {
      const body = error.response?.data;
      if (mounted.current) setFailure({
        message: errorText(body?.error) || errorText(body?.detail) || errorText(body?.project_number)
          || 'RADAI could not confirm that the PO was created. Check the purchase orders list before trying again.',
        orderId: errorText(body?.purchase_order_id) || null,
      });
    } finally {
      inFlight.current = false;
      if (mounted.current) setCreating(false);
    }
  };

  const message = failure?.message || action.message;
  return <>
    {action.kind === 'open'
      ? <Link className="prf-button prf-create-po" to={`/procurement/orders/${action.orderId}`}><ShoppingCart aria-hidden="true" />View PO</Link>
      : <button type="button" className="prf-button prf-create-po" onClick={createOrder}
        disabled={disabled || creating || action.kind === 'blocked'} aria-describedby={message ? 'prf-create-po-note' : undefined}>
        <ShoppingCart aria-hidden="true" />{creating ? 'Creating PO...' : 'Create PO'}</button>}
    {message && <p id="prf-create-po-note" className={`prf-create-po-note${failure ? ' is-error' : ''}`} role={failure ? 'alert' : undefined}>{message}</p>}
  </>;
};

RequisitionCreatePurchaseOrder.propTypes = {
  requisition: PropTypes.object,
  unsavedChanges: PropTypes.bool,
  saveChanges: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

export default RequisitionCreatePurchaseOrder;
