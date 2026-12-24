import React, { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import notificationService from '../../services/notification.service'

const CHOICES = [
  { id: 'finished', label: 'Finished and read', hint: 'Everything you have read, plus requests already decided or deleted.' },
  { id: 'old', label: 'Older than 30 days', hint: 'Old notifications, read or unread.' },
  { id: 'all', label: 'Reset inbox', hint: 'Everything, including unread notifications.' },
]
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

export default function ClearNotificationsDialog({ onClose, onCleared }) {
  const dialog = useRef(null)
  const [counts, setCounts] = useState(null)
  const [scope, setScope] = useState('finished')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setCounts(await notificationService.getClearPreview())
    } catch {
      setError('Your notifications could not be counted. Please try again.')
    }
  }, [])

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    void load()
    return () => element.close()
  }, [load])

  const close = () => { if (!busy) onClose() }
  const count = counts?.[scope] ?? 0
  const clear = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await notificationService.clearInbox(scope, counts.as_of)
      if (dialog.current) onCleared(result) // Gone when the account changed meanwhile.
    } catch {
      setError('Your notifications could not be cleared. Nothing was changed. Please try again.')
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="notification-center__dialog" aria-labelledby="clear-notifications-title" onCancel={event => { event.preventDefault(); close() }}>
    <div className="notification-center__dialog-heading">
      <h2 id="clear-notifications-title">Clear notifications</h2>
      <button type="button" className="notification-center__dialog-close" onClick={close} disabled={busy} aria-label="Close"><XMarkIcon aria-hidden="true" /></button>
    </div>
    <fieldset disabled={busy || !counts}>
      <legend>Choose what to clear from your inbox.</legend>
      {CHOICES.map(({ id, label, hint }) => <label key={id} className={`notification-center__choice${scope === id ? ' is-selected' : ''}`}>
        <input type="radio" name="clear-scope" value={id} checked={scope === id} onChange={() => setScope(id)} />
        <span><strong>{label}</strong><small>{hint}</small></span>
        <b>{counts ? counts[id] : '–'}</b>
      </label>)}
    </fieldset>
    {counts && <p className="notification-center__dialog-note"><InformationCircleIcon aria-hidden="true" /><span>
      {counts.waiting ? `${plural(counts.waiting, 'approval')} waiting for you will stay. ` : 'Approvals waiting for you always stay. '}
      Requests are not changed, and you can undo right after clearing.
    </span></p>}
    {error && <p className="notification-center__dialog-error" role="alert">{error} {!counts && <button type="button" onClick={load}>Retry</button>}</p>}
    <div className="notification-center__dialog-actions">
      <button type="button" className="notification-center__button" onClick={close} disabled={busy}>Cancel</button>
      <button type="button" className="notification-center__button notification-center__button--primary" onClick={clear} disabled={busy || !count}>
        {busy ? 'Clearing…' : !counts ? 'Clear' : count ? `Clear ${plural(count, 'notification')}` : 'Nothing to clear'}
      </button>
    </div>
  </dialog>
}

ClearNotificationsDialog.propTypes = { onClose: PropTypes.func.isRequired, onCleared: PropTypes.func.isRequired }
