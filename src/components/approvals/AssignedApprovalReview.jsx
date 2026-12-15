import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { ArrowPathIcon, CheckCircleIcon, XCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import apiClient from '../../services/api.service'
import { formatDate } from './approvalQueue'

// Approvals > HR requests assigned to you. The server sends the facts needed to decide and the
// decision addresses; this dialog adds nothing to either, so no HR access is needed to use it.
const serverMessage = error => {
  const data = error?.response?.data
  const value = data?.detail ?? data?.error ?? data?.message ?? (data && typeof data === 'object' ? Object.values(data)[0] : null)
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === 'string' ? text : 'Your decision could not be saved. Please retry.'
}

export default function AssignedApprovalReview({ item, initialAction, onClose, onDecision }) {
  const canReject = Boolean(item.decisions?.reject)
  const [rejecting, setRejecting] = useState(initialAction === 'reject' && canReject)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const escape = event => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [busy, onClose])

  const decide = async action => {
    const command = item.decisions?.[action]
    if (busy || !command) return
    if (action === 'reject' && !note.trim()) { setError('Enter a reason for rejecting.'); return }
    setBusy(true); setError('')
    try {
      await apiClient.post(command.url, { ...command.payload, note: note.trim() }, { suppressErrorToast: true })
      onDecision?.(item)
      onClose()
    } catch (requestError) {
      setError(serverMessage(requestError))
      setBusy(false)
    }
  }

  const button = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50'
  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="assigned-review-title" className="flex max-h-[calc(100dvh-32px)] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <header className="flex flex-shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
        <div className="min-w-0">
          <p className="text-sm text-slate-600">{item.kind_label}{item.reference && item.reference !== item.kind_label ? ` · ${item.reference}` : ''}</p>
          <h2 id="assigned-review-title" className="mt-0.5 break-words text-xl font-bold text-slate-900">{item.title || item.kind_label}</h2>
          <p className="mt-1 text-sm text-slate-600">{item.requester_name}{item.department ? ` · ${item.department}` : ''} · {formatDate(item.submitted_at)}</p>
        </div>
        <button type="button" aria-label="Close review" disabled={busy} onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"><XMarkIcon className="h-6 w-6" /></button>
      </header>
      <div className="space-y-5 overflow-y-auto p-6">
        <dl className="divide-y divide-slate-100">
          {item.approval_stage && <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 py-2 text-sm"><dt className="text-slate-600">Step</dt><dd className="text-slate-900">{item.approval_stage}</dd></div>}
          {(item.details || []).map(row => <div key={row.label} className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 py-2 text-sm"><dt className="text-slate-600">{row.label}</dt><dd className="min-w-0 whitespace-pre-wrap break-words text-slate-900">{row.value}</dd></div>)}
        </dl>
        <label className="block text-sm font-semibold text-slate-700">{rejecting ? 'Reason for rejecting' : 'Note (optional)'}
          <textarea value={note} onChange={event => { setNote(event.target.value); setError('') }} maxLength={1000} rows={3} disabled={busy} required={rejecting}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm font-normal" />
        </label>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>
      <footer className="flex flex-shrink-0 flex-wrap items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
        {rejecting ? <>
          <button type="button" onClick={() => { setRejecting(false); setError('') }} disabled={busy} className={`${button} text-slate-700 hover:bg-slate-100`}>Back</button>
          <button type="button" onClick={() => decide('reject')} disabled={busy} className={`${button} bg-red-600 text-white hover:bg-red-700`}>{busy ? <ArrowPathIcon className="h-4 w-4 animate-spin" /> : <XCircleIcon className="h-4 w-4" />}Reject request</button>
        </> : <>
          {canReject && <button type="button" onClick={() => setRejecting(true)} disabled={busy} className={`${button} border border-red-200 text-red-700 hover:bg-red-50`}><XCircleIcon className="h-4 w-4" />Reject</button>}
          <button type="button" onClick={() => decide('approve')} disabled={busy} className={`${button} bg-blue-700 text-white hover:bg-blue-800`}>{busy ? <ArrowPathIcon className="h-4 w-4 animate-spin" /> : <CheckCircleIcon className="h-4 w-4" />}Approve</button>
        </>}
      </footer>
    </div>
  </div>
}

AssignedApprovalReview.propTypes = {
  item: PropTypes.object.isRequired, initialAction: PropTypes.string, onClose: PropTypes.func.isRequired, onDecision: PropTypes.func,
}
