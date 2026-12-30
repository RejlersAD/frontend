import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { ArrowTrendingUpIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline'
import { talentAcquisitionService as service } from '../../services/talentAcquisition.service'
import { formatOnboardingDate } from './onboardingDashboardData'
import { daysUntil, hiringBottleneck, relativeDay } from './hrSignals'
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

export function useHiringProgress(refreshKey) {
  const [state, setState] = useState({ data: null, denied: false, error: false })
  const load = useCallback(() => loadShared(refreshKey)
    .then(data => setState({ data, denied: false, error: false }))
    .catch(failure => setState(previous => ({ data: previous.data, denied: [401, 403].includes(failure?.response?.status), error: true }))), [refreshKey])
  useEffect(() => { load() }, [load])
  return { ...state, load }
}

const TALENT = '/hr/talent-acquisition', JOINING = '/hr/talent-acquisition?view=joining'
const PATH = [['review', 'In review'], ['offer', 'Offer and documents'], ['ready', 'Ready to create'], ['onboarding', 'Onboarding'], ['joined', 'Joined', 'last 90 days']]
const WATCH = [['arrival', 'Arrivals to confirm'], ['check_in', 'Check-ins due'], ['high', 'High risk of dropping out']]
const LABELS = Object.fromEntries(PATH)
// "In review" and "Dropped out" are counts only: their people are listed in Talent Acquisition.
const ELSEWHERE = { review: ['Candidates being reviewed are listed in Talent Acquisition.', 'Open Talent Acquisition', TALENT], dropped: ['People who withdrew, declined or did not join are listed in Joining watch.', 'Open Joining watch', JOINING] }
const SHOWN = 6

function JoiningDate({ value, joined }) {
  const days = daysUntil(value)
  return <>{formatOnboardingDate(value)}{days != null && !joined && <small className={`hr-wi-hiring-role${days < 0 ? ' is-overdue' : ''}`}>{relativeDay(days)}</small>}</>
}
JoiningDate.propTypes = { value: PropTypes.string, joined: PropTypes.bool }

function NextStep({ row }) {
  const { onboarding } = row, text = progressText(row)
  return <>{row.attention && <ExclamationCircleIcon className="hr-wi-hiring-flag" role="img" aria-label="Needs HR now" />}{row.next_step}
    {text && <span className="hr-wi-hiring-progress"><span aria-hidden="true"><i style={{ width: `${Math.round(onboarding.done / onboarding.tasks * 100)}%` }} /></span><small>{text}</small></span>}</>
}
NextStep.propTypes = { row: PropTypes.object.isRequired }

/** HR Dashboard: the path from candidate to joined. Choosing a stage lists its people and their next step. */
export function HiringProgressPanel({ navigate, progress }) {
  const { data, denied, error, load } = progress
  const [stage, setStage] = useState('')
  if (denied) return null
  const counts = data?.counts || {}, alerts = data?.alerts || {}, rows = data?.rows || []
  const waiting = key => rows.filter(row => row.stage === key && row.attention).length
  const open = rows.filter(row => row.stage !== 'joined'), needHR = open.filter(row => row.attention).length
  const people = stage ? rows.filter(row => row.stage === stage) : open
  const stuck = hiringBottleneck(rows), most = Math.max(1, ...PATH.map(([key]) => counts[key] || 0))
  const choose = key => setStage(current => (current === key ? '' : key))
  const elsewhere = ELSEWHERE[stage]
  return <section className="hr-wi-panel hr-wi-hiring" aria-label="Hiring to joining">
    <header className="hr-wi-panel-heading"><span className="hr-wi-icon"><ArrowTrendingUpIcon aria-hidden="true" /></span>
      <div><h2>Hiring to joining</h2><p>{!data ? 'From candidate to first day' : `${open.length} on the way in · ${needHR} ${needHR === 1 ? 'needs' : 'need'} HR now${stuck ? ` · Most are waiting at ${LABELS[stuck.stage]}` : ''}`}</p></div>
      <div className="hr-wi-panel-action"><button type="button" className="hr-wi-link" onClick={() => navigate(TALENT)}>Open Talent Acquisition</button><button type="button" className="hr-wi-link" onClick={() => navigate('/hr/onboarding')}>Open Onboarding</button></div></header>
    {!data ? <p className="hr-wi-payroll-note" role={error ? 'alert' : 'status'}>{error ? <>Hiring progress could not be loaded. <button type="button" className="hr-wi-link" onClick={load}>Try again</button></> : 'Loading hiring progress…'}</p> : <>
      {error && <p className="hr-wi-payroll-note" role="alert">Showing earlier figures, because the refresh failed. <button type="button" className="hr-wi-link" onClick={load}>Try again</button></p>}
      <ol className="hr-wi-path">{PATH.map(([key, label, note]) => { const need = waiting(key)
        return <li key={key}><button type="button" className={`is-${key}`} aria-pressed={stage === key} onClick={() => choose(key)}><span className="hr-wi-path-label">{label}</span> <strong>{counts[key] ?? 0}</strong>
          <span className="hr-wi-path-bar" aria-hidden="true"><i style={{ width: `${(counts[key] || 0) / most * 100}%` }} /></span>
          <small className={need ? 'is-due' : ''}>{need ? `${need} ${need === 1 ? 'needs' : 'need'} HR now` : note || (key === 'review' ? 'in Talent Acquisition' : counts[key] ? 'nothing urgent' : 'nobody here')}</small></button></li> })}</ol>
      <div className="hr-wi-hiring-watch">{WATCH.map(([key, label]) => <button type="button" key={key} className={alerts[key] ? 'is-due' : ''} onClick={() => navigate(JOINING)}><span>{label}</span> <strong>{alerts[key] ?? 0}</strong></button>)}
        <button type="button" aria-pressed={stage === 'dropped'} onClick={() => choose('dropped')}><span>Dropped out, 12 months</span> <strong>{counts.dropped ?? 0}</strong></button></div>
      <div className="hr-wi-hiring-people"><h3>{stage ? LABELS[stage] || 'Dropped out' : 'New hires to follow up'}</h3>{stage && <button type="button" className="hr-wi-link" onClick={() => setStage('')}>Show everyone on the way in</button>}</div>
      {elsewhere ? <p className="hr-wi-hiring-elsewhere">{elsewhere[0]} <button type="button" className="hr-wi-link" onClick={() => navigate(elsewhere[2])}>{elsewhere[1]}</button></p>
        : <div className="hr-wi-table-wrap"><table><thead><tr><th>Name</th><th>Stage</th><th>Joining date</th><th>Next step</th><th className="hr-wi-right">Action</th></tr></thead><tbody>
          {people.slice(0, SHOWN).map(row => <tr key={row.id}><td>{row.name}<small className="hr-wi-hiring-role">{row.position}</small></td><td><span className={`hr-wi-badge ${{ ready: 'is-green', onboarding: 'is-blue' }[row.stage] || 'is-slate'}`}>{STAGES[row.stage]}</span></td>
            <td className="hr-wi-nowrap"><JoiningDate value={row.joining_date} joined={row.stage === 'joined'} /></td><td className={row.attention ? 'hr-wi-warning' : ''}><NextStep row={row} /></td>
            <td className="hr-wi-right"><button className="hr-wi-review" type="button" aria-label={`${HIRING_ACTIONS[row.next_action]}: ${row.name}`} onClick={() => navigate(hiringRoute(row))}>{HIRING_ACTIONS[row.next_action]}</button></td></tr>)}
          {!people.length && <tr><td colSpan={5} className="hr-wi-empty">{stage ? 'Nobody is at this stage right now.' : 'Nobody is on the way in right now.'}</td></tr>}</tbody></table></div>}
      {!elsewhere && people.length > SHOWN && <p className="hr-wi-hiring-elsewhere">Showing the first {SHOWN} of {people.length}, most urgent first. Open Onboarding to see everyone.</p>}</>}
  </section>
}
HiringProgressPanel.propTypes = { navigate: PropTypes.func.isRequired, progress: PropTypes.shape({ data: PropTypes.object, denied: PropTypes.bool, error: PropTypes.bool, load: PropTypes.func }).isRequired }
