import { useState } from 'react'
import PropTypes from 'prop-types'
import { BoltIcon, CheckCircleIcon, ClockIcon, EyeIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline'
import { SIGNAL_LEVELS, signalSummary } from './hrSignals'

const ICONS = { now: ExclamationCircleIcon, soon: ClockIcon, watch: EyeIcon }
const SHOWN = 6

/** HR Dashboard: what needs a person, most urgent first. */
export default function HRNeedsAttention({ signals, loading, unavailable, navigate, panelRef }) {
  const [all, setAll] = useState(false)
  const visible = all ? signals : signals.slice(0, SHOWN)
  const summary = signalSummary(signals) || (loading ? 'Checking today’s records…' : unavailable.length ? 'Some records could not be checked.' : 'Nothing is waiting for HR right now.')
  return <section ref={panelRef} tabIndex={-1} className="hr-wi-panel hr-wi-signals" aria-label="Needs attention">
    <header className="hr-wi-panel-heading"><span className="hr-wi-icon"><BoltIcon aria-hidden="true" /></span><div><h2>Needs attention</h2><p role="status">{summary}</p></div>
      {signals.length > SHOWN && <div className="hr-wi-panel-action"><button type="button" className="hr-wi-link" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? 'Show fewer' : `Show all ${signals.length}`}</button></div>}</header>
    {visible.length > 0 && <ul className="hr-wi-signal-list">{visible.map(signal => { const Icon = ICONS[signal.level]
      return <li key={signal.id} className={`is-${signal.level}`}><span className="hr-wi-signal-level"><Icon aria-hidden="true" />{SIGNAL_LEVELS[signal.level]}</span>
        <strong>{signal.title}</strong><p>{signal.reason}</p>
        <button type="button" className="hr-wi-review" aria-label={`${signal.action}: ${signal.title}`} onClick={() => navigate(signal.route)}>{signal.action}</button></li> })}</ul>}
    {!visible.length && !loading && !unavailable.length && <p className="hr-wi-signal-clear"><CheckCircleIcon aria-hidden="true" />All clear. New items appear here on the next refresh.</p>}
    {!loading && unavailable.length > 0 && <p className="hr-wi-payroll-note">Not checked, because the records did not load or you do not have access: {unavailable.join(', ')}.</p>}
  </section>
}
HRNeedsAttention.propTypes = { signals: PropTypes.array.isRequired, loading: PropTypes.bool, unavailable: PropTypes.arrayOf(PropTypes.string).isRequired, navigate: PropTypes.func.isRequired, panelRef: PropTypes.object }
