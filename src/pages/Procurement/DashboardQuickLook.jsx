import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { ArrowRightIcon, XMarkIcon } from '@heroicons/react/24/outline'
import apiClient from '../../services/api.service'
import { registerLink, viewParams } from './procurementDashboardModel'

const amount = row => row.value == null ? '' : `${row.currency || ''} ${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(Number(row.value))}`.trim()
const day = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

/** Side panel listing the records behind one Dashboard number. */
export default function DashboardQuickLook({ set, title, view, onClose }) {
  const dialog = useRef(null), [state, setState] = useState({ data: null, error: '' }), [attempt, setAttempt] = useState(0)
  // Closing before removal lets the browser return focus to the number that opened the list.
  useLayoutEffect(() => {
    const element = dialog.current
    if (!element.open) element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    setState({ data: null, error: '' })
    apiClient.get('/procurement/governance/records/', { params: { set, ...viewParams(view) }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setState({ data, error: '' }) })
      .catch(problem => { if (!controller.signal.aborted) setState({ data: null, error: problem.response?.data?.detail || 'These records could not be loaded.' }) })
    return () => controller.abort()
  }, [set, view, attempt])
  const { data, error } = state, link = registerLink(set, view)
  return <dialog ref={dialog} className="proc-quick" aria-labelledby="proc-quick-title" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === dialog.current) onClose() }}>
    <div className="proc-quick-body">
      <header>
        <div><h2 id="proc-quick-title">{title}</h2><p role="status">{data ? `${data.count} ${data.count === 1 ? 'record' : 'records'}` : error ? '' : 'Loading records…'}</p></div>
        <button type="button" className="proc-overview-icon-button" aria-label="Close list" onClick={onClose}><XMarkIcon /></button>
      </header>
      {error && <div className="proc-overview-error" role="alert"><span>{error}</span><button type="button" className="proc-overview-button" onClick={() => setAttempt(value => value + 1)}>Try again</button></div>}
      {data && !data.count && <p className="proc-overview-empty">No records match this number.</p>}
      {data?.count > 0 && <ul>{data.results.map(row => <li key={row.id}><Link to={row.href}>
        <span className="proc-quick-top"><strong>{row.record}</strong><span className="proc-quick-status">{row.status}</span></span>
        <span className="proc-quick-title">{row.title}</span>
        <span className="proc-quick-meta"><span>{[row.supplier, row.project, day(row.date)].filter(Boolean).join(' · ')}</span><b>{amount(row)}</b></span>
      </Link></li>)}</ul>}
      {data?.count > 0 && <footer>
        {data.truncated && <p>Showing the first {data.results.length} of {data.count}.</p>}
        {link && <Link className="proc-overview-button proc-overview-primary" to={link}>Open in the full register<ArrowRightIcon aria-hidden="true" /></Link>}
      </footer>}
    </div>
  </dialog>
}
DashboardQuickLook.propTypes = { set: PropTypes.string.isRequired, title: PropTypes.string.isRequired, view: PropTypes.object.isRequired, onClose: PropTypes.func.isRequired }
