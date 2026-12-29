import { useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { dayLabel, monthLabel } from './procurementDashboardModel'
import ProjectPicker from './ProjectPicker'
import { GRAINS, ORDER_SORTS, issuedIn, projectKey, projectRows, sortOrders } from './purchaseOrderAnalysisModel'
import './PurchaseOrderAnalysis.css'

const PREVIEW = 10
const count = value => new Intl.NumberFormat('en-GB').format(value || 0)
const aed = value => value == null ? '—' : `AED ${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(Number(value))}`
const orders = value => `${count(value)} PO${value === 1 ? '' : 's'}`
const Bar = ({ percent }) => <span className="proc-kpi-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }} /></span>
Bar.propTypes = { percent: PropTypes.number }
const GrainSelect = ({ label, value, onChange }) => <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}><option value="">In period</option>{GRAINS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
GrainSelect.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired }
const periodNote = (grain, key) => !grain || !key ? 'In the selected period' : grain === 'day' ? dayLabel(key) : grain === 'month' ? monthLabel(key) : `Year ${key}`

/** Management overview laid out as the Procurement department asked for it. */
export default function PurchaseOrderAnalysis({ report, view, ready, loading, issuedBy, onIssuedBy, onOpenOrders, onProject, overview }) {
  const [sort, setSort] = useState('cycle_days'), [expanded, setExpanded] = useState(false)
  const [projectsBy, setProjectsBy] = useState(''), [chosen, setChosen] = useState([])
  const analysis = ready ? report.order_analysis : null
  const { savings = {} } = analysis || {}
  const total = analysis?.order_count || 0
  const rows = sortOrders(analysis?.orders || [], sort), visible = expanded ? rows : rows.slice(0, PREVIEW)
  const waiting = loading ? 'Loading purchase orders…' : analysis ? 'No purchase orders have been issued in this view.' : 'Purchase order analysis is not available.'
  const budgetNote = !analysis || !total ? 'Budget minus PO value' : `${count(savings.comparable_orders)} of ${orders(total)} can be compared with a budget`
  const issued = analysis && issuedBy ? issuedIn(report, issuedBy, view) : { count: total, view }
  const issuedNote = periodNote(issuedBy, issued.key)
  const projects = projectRows(ready ? report : {}, projectsBy, chosen)
  const projectNote = `${periodNote(projectsBy, report.issued_periods?.current?.[projectsBy])}${projects.active.length && projects.total ? ` · showing ${projects.rows.length} of ${projects.total} projects` : ''}`
  const cards = [
    ['Total PO value', !analysis ? '—' : analysis.amount == null ? 'Unavailable' : aed(analysis.amount), analysis && analysis.amount == null ? 'A Finance exchange rate is missing' : 'Issued POs, drafts excluded'],
    ['Budget savings', aed(savings.amount), budgetNote],
    ['Savings %', savings.percent == null ? '—' : `${savings.percent}%`, 'Share of the approved budget'],
    ['POs issued', analysis ? count(issued.count) : '—', issuedNote, issued.count ? onOpenOrders && (() => onOpenOrders(issued.view)) : undefined],
  ]

  return <>
    <section className="proc-kpi-cards" aria-label="Key figures">
      {cards.map(([label, value, note, open]) => <article key={label} className="proc-kpi-card">{label === 'POs issued' ? <div className="proc-kpi-card-head"><h2>{label}</h2><GrainSelect label="Count POs issued" value={issuedBy} onChange={onIssuedBy} /></div> : <h2>{label}</h2>}{open ? <button type="button" onClick={open} aria-label={`${label}: ${value}. Show records`}>{value}</button> : <strong>{value}</strong>}<p>{note}</p></article>)}
    </section>

    <div className="proc-layout-row">
      {overview}
      <section className="proc-kpi-card" aria-label="PO value by project">
        <div className="proc-kpi-heading"><div><h2 className="proc-kpi-title">PO value by project</h2><p>{projectNote}</p></div>
          <div className="proc-kpi-controls"><ProjectPicker options={projects.options} chosen={projects.active} onChange={setChosen} /><GrainSelect label="Show project values" value={projectsBy} onChange={setProjectsBy} /></div></div>
        {projects.rows.length ? <ul className="proc-kpi-projects">{projects.rows.map(row => <li key={projectKey(row)}>
          <span>{row.project_id ? <button type="button" title={row.name} onClick={() => onProject(row.project_id)} aria-label={`Filter by project ${row.project}`}>{row.project}</button> : row.project}</span><strong>{aed(row.amount)}</strong><Bar percent={row.percent} />
        </li>)}</ul> : <p className="proc-overview-empty">{analysis && !loading && (projects.active.length || projectsBy) ? `No purchase orders have been issued ${projectsBy ? `in ${projectNote.split(' · ')[0]}` : 'in the selected period'}${projects.active.length ? ' for the chosen projects' : ''}.`.replace(/in (?=\d)/, 'on ') : waiting}</p>}
      </section>
    </div>

    <section className="proc-kpi-card" aria-label="PO analysis and reporting">
      <div className="proc-kpi-heading"><div><h2 className="proc-kpi-title">PO analysis and reporting</h2><p>Sort by value, savings, ICV score or cycle time</p></div>
        <select aria-label="Sort purchase orders" value={sort} onChange={event => setSort(event.target.value)}>{ORDER_SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
      {rows.length ? <div className="proc-kpi-scroll" tabIndex={0} role="region" aria-label="Purchase order table"><table className="proc-kpi-table" data-table-typography="preserve"><thead><tr>{['PO', 'Project', 'Supplier', 'ICV score', 'PO value', 'Saving', 'Cycle'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>
        {visible.map(row => <tr key={row.id}><th scope="row"><Link to={row.href} title={row.title}>{row.record}</Link></th><td>{row.project || '—'}</td><td>{row.supplier}</td><td className={row.icv_percent != null && row.icv_status === 'Expired' ? 'is-late' : ''} title={row.icv_percent == null ? 'No ICV score is recorded for this supplier' : row.icv_status === 'Expired' ? `Certificate expired ${dayLabel(row.icv_expiry)}` : row.icv_expiry ? `Certificate valid to ${dayLabel(row.icv_expiry)}` : 'Certificate expiry date not recorded'}>{row.icv_percent == null ? '—' : <>{Number(row.icv_percent)}%{row.icv_status === 'Expired' && <small> expired</small>}</>}</td><td>{aed(row.value)}</td>
          <td className={Number(row.saving) < 0 ? 'is-late' : ''} title={row.saving == null ? 'No AED budget to compare with this PO' : undefined}>{aed(row.saving)}</td>
          <td className={row.within_target == null ? '' : row.within_target ? 'is-met' : 'is-late'} title={row.cycle_days == null ? 'The requisition approval or PO issue date is not recorded' : `${row.cycle_days} working days`}>{row.cycle_days == null ? '—' : <>{row.cycle_days}d<span className="proc-overview-sr-only">{row.within_target ? ', within target' : ', over target'}</span></>}</td></tr>)}
      </tbody></table></div> : <p className="proc-overview-empty">{total && !report.access?.orders ? 'Your account can see the totals but not the individual purchase orders.' : waiting}</p>}
      {rows.length > PREVIEW && <button type="button" className="proc-overview-text-link" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Show fewer' : `Show all ${count(rows.length)}`}</button>}
    </section>
  </>
}
PurchaseOrderAnalysis.propTypes = { report: PropTypes.object.isRequired, view: PropTypes.object.isRequired, issuedBy: PropTypes.string.isRequired, onIssuedBy: PropTypes.func.isRequired, ready: PropTypes.bool.isRequired, loading: PropTypes.bool, onOpenOrders: PropTypes.func, onProject: PropTypes.func.isRequired, overview: PropTypes.node }
