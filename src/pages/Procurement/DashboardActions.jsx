import { useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { ACTION_TABS, actionAge, actionLabel } from './procurementDashboardModel'

const PREVIEW = 5

/** Open work from the server's action list; each tab uses the server's own count. */
export default function DashboardActions({ actions, counts, loading }) {
  const [tab, setTab] = useState('all'), [expanded, setExpanded] = useState(false)
  const tabs = ACTION_TABS.filter(([key]) => ['all', 'mine'].includes(key) || counts?.[key])
  const active = tabs.some(([key]) => key === tab) ? tab : 'all'
  const rows = actions.filter(row => row.groups?.includes(active)), visible = expanded ? rows : rows.slice(0, PREVIEW)
  const limited = (counts?.all || 0) > actions.length
  return <section className="proc-overview-panel proc-needs" aria-label="Needs action">
    <div className="proc-overview-panel-header">
      <div><div className="proc-overview-panel-title"><h2>Needs action</h2></div><p>Open work in this view. “Mine” is work waiting for you now.</p></div>
      <div className="proc-needs-tabs" role="group" aria-label="Filter open work">{tabs.map(([key, label]) => <button key={key} type="button" aria-pressed={active === key} onClick={() => { setTab(key); setExpanded(false) }}>{label} <b>{counts?.[key] ?? 0}</b></button>)}</div>
    </div>
    {!rows.length ? <p className="proc-overview-empty">{loading ? 'Loading open work…' : active === 'mine' ? 'Nothing is waiting for you.' : 'No open work in this view.'}</p>
      : <ul className="proc-needs-list">{visible.map(row => <li key={`${row.type}-${row.href}`}>
        <span className={`proc-needs-mark proc-needs-${row.severity}`} aria-hidden="true" />
        <span className="proc-needs-what"><strong>{actionLabel(row.type)}</strong><span>{row.record}</span></span>
        <span className="proc-needs-title" title={row.title}>{row.title}{row.supplier && <small>{row.supplier}</small>}</span>
        <span className="proc-needs-owner">{row.mine ? <b>You</b> : row.owner || 'No owner recorded'}</span>
        <span className={`proc-needs-age${row.overdue ? ' is-overdue' : ''}`}>{actionAge(row)}</span>
        <Link className="proc-overview-table-button" to={row.href} aria-label={`Open ${row.record}`}>Open</Link>
      </li>)}</ul>}
    {(rows.length > PREVIEW || limited) && <div className="proc-needs-more">
      {rows.length > PREVIEW && <button type="button" className="proc-overview-text-link" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Show fewer' : `Show all ${rows.length}`}</button>}
      {limited && <span>The {actions.length} most urgent of {counts.all} are listed.</span>}
    </div>}
  </section>
}
DashboardActions.propTypes = { actions: PropTypes.array.isRequired, counts: PropTypes.object, loading: PropTypes.bool }
