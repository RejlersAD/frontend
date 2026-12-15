import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowDownTrayIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, InboxArrowDownIcon, InboxIcon,
} from '@heroicons/react/24/outline'
import { hrHelpDeskService as service } from '../../services/hrHelpDesk.service'
import { balanceText, chartScale, durationText, percentText, shiftPeriod } from '../../config/hrHelpDesk.config'
import { HelpDeskDenied, HelpDeskTabs } from './HRHelpDeskParts'
import './HRHelpDesk.css'

const FIRST_ROWS = 25
const when = value => value ? new Date(value).toLocaleString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : '—'
const onTime = row => row.late ? 'No' : row.first_reply ? 'Yes' : 'Not due yet'

export default function HRHelpDeskReport() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const kind = params.get('period') === 'month' ? 'month' : 'week'
  const date = params.get('date') || ''
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [denied, setDenied] = useState(false)
  const [downloading, setDownloading] = useState('')
  const [allRows, setAllRows] = useState(false)
  const request = useRef(0)

  const load = useCallback(async () => {
    const current = ++request.current
    setLoading(true); setError(''); setAllRows(false)
    try {
      const data = await service.report(kind, date)
      if (current === request.current) setReport(data)
    } catch (failure) {
      if (current !== request.current) return
      if (failure?.response?.status === 403) setDenied(true)
      else setError('The report could not be loaded. Please retry.')
    } finally { if (current === request.current) setLoading(false) }
  }, [kind, date])
  useEffect(() => { load(); return () => { request.current += 1 } }, [load])

  const show = (nextKind, nextDate) => setParams({ period: nextKind, ...(nextDate && { date: nextDate }) })
  const download = async extension => {
    setDownloading(extension); setError('')
    try {
      const url = URL.createObjectURL(await service.reportFile(extension, report.period.kind, report.period.date))
      const link = document.createElement('a')
      link.href = url; link.download = `${report.file_name}.${extension}`
      document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { setError('The file could not be created. Please retry.') }
    finally { setDownloading('') }
  }

  if (denied) return <HelpDeskDenied />
  const f = report?.figures
  const before = report?.previous
  const unit = report?.period.kind || kind
  const rows = report ? (allRows ? report.tickets : report.tickets.slice(0, FIRST_ROWS)) : []
  const tiles = f ? [
    ['Received', f.received, `Previous ${unit}: ${before.received}`, InboxArrowDownIcon],
    ['Handled', f.handled, `Previous ${unit}: ${before.handled}`, CheckCircleIcon],
    ['First replies on time', percentText(f), f.replies_due ? `${f.replies_on_time} of ${f.replies_due} within ${report.reply_target_hours} hours` : 'No reply was due', ClockIcon],
    [report.period.partial ? 'Open now' : 'Open at the end', f.closing, f.overdue ? `${f.overdue} with no reply in time` : 'None is late for a first reply', InboxIcon],
  ] : []
  return (
    <div className="hr-help-desk hd-report" data-table-typography="preserve" aria-busy={loading}>
      <header className="hd-heading">
        <div><h1>HR Help Desk</h1><p>What the HR team received and handled</p></div>
        <HelpDeskTabs current="report" />
      </header>
      <div className="hd-report-bar">
        <div className="hd-tabs" role="group" aria-label="Report period">
          <button type="button" aria-pressed={kind === 'week'} onClick={() => show('week', date)}>Weekly</button>
          <button type="button" aria-pressed={kind === 'month'} onClick={() => show('month', date)}>Monthly</button></div>
        <div className="hd-period">
          <button type="button" className="hd-icon" aria-label={`Previous ${unit}`} disabled={!report || loading} onClick={() => show(unit, shiftPeriod(report.period, -1))}><ChevronLeftIcon /></button>
          <strong role="status">{report ? report.period.label : 'Loading…'}{report?.period.partial && <small> so far</small>}</strong>
          <button type="button" className="hd-icon" aria-label={`Next ${unit}`} disabled={!report?.next || loading} onClick={() => show(unit, report.next)}><ChevronRightIcon /></button>
          {report && !report.period.partial && <button type="button" className="hd-link" onClick={() => show(unit)}>This {unit}</button>}</div>
        {report?.can_export ? <div className="hd-downloads">
          <button type="button" className="hd-button" disabled={loading || Boolean(downloading)} onClick={() => download('xlsx')}>{downloading === 'xlsx' ? 'Preparing…' : 'Excel'}</button>
          <button type="button" className="hd-button hd-primary" disabled={loading || Boolean(downloading)} onClick={() => download('pdf')}><ArrowDownTrayIcon />{downloading === 'pdf' ? 'Preparing…' : 'Download PDF'}</button></div>
          : report && <p className="hd-muted hd-export-note">To download this report, ask a RADAI administrator for HR export access.</p>}
      </div>
      {error && <div role="alert" className="hd-message hd-error">{error}<button type="button" className="hd-button" onClick={load}>Retry</button></div>}
      {!report && loading && <div className="hd-panel"><div className="hd-skeleton" aria-hidden="true"><i /><i /><i /></div></div>}
      {report && <div className={`hd-report-body${loading ? ' hd-stale' : ''}`}>
        <section className="hd-tiles" aria-label="Main figures">
          {tiles.map(([label, value, note, Icon]) => <div className="hd-tile" key={label}><span className="hd-tile-icon"><Icon /></span>
            <span><span className="hd-tile-label">{label}</span><strong>{value}</strong><small>{note}</small></span></div>)}
        </section>
        <p className="hd-facts"><span>{balanceText(f, report.period.partial)}</span>
          {f.reply_hours !== null && <span>First reply took <b>{durationText(f.reply_hours)}</b> on average</span>}
          {f.resolve_hours !== null && <span>Resolved in <b>{durationText(f.resolve_hours)}</b> on average</span>}
          {f.resolved > 0 && <span><b>{f.confirmed} of {f.resolved}</b> confirmed by the employee</span>}
          {f.ratings > 0 && <span>Rated <b>{f.rating} of 5</b> ({f.ratings})</span>}</p>

        <section className="hd-panel hd-card" aria-labelledby="hd-trend">
          <h2 id="hd-trend">{unit === 'week' ? 'Week by week' : 'Month by month'}</h2>
          <Trend history={report.history} selected={report.period.date} onOpen={value => show(unit, value)} />
          <Table label={unit === 'week' ? 'Figures by week' : 'Figures by month'} head={[unit === 'week' ? 'Week' : 'Month', 'Open at start', 'Received', 'Reopened', 'Resolved', 'Passed on', 'Open at end', 'On time']}
            rows={[...report.history].reverse().map(row => ({ key: row.date, current: row.date === report.period.date, cells: [
              <button type="button" className="hd-link" key="open" onClick={() => show(unit, row.date)}>{row.label}{row.partial ? ' (so far)' : ''}</button>,
              row.opening, row.received, row.reopened, row.resolved, row.passed, row.closing, percentText(row)] }))} />
        </section>
        <div className="hd-pair">
          <section className="hd-panel hd-card" aria-labelledby="hd-topics"><h2 id="hd-topics">By topic</h2>
            {report.topics.length ? <Table label="Figures by topic" head={['Topic', 'Received', 'Resolved', 'Passed on', 'Open at end']}
              rows={report.topics.map(row => ({ key: row.topic, cells: [row.topic, row.received, row.resolved, row.passed, row.open] }))} /> : <p className="hd-muted">No HR enquiries in this {unit}.</p>}</section>
          <section className="hd-panel hd-card" aria-labelledby="hd-people"><h2 id="hd-people">By HR colleague</h2>
            {report.people.length ? <Table label="Work by HR colleague" head={['Name', 'Resolved', 'Passed on', 'Replies sent']}
              rows={report.people.map((row, index) => ({ key: index, cells: [row.name, row.resolved, row.passed, row.replies] }))} /> : <p className="hd-muted">No replies or completed enquiries in this {unit}.</p>}</section>
        </div>
        <section className="hd-panel hd-card" aria-labelledby="hd-proof"><h2 id="hd-proof">Enquiries behind these figures ({report.tickets.length})</h2>
          {rows.length ? <Table label="Enquiries in this report" text head={['Reference', 'Topic', 'Received', 'First answer', 'Completed', 'On time', 'Result', 'Handled by']}
            rows={rows.map(row => ({ key: row.reference, cells: [row.id ? <button type="button" className="hd-link" key="open" onClick={() => navigate(`/hr/help-desk/${row.id}`)}>{row.reference}</button> : row.reference,
              row.topic, when(row.received), when(row.first_reply), when(row.completed), onTime(row), row.result, row.handled_by || '—'] }))} /> : <p className="hd-muted">Nothing was open, received or completed in this {unit}.</p>}
          {rows.length < report.tickets.length && <button type="button" className="hd-link" onClick={() => setAllRows(true)}>Show all {report.tickets.length}</button>}</section>
        <details className="hd-more"><summary>How the figures are counted</summary><div className="hd-notes">
          <p><b>Handled</b> is resolved plus passed to another team. Each enquiry counts in the {unit} in which HR completed it.</p>
          <p><b>Resolved</b> means HR gave its solution. If the employee reopens it later, that shows as Reopened in that later {unit}; earlier figures stay the same. If it is reopened and still open when the {unit} ends, it counts as open.</p>
          <p><b>On time</b> means the first answer came within {report.reply_target_hours} hours, or the target set for HR. Enquiries still unanswered after that count as not on time.</p>
          <p>Weeks run Monday to Sunday, in UAE time. Spam is not counted. The downloads contain no names of employees who asked, and no subjects or messages.</p></div></details>
      </div>}
    </div>
  )
}

function Trend({ history, selected, onOpen }) {
  const { top, ticks } = chartScale(history.flatMap(row => [row.received, row.handled]))
  return <figure className="hd-trend">
    <figcaption><span className="hd-key hd-received">Received</span><span className="hd-key hd-handled">Handled</span></figcaption>
    <div className="hd-plot"><div className="hd-grid" aria-hidden="true">{ticks.map(tick => <span key={tick} style={{ bottom: `${100 * tick / top}%` }}>{tick}</span>)}</div>
      {history.map(row => <button type="button" key={row.date} aria-current={row.date === selected || undefined} onClick={() => onOpen(row.date)}
        aria-label={`${row.label}: ${row.received} received, ${row.handled} handled. Open this report.`}>
        <span className="hd-bars"><i className="hd-received" style={{ height: `${100 * row.received / top}%` }} /><i className="hd-handled" style={{ height: `${100 * row.handled / top}%` }} /></span>
        <span className="hd-x">{row.short}</span>
        <span className="hd-tip" aria-hidden="true"><b>{row.label}</b><span>Received: {row.received}</span><span>Handled: {row.handled}</span><span>Open at end: {row.closing}</span></span>
      </button>)}</div></figure>
}
Trend.propTypes = { history: PropTypes.array.isRequired, selected: PropTypes.string, onOpen: PropTypes.func.isRequired }

function Table({ label, head, rows, text = false }) {
  return <div className={`hd-table${text ? ' hd-table-text' : ''}`} tabIndex={0} role="region" aria-label={label}><table>
    <thead><tr>{head.map(cell => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.key} className={row.current ? 'hd-current' : undefined}>{row.cells.map((cell, index) => index ? <td key={index}>{cell}</td> : <th key={index} scope="row">{cell}</th>)}</tr>)}</tbody></table></div>
}
Table.propTypes = { label: PropTypes.string.isRequired, head: PropTypes.array.isRequired, rows: PropTypes.array.isRequired, text: PropTypes.bool }
