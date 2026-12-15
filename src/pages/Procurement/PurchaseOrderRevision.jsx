import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import apiClient from '../../services/api.service';
import { procurementErrorText } from '../../utils/procurementApproval';

const REJECTED = ['rejected', 'not_approved', 'declined'];

export function PurchaseOrderRevisionHistory({ order }) {
  const rounds = Array.isArray(order?.approval_rounds) ? order.approval_rounds : [];
  if (!rounds.length) return null;
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 text-sm" aria-label="Previous approval rounds">
    <h2 className="font-semibold text-slate-900">Previous approval rounds</h2>
    {rounds.map((round, index) => <details key={round.round || index} className="mt-3">
      <summary className="cursor-pointer font-medium text-slate-800">Round {round.round || index + 1}: {round.rejection_reason || 'Rejected'}</summary>
      <ul className="mt-2 space-y-1 text-slate-700">
        {(round.stages || []).map((stage, stageIndex) => <li key={stageIndex}>
          {stage.stage || 'Approval stage'}: {stage.approver || 'Approver not recorded'} — {String(stage.status || 'pending').toLowerCase()}
        </li>)}
      </ul>
    </details>)}
  </section>;
}

PurchaseOrderRevisionHistory.propTypes = { order: PropTypes.object };

/** Reopen a rejected order, then send the corrected draft back to its approvers. */
export default function PurchaseOrderRevision({ order, canUpdate, onReopened, onSaved }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const request = useRef(null);
  useEffect(() => {
    setPending(false);
    setError('');
    setStale(false);
    return () => { request.current?.abort(); request.current = null; };
  }, [order.id, order.updated_at]);

  const rejected = (Array.isArray(order.approval_log) ? order.approval_log : [])
    .find(row => !row?.external && REJECTED.includes(String(row?.status || '').toLowerCase()));
  const revising = order.revision_in_progress === true;
  if (!revising && (!rejected || order.status !== 'draft')) return null;

  const run = async command => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    try {
      const config = { signal: controller.signal, suppressErrorToast: true };
      const url = `/procurement/orders/${order.id}/`;
      const { data } = command === 'reload'
        ? await apiClient.get(url, { ...config, params: { _fresh: Date.now() } })
        : await apiClient.post(`${url}${command}/`, { expected_updated_at: order.updated_at }, config);
      if (controller.signal.aborted) return;
      if (String(data?.id) !== String(order.id)) throw new Error('The updated purchase order could not be confirmed. Reload the latest version.');
      setStale(false);
      if (command === 'reopen') onReopened(data);
      else onSaved(data, command);
    } catch (problem) {
      if (controller.signal.aborted) return;
      if (problem.response?.status === 409) setStale(true);
      setError(procurementErrorText(problem, 'The purchase order could not be updated. Try again.'));
    } finally {
      if (request.current === controller) { request.current = null; setPending(false); }
    }
  };

  const allowed = revising ? canUpdate : order.can_reopen === true;
  return <section className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800" aria-label="Revise rejected purchase order" aria-busy={pending}>
    <h2 className="font-semibold text-amber-950">{revising ? 'Correct this order, then send it for approval' : 'This purchase order was rejected'}</h2>
    {!revising && <p className="mt-2 whitespace-pre-wrap"><strong>Rejection reason:</strong> {rejected.comments || 'No reason recorded.'}</p>}
    <p className="mt-2">{revising
      ? 'Approvers cannot see this draft yet. Use Edit to save your corrections. Every approval stage is required again.'
      : allowed ? 'Open the order to correct it, then send it for approval again. Earlier decisions stay in the history.'
        : 'You cannot reopen this purchase order for editing.'}</p>
    {allowed && !stale && <button type="button" disabled={pending} onClick={() => run(revising ? 'submit' : 'reopen')} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
      {pending ? 'Please wait...' : revising ? 'Send for approval' : 'Edit and resubmit'}
    </button>}
    {error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
    {stale && <button type="button" disabled={pending} onClick={() => run('reload')} className="mt-2 font-semibold underline">Reload latest version</button>}
  </section>;
}

PurchaseOrderRevision.propTypes = {
  order: PropTypes.object.isRequired,
  canUpdate: PropTypes.bool,
  onReopened: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};
