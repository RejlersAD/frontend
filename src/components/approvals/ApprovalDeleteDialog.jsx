/* eslint-disable react/prop-types */
import React, { useEffect, useRef, useState } from 'react'
import { ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import apiClient from '../../services/api.service'

// Only request types the server can safely remove. Leave is cancelled, never erased: payroll keeps its approval history.
const REMOVALS = {
  leave: {
    title: 'Delete leave request?', confirm: 'Delete request', reason: true,
    warning: 'It leaves every approval queue and is marked Cancelled. The employee is notified, and HR keeps the record in the leave history.',
    run: (item, note) => apiClient.post(`/payroll/leave-requests/${item.id}/cancel/`, { note }, { suppressErrorToast: true }),
  },
  procurement: {
    title: 'Delete purchase requisition?', confirm: 'Delete permanently',
    warning: 'This permanently deletes the requisition and its attachments. It cannot be undone.',
    run: item => apiClient.delete(`/procurement/requisitions/${item.id}/`, { suppressErrorToast: true }),
  },
  purchase_order: {
    title: 'Delete purchase order?', confirm: 'Delete permanently',
    warning: 'This permanently deletes the purchase order and its attachments. It cannot be undone.',
    run: item => apiClient.delete(`/procurement/orders/${item.id}/`, { suppressErrorToast: true }),
  },
}

export const canDeleteApproval = (item, user) => Boolean(item && REMOVALS[item._approvalType]
  && (user?.is_superuser === true || user?.roles?.some?.(role => role?.code === 'super_admin')))

const errorText = value => typeof value === 'string' ? value
  : value && typeof value === 'object' ? Object.values(value).map(errorText).filter(Boolean).join(' ') : ''

export default function ApprovalDeleteDialog({ item, onClose, onDeleted }) {
  const dialog = useRef(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const removal = REMOVALS[item._approvalType]
  const { reference, title, requester } = item._details

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  const close = () => { if (!busy) onClose() }
  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await removal.run(item, note.trim())
    } catch (problem) {
      const data = problem.response?.data
      setError((problem.response?.status < 500 && errorText(data?.error || data?.detail || data)) || 'The request could not be deleted. Refresh and try again.')
      setBusy(false)
      return
    }
    onDeleted(reference)
  }

  return <dialog ref={dialog} className="apc-settings-dialog apc-delete-dialog" aria-labelledby="apc-delete-title" aria-describedby="apc-delete-warning" onCancel={event => { event.preventDefault(); close() }}>
    <button type="button" className="apc-icon-button apc-dialog-close" onClick={close} disabled={busy} aria-label="Close"><XMarkIcon aria-hidden="true" /></button>
    <h2 id="apc-delete-title">{removal.title}</h2>
    <p><strong>{reference}</strong> · {title}<br />Requested by {requester}</p>
    <p id="apc-delete-warning" className="apc-delete-warning"><ExclamationTriangleIcon aria-hidden="true" /><span>{removal.warning}</span></p>
    {removal.reason && <label className="apc-delete-reason">Reason (optional)<textarea rows={3} maxLength={500} value={note} disabled={busy} onChange={event => setNote(event.target.value)} /></label>}
    {error && <p className="apc-delete-error" role="alert">{error}</p>}
    <div className="apc-delete-actions">
      <button type="button" className="apc-button" onClick={close} disabled={busy} autoFocus>Keep request</button>
      <button type="button" className="apc-button apc-button--danger" onClick={remove} disabled={busy}>{busy ? 'Deleting…' : removal.confirm}</button>
    </div>
  </dialog>
}
