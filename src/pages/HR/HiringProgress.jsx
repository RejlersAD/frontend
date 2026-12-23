import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { RefreshCw } from 'lucide-react'
import { ArrowTrendingUpIcon, UserPlusIcon } from '@heroicons/react/24/outline'
import { talentAcquisitionService as service } from '../../services/talentAcquisition.service'
import { formatOnboardingDate } from './onboardingDashboardData'
import { hiringRoute, HIRING_ACTIONS, progressText, STAGES } from './hiringProgressData'

// The dashboard re-mounts its view while other loaders settle: share one request for 30 seconds.
let recent = null
const loadShared = (key) => {
  if (recent && recent.key === key && Date.now() - recent.at < 30000) return recent.promise
  const promise = service.hiringProgress()
  recent = { key, at: Date.now(), promise }
  promise.catch(() => { recent = null })
  return promise
}

function useHiringProgress(refreshKey, shared) {
  const [state, setState] = useState({ data: null, denied: false, error: false })
  const load = useCallback(() => (shared ? loadShared(refreshKey) : service.hiringProgress())
    .then(data => setState({ data, denied: false, error: false }))
    .catch(failure => setState(previous => ({ data: previous.data, denied: [401, 403].includes(failure?.response?.status), error: true }))), [refreshKey, shared])
  useEffect(() => { load() }, [load])
  return { ...state, load }
}

/** Onboarding page: everyone chosen in Talent Acquisition, with the next step, until they have joined. */
export default function NewHires({ onCreateEmployee, onOpenOnboarding, navigate, refreshKey }) {
  const { data, denied, error, load } = useHiringProgress(refreshKey, false)
  const [showAll, setShowAll] = useState(false)
  if (denied) return null
  // People with a submitted form are listed in the section below, with their form.
  const rows = (data?.rows || []).filter(row => !row.in_forms)
  const act = row => {
    if (row.next_action === 'create') return onCreateEmployee(row.id)
    if (row.next_action === 'onboarding' && row.onboarding) return onOpenOnboarding({ id: row.onboarding.id, user: row.employee.user_id, employee_name: row.name })
    return navigate(hiringRoute(row))
  }
  return <section className="lw-panel lw-forms" aria-label="New hires from Talent Acquisition">
    <div className="lw-panel-heading"><h2>New hires from Talent Acquisition{data && ` (${rows.length})`}</h2>
      {rows.length > 5 && <button className="lw-link" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer' : `View all (${rows.length})`}</button>}</div>
    {error && !data ? <p className="lw-empty" role="alert">New hires could not be loaded. <button className="lw-link" onClick={load}>Try again</button></p>
      : !data ? <p className="lw-empty" role="status"><RefreshCw size={14} className="animate-spin" /> Loading new hires…</p>
        : !rows.length ? <p className="lw-empty">Nobody is on the way in. People appear here once their status is Selected or later.</p>
          : <div className="lw-table-scroll"><table className="lw-forms-table lw-hires-table"><thead><tr><th>Person</th><th>Position</th><th>Joining date</th><th>Stage</th><th>Next step</th></tr></thead>
            <tbody>{(showAll ? rows : rows.slice(0, 5)).map(row => <tr key={row.id}>
              <td><strong>{row.name}</strong><small>{row.reference}{row.employee && ` · ${row.employee.number}`}</small></td>
              <td>{row.position || 'Not set'}</td>
              <td>{formatOnboardingDate(row.joining_date)}</td>
              <td><span className={`lw-form-state lw-hire-${row.stage}`}>{STAGES[row.stage]}</span>{progressText(row) && <small>{progressText(row)}</small>}</td>
              <td><span className="lw-hire-next"><span className={row.attention ? 'lw-hire-due' : ''}>{row.next_step}</span><button className={`lw-review${row.next_action === 'create' ? ' lw-primary' : ''}`} aria-label={`${HIRING_ACTIONS[row.next_action]}: ${row.name}`} onClick={() => act(row)}>{HIRING_ACTIONS[row.next_action]}</button></span></td>
            </tr>)}</tbody></table></div>}
  </section>
}
NewHires.propTypes = { onCreateEmployee: PropTypes.func.isRequired, onOpenOnboarding: PropTypes.func.isRequired, navigate: PropTypes.func.isRequired, refreshKey: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) }

/** HR Dashboard: the whole path from candidate to joined, and who needs HR next. */
export function HiringProgressPanels({ navigate, refreshKey }) {
  const { data, denied, error, load } = useHiringProgress(refreshKey, true)
  if (denied) return null
  const counts = data?.counts || {}, alerts = data?.alerts || {}
  const tiles = [['review', 'In review', '/hr/talent-acquisition'], ['offer', 'Offer and documents', '/hr/talent-acquisition'], ['ready', 'Ready to create', '/hr/onboarding'],
    ['onboarding', 'Onboarding', '/hr/onboarding'], ['joined', 'Joined (90 days)', '/hr/talent-acquisition?view=joining'], ['dropped', 'Dropped out (12 months)', '/hr/talent-acquisition?view=joining']]
  const watch = [['arrival', 'Arrivals to confirm'], ['check_in', 'Check-ins due'], ['high', 'High risk of dropping out']]
  const open = (data?.rows || []).filter(row => row.stage !== 'joined')
  const heading = (Icon, title, subtitle, label, route) => <header className="hr-wi-panel-heading"><span className="hr-wi-icon"><Icon aria-hidden="true" /></span><div><h2>{title}</h2><p>{subtitle}</p></div>
    <div className="hr-wi-panel-action"><button type="button" className="hr-wi-link" onClick={() => navigate(route)}>{label}</button></div></header>
  const message = error ? <>Hiring progress could not be loaded. <button type="button" className="hr-wi-link" onClick={load}>Try again</button></> : 'Loading hiring progress…'
  return <div className="hr-wi-grid hr-wi-middle-grid hr-wi-hiring-grid">
    <section className="hr-wi-panel" aria-label="Hiring to joining">{heading(ArrowTrendingUpIcon, 'Hiring to joining', 'Talent Acquisition and Onboarding · People at each stage', 'Open Talent Acquisition', '/hr/talent-acquisition')}
      {!data ? <p className="hr-wi-payroll-note" role={error ? 'alert' : 'status'}>{message}</p> : <>
        <div className="hr-wi-hiring-stages">{tiles.map(([key, label, route]) => <button type="button" key={key} className={`is-${key}`} onClick={() => navigate(route)}><span>{label}</span> <strong>{counts[key]}</strong></button>)}</div>
        <div className="hr-wi-hiring-watch">{watch.map(([key, label]) => <button type="button" key={key} className={alerts[key] ? 'is-due' : ''} onClick={() => navigate('/hr/talent-acquisition?view=joining')}><span>{label}</span> <strong>{alerts[key]}</strong></button>)}</div></>}
    </section>
    <section className="hr-wi-panel" aria-label="New hires to follow up">{heading(UserPlusIcon, 'New hires to follow up', data ? `${open.length} on the way in · ${open.filter(row => row.attention).length} need HR now` : 'People chosen but not joined yet', 'Open Onboarding', '/hr/onboarding')}
      <div className="hr-wi-table-wrap"><table><thead><tr><th>Name</th><th>Stage</th><th>Joining date</th><th>Next step</th><th className="hr-wi-right">Action</th></tr></thead><tbody>
        {open.slice(0, 6).map(row => <tr key={row.id}><td>{row.name}<small className="hr-wi-hiring-role">{row.position}</small></td><td><span className={`hr-wi-badge ${{ ready: 'is-green', onboarding: 'is-blue' }[row.stage] || 'is-slate'}`}>{STAGES[row.stage]}</span></td><td className="hr-wi-nowrap">{formatOnboardingDate(row.joining_date)}</td>
          <td className={row.attention ? 'hr-wi-warning' : ''}>{row.next_step}{progressText(row) && <small className="hr-wi-hiring-role">{progressText(row)}</small>}</td><td className="hr-wi-right"><button className="hr-wi-review" type="button" aria-label={`${HIRING_ACTIONS[row.next_action]}: ${row.name}`} onClick={() => navigate(hiringRoute(row))}>{HIRING_ACTIONS[row.next_action]}</button></td></tr>)}
        {!open.length && <tr><td colSpan={5} className="hr-wi-empty">{data ? 'Nobody is on the way in right now.' : message}</td></tr>}</tbody></table></div>
      {open.length > 6 && <p className="hr-wi-payroll-note">Showing the first 6 of {open.length}. Open Onboarding to see everyone.</p>}
    </section>
  </div>
}
HiringProgressPanels.propTypes = { navigate: PropTypes.func.isRequired, refreshKey: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) }
