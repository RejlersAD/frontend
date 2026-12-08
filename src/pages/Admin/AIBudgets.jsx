import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, CircleDollarSign, History, Loader2, Pencil, Plus, RefreshCw, Search, X } from 'lucide-react'
import * as Budget from '../../services/aiBudget.service'

const FILTERS = [['all', 'All'], ['attention', 'Need attention'], ['with', 'With a budget'], ['none', 'No budget']]
const SORTS = [['attention', 'Most used first'], ['spend', 'Highest spend this month'], ['number', 'Project number']]
const PRESETS = [25, 50, 100, 250]
const FEATURES = { 'radai-chat': 'RADAI Intelligence chat', 'line-list-vision': 'Line list' }
// At this pace the project passes its monthly cap before the month ends.
const overPace = row => row.state !== 'exhausted' && row.enabled && row.month_limit_usd !== null && Number(row.forecast_month_usd || 0) > Number(row.month_limit_usd)
const MATCH = {
  all: () => true, with: row => row.has_budget, none: row => !row.has_budget,
  attention: row => ['warning', 'exhausted'].includes(row.state) || overPace(row),
}
const byNumber = (a, b) => a.project_code.localeCompare(b.project_code, 'en', { numeric: true })
const bySpend = (a, b) => Number(b.spent_month_usd) - Number(a.spent_month_usd) || byNumber(a, b)
const SORT = { attention: (a, b) => (b.percent_used ?? -1) - (a.percent_used ?? -1) || bySpend(a, b), spend: bySpend, number: byNumber }
const canAddExtra = row => row.enabled && row.remaining_usd !== null
const hasExtra = row => Number(row.extra_month_usd || 0) > 0
// What is left under each cap once `extra` is added (below 0: AI stays paused).
const leftAfter = (row, extra) => Math.min(...[[row.month_limit_usd, row.spent_month_usd], [row.total_usd, row.spent_total_usd]]
  .filter(([cap]) => cap !== null).map(([cap, spent]) => Number(cap) - Number(spent) + extra))
// Enough to reach the end of the month at today's pace, in steps of $5.
const suggestExtra = row => Math.max(5, Math.ceil(Math.max(-leftAfter(row, 0), row.month_limit_usd === null ? 0 : Number(row.forecast_month_usd || 0) - Number(row.month_limit_usd)) / 5 + 0.01) * 5)
const historyText = ({ before, after }) => {
  if (after.event === 'requested') return `asked for ${Budget.usd(after.amount)} extra`
  if (after.event === 'extra') return `added ${Budget.usd(after.amount)} extra for ${new Date(`${after.month}-01T00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
  if (after.event === 'declined') return `declined the request for ${Budget.usd(after.amount)} extra`
  return `total ${Budget.usd(before.total_usd)} → ${Budget.usd(after.total_usd)}, monthly ${Budget.usd(before.monthly_usd)} → ${Budget.usd(after.monthly_usd)}${after.enabled === false ? ' (not enforced)' : ''}`
}
const day = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const when = value => value ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''

function Dialog({ title, busy, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current, opener = document.activeElement
    node.showModal()
    return () => { node.close(); if (opener?.isConnected) opener.focus() }
  }, [])
  return <dialog ref={ref} className="aik-dialog aib-dialog" aria-label={title} onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <header><h2>{title}</h2><button type="button" className="aik-icon" aria-label="Close" disabled={busy} onClick={onClose}><X size={20} /></button></header>
    {children}
  </dialog>
}
Dialog.propTypes = { title: PropTypes.string.isRequired, busy: PropTypes.bool, onClose: PropTypes.func.isRequired, children: PropTypes.node }

function UsageBar({ row }) {
  if (row.percent_used === null || row.percent_used === undefined) return <span className="aib-muted">—</span>
  const pct = Math.min(100, row.percent_used)
  return <div className="aib-bar" role="img" aria-label={`${row.percent_used}% of budget used`}>
    <span className={row.state === 'exhausted' ? 'aib-bad' : row.state === 'warning' ? 'aib-warn' : 'aib-ok'} style={{ width: `${pct}%` }} />
    <small>{row.percent_used}%</small>
  </div>
}
UsageBar.propTypes = { row: PropTypes.object.isRequired }

function Breakdown({ title, rows, names = {} }) {
  return <div><h3>{title}</h3><ul>{rows.map(row => <li key={row.name}><span>{names[row.name] || row.name || 'Not recorded'}</span><strong>{Budget.usd(row.cost_usd)}</strong></li>)}</ul></div>
}
Breakdown.propTypes = { title: PropTypes.string.isRequired, rows: PropTypes.array.isRequired, names: PropTypes.object }

function BudgetDialog({ row, onSaved, onClose }) {
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState({ total_usd: row.total_usd || '', monthly_usd: row.monthly_usd || '', enabled: row.has_budget ? row.enabled : true, notes: row.notes || '', reason: '' })
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { Budget.getBudget(row.project).then(setDetail).catch(reason => setError(Budget.budgetError(reason))) }, [row.project])
  const set = (name, value) => setForm(previous => ({ ...previous, [name]: value }))
  const spent = detail || row
  const reached = (cap, value) => String(cap).trim() !== '' && Number(value) >= Number(cap)
  const pauses = !form.enabled ? '' : reached(form.monthly_usd, spent.spent_month_usd - Number(spent.extra_month_usd || 0)) ? `${Budget.usd(spent.spent_month_usd)} this month`
    : reached(form.total_usd, spent.spent_total_usd) ? `${Budget.usd(spent.spent_total_usd)} in total` : ''
  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const saved = await Budget.saveBudget(row.project, { ...form, expected_revision: detail?.revision ?? row.revision })
      onSaved(saved)
    } catch (reason) { setError(Budget.budgetError(reason)); setBusy(false) }
  }
  return <Dialog title={`AI budget – ${row.project_code} ${row.project_name}`} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      <p>Set a total cap, a monthly cap (resets on the 1st), or both. At 100% AI calls for this project are paused until the budget is raised. Leave a cap blank for no cap of that kind.</p>
      {error && <p role="alert" className="aik-message aik-warning">{error}</p>}
      <fieldset disabled={busy}>
        <div className="aib-two">
          <label>Total budget (USD)<input inputMode="decimal" value={form.total_usd} onChange={e => set('total_usd', e.target.value)} placeholder="e.g. 500" /></label>
          <label>Monthly budget (USD)<input inputMode="decimal" value={form.monthly_usd} onChange={e => set('monthly_usd', e.target.value)} placeholder="e.g. 50" /></label>
        </div>
        <div className="aib-chips" role="group" aria-label="Monthly budget suggestions">{PRESETS.map(amount => <button key={amount} type="button" className={Number(form.monthly_usd) === amount ? 'aib-chip-on' : ''} onClick={() => set('monthly_usd', String(amount))}>${amount} a month</button>)}</div>
        {hasExtra(spent) && <p className="aib-muted">{Budget.usd(spent.extra_month_usd)} extra is added on top of the monthly budget until the end of this month.</p>}
        {pauses && <p className="aik-message aik-warning"><AlertTriangle size={16} />{pauses} is already spent, so saving this pauses AI for the project straight away.</p>}
        <label className="aik-check"><input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} /> Enforce the caps (pause AI at 100%)</label>
        <label>Notes<input maxLength={2000} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="e.g. Client-funded under PO 4500123" /></label>
        <label>Reason for this change (required, kept in the audit trail)<input required minLength={5} maxLength={2000} value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="e.g. FEED phase approved by PM" /></label>
      </fieldset>
      {detail && <div className="aib-facts">
        <span>Spent this month <strong>{Budget.usd(detail.spent_month_usd)}</strong></span>
        <span>Spent in total <strong>{Budget.usd(detail.spent_total_usd)}</strong></span>
      </div>}
      {detail?.month_by?.features?.length > 0 && <section className="aib-breakdown" aria-label="Where this month's spend went">
        <Breakdown title="By person" rows={detail.month_by.people} /><Breakdown title="By feature" rows={detail.month_by.features} names={FEATURES} /><Breakdown title="By AI model" rows={detail.month_by.models} />
      </section>}
      {detail?.history?.length > 0 && <details className="aib-history"><summary><History size={14} />Change history ({detail.history.length})</summary>
        <ul>{detail.history.map((item, index) => <li key={index}><strong>{when(item.at)}</strong> · {item.actor}: {historyText(item)} — “{item.reason}”</li>)}</ul>
      </details>}
      {detail?.recent_spend?.length > 0 && <details className="aib-history"><summary><CircleDollarSign size={14} />Recent AI spend</summary>
        <ul>{detail.recent_spend.map((item, index) => <li key={index}>{when(item.at)} · {FEATURES[item.source] || item.source} · {item.model || item.provider} · {item.user || '—'} · <strong>${item.cost_usd}</strong>{item.dedicated_key ? ' · project key' : ''}</li>)}</ul>
      </details>}
      <footer><button type="button" className="aik-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="aik-button aik-primary" disabled={busy || form.reason.trim().length < 5}>{busy && <Loader2 size={16} className="aik-spin" />}Save budget</button></footer>
    </form>
  </Dialog>
}
BudgetDialog.propTypes = { row: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }

function ExtraDialog({ row, request, onSaved, onClose }) {
  const [amount, setAmount] = useState(String(request ? Number(request.amount_usd) : suggestExtra(row)))
  const [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const value = Number(amount), valid = value > 0
  const left = leftAfter(row, valid ? value : 0)
  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try { onSaved(await Budget.addExtra(row.project, { amount_usd: amount, reason, expected_revision: row.revision, ...(request ? { request: request.id } : {}) })) }
    catch (problem) { setError(Budget.budgetError(problem)); setBusy(false) }
  }
  const effect = row.month_limit_usd === null ? 'It is added to the total cap.'
    : `It applies to this month only; the monthly cap goes back to ${Budget.usd(row.monthly_usd)} on the 1st.${row.total_usd === null ? '' : ' The total cap rises by the same amount.'}`
  return <Dialog title={`Add extra budget – ${row.project_code} ${row.project_name}`} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      {request && <p><strong>{request.by}</strong> asked for {Budget.usd(request.amount_usd)}: “{request.reason}”</p>}
      <p>{effect}</p>
      {error && <p role="alert" className="aik-message aik-warning">{error}</p>}
      <fieldset disabled={busy}>
        <label>Extra amount (USD)<input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <div className="aib-chips" role="group" aria-label="Amount suggestions">{PRESETS.map(item => <button key={item} type="button" className={value === item ? 'aib-chip-on' : ''} onClick={() => setAmount(String(item))}>+${item}</button>)}</div>
        <p className={left > 0 ? 'aib-muted' : 'aik-message aik-warning'} aria-live="polite">{left > 0 ? `${Budget.usd(left)} will be left to spend (now ${Budget.usd(row.remaining_usd)}).`
          : `AI stays paused: more than ${Budget.usd(-leftAfter(row, 0))} is needed to resume it.`}</p>
        <label>Reason (required, kept in the audit trail)<input required minLength={5} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Extra drawings before the FEED deadline" /></label>
      </fieldset>
      <footer><button type="button" className="aik-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="aik-button aik-primary" disabled={busy || !valid || reason.trim().length < 5}>{busy && <Loader2 size={16} className="aik-spin" />}{request ? 'Approve' : 'Add'} {valid ? Budget.usd(value) : ''}</button></footer>
    </form>
  </Dialog>
}
ExtraDialog.propTypes = { row: PropTypes.object.isRequired, request: PropTypes.object, onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }

function DeclineDialog({ request, onSaved, onClose }) {
  const [reason, setReason] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try { await Budget.declineExtra(request.project, request.id, reason); onSaved() } catch (problem) { setError(Budget.budgetError(problem)); setBusy(false) }
  }
  return <Dialog title={`Decline extra budget – ${request.project_code}`} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      <p><strong>{request.by}</strong> asked for {Budget.usd(request.amount_usd)}: “{request.reason}”</p>
      {error && <p role="alert" className="aik-message aik-warning">{error}</p>}
      <fieldset disabled={busy}><label>Reason (sent to {request.by})<input required minLength={5} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} /></label></fieldset>
      <footer><button type="button" className="aik-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="aik-button aik-danger" disabled={busy || reason.trim().length < 5}>Decline request</button></footer>
    </form>
  </Dialog>
}
DeclineDialog.propTypes = { request: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }

function BudgetTable({ rows, label, onEdit, onExtra }) {
  return <div className="aik-table-scroll" role="region" aria-label={label} tabIndex={0}>
    <table className="aib-table"><thead><tr><th>Project</th><th>Owner</th><th>Monthly cap</th><th>Total cap</th><th>Spent this month</th><th>Spent in total</th><th>Left</th><th>Used</th><th>Status</th><th><span className="aik-sr">Actions</span></th></tr></thead>
      <tbody>{rows.map(row => {
        const [state, tone] = Budget.BUDGET_STATES[row.state] || [row.state, '']
        const ai = row.ai_projects || []
        return <tr key={row.project}>
          <th scope="row">{ai.length ? ai.map(item => item.name).join(', ') : row.project_name}
            <small>{row.project_code}{ai.length > 0 && ai[0].name !== row.project_name ? ` · ${row.project_name}` : ''}</small></th>
          <td>{[...new Set(ai.map(item => item.owner))].join(', ') || '—'}</td>
          <td>{Budget.usd(row.monthly_usd)}{hasExtra(row) && <small>+{Budget.usd(row.extra_month_usd)} extra this month</small>}</td><td>{Budget.usd(row.total_usd)}</td>
          <td>{Budget.usd(row.spent_month_usd)}<small>{row.calls_month ? `${row.calls_month} AI call${row.calls_month === 1 ? '' : 's'}` : 'No AI use'}</small>
            {overPace(row) && <small className="aib-warn-text">About {Budget.usd(row.forecast_month_usd)} by month end</small>}</td>
          <td>{Budget.usd(row.spent_total_usd)}<small>{row.last_ai_use ? `Last used ${day(row.last_ai_use)}` : 'Never used'}</small></td>
          <td>{Budget.usd(row.remaining_usd)}</td>
          <td><UsageBar row={row} /></td>
          <td><span className={`aik-badge ${tone}`}>{state}</span></td>
          <td><div className="aik-row-actions">{canAddExtra(row) && <button type="button" onClick={() => onExtra(row)}><Plus size={13} /> Add extra<span className="aik-sr"> for {row.project_code}</span></button>}<button type="button" onClick={() => onEdit(row)}><Pencil size={13} /> {row.has_budget ? 'Edit' : 'Set budget'}<span className="aik-sr"> for {row.project_code}</span></button></div></td>
        </tr>
      })}</tbody></table>
  </div>
}
BudgetTable.propTypes = { rows: PropTypes.array.isRequired, label: PropTypes.string.isRequired, onEdit: PropTypes.func.isRequired, onExtra: PropTypes.func.isRequired }

export default function AIBudgets() {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true)
  const [search, setSearch] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('attention')
  const [editing, setEditing] = useState(null), [extra, setExtra] = useState(null), [declining, setDeclining] = useState(null), [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await Budget.listBudgets()) } catch (reason) { setError(Budget.budgetError(reason)) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const all = useMemo(() => data?.results || [], [data])
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const text = row => [row.project_code, row.project_name, ...(row.ai_projects || []).flatMap(item => [item.name, item.owner])].join(' ').toLowerCase()
    return all.filter(row => MATCH[filter](row) && (!needle || text(row).includes(needle))).sort(SORT[sort])
  }, [all, search, filter, sort])
  const sum = key => all.reduce((total, row) => total + Number(row[key] || 0), 0)
  const count = key => all.filter(MATCH[key]).length
  const unlinked = data?.unlinked || [], others = data?.other_budgets || [], requests = data?.requests || []
  const rowOf = request => [...all, ...others].find(row => row.project === request.project)
  const saved = (row, text) => {
    const merge = list => (list || []).map(item => item.project === row.project ? { ...item, ...row } : item)
    setData(previous => ({ ...previous, results: merge(previous.results), other_budgets: merge(previous.other_budgets) }))
    setEditing(null); setExtra(null); setNotice(text)
  }
  const answered = request => setData(previous => ({ ...previous, requests: previous.requests.filter(item => item.id !== request?.id) }))

  return <div className="aib">
    <div className="aib-summary">
      <div><span>RADAI Intelligence projects</span><strong>{data ? all.length + unlinked.length : '—'}</strong><small>{count('with')} with a budget</small></div>
      <div><span>Monthly caps</span><strong>{Budget.usd(data && sum('month_limit_usd'))}</strong></div>
      <div><span>AI spend this month</span><strong>{Budget.usd(data && sum('spent_month_usd'))}</strong></div>
      <div><span>AI spend elsewhere this month</span><strong>{Budget.usd(data && Number(data.unassigned_month_usd) + Number(data.other_month_usd))}</strong>
        <small>{Budget.usd(data?.unassigned_month_usd)} without a project, {Budget.usd(data?.other_month_usd)} on other projects</small></div>
      <div className={count('attention') ? 'aib-alert' : ''}><span>Need attention</span><strong>{data ? count('attention') : '—'}</strong><small>Near or over a cap</small></div>
    </div>
    {notice && <p role="status" className="aik-message aik-success">{notice}</p>}
    {error && <p role="alert" className="aik-message aik-warning"><AlertTriangle size={16} />{error}</p>}
    {requests.length > 0 && <div className="aik-card aib-requests">
      <header className="aib-toolbar"><h2>Extra budget requests ({requests.length})</h2></header>
      <ul>{requests.map(request => {
        const row = rowOf(request)
        return <li key={request.id}>
          <div><strong>{request.by}</strong> asks for <strong>{Budget.usd(request.amount_usd)}</strong> for {request.project_code} {request.project_name}
            <small>“{request.reason}” · {when(request.at)}{row?.state === 'exhausted' ? ' · AI is paused' : row?.remaining_usd ? ` · ${Budget.usd(row.remaining_usd)} left` : ''}</small></div>
          <button type="button" className="aik-button" onClick={() => setDeclining(request)}>Decline</button>
          <button type="button" className="aik-button aik-primary" disabled={!row || !canAddExtra(row)} title={row && canAddExtra(row) ? undefined : 'This project no longer has an enforced cap.'} onClick={() => setExtra({ row, request })}>Review</button>
        </li>
      })}</ul>
    </div>}
    <div className="aik-card">
      <header className="aib-toolbar">
        <h2>Project AI budgets</h2>
        <div className="aib-controls">
          <label className="aib-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Project, number or owner" aria-label="Search projects" /></label>
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by">{SORTS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
          <button type="button" className="aik-button" disabled={loading} onClick={load}><RefreshCw size={15} className={loading ? 'aik-spin' : ''} />Refresh</button>
        </div>
      </header>
      <div className="aib-chips aib-filters" role="group" aria-label="Show">{FILTERS.map(([value, text]) =>
        <button key={value} type="button" aria-pressed={filter === value} className={filter === value ? 'aib-chip-on' : ''} onClick={() => setFilter(value)}>{text} ({count(value)})</button>)}</div>
      {loading && !data ? <p className="aik-message" role="status">Loading budgets…</p>
        : rows.length ? <BudgetTable rows={rows} label="Project AI budgets" onEdit={setEditing} onExtra={row => setExtra({ row })} />
          : data && <p className="aib-empty">{all.length ? 'No projects match.' : 'No RADAI Intelligence project is linked to a project number yet.'}</p>}
    </div>
    {unlinked.length > 0 && <div className="aik-card aib-section">
      <header className="aib-toolbar"><h2>Not linked to a project number ({unlinked.length})</h2></header>
      <p className="aib-empty">A budget belongs to a project number. Once the owner links the project in RADAI Intelligence, you can set its budget here.</p>
      <ul className="aib-unlinked">{unlinked.map(row => <li key={row.id}><strong>{row.name}</strong><span>{row.owner}</span><span>{Budget.usd(row.spent_month_usd)} this month</span></li>)}</ul>
    </div>}
    {others.length > 0 && <div className="aik-card aib-section">
      <header className="aib-toolbar"><h2>Budgets on other projects ({others.length})</h2></header>
      <p className="aib-empty">These projects are not in RADAI Intelligence, but their budget still applies to AI features such as line lists.</p>
      <BudgetTable rows={others} label="Budgets on other projects" onEdit={setEditing} onExtra={row => setExtra({ row })} />
    </div>}
    <p className="aik-footnote">Spend is the provider cost RADAI records for each AI call, charged to the project the work belongs to. Owners and AI budget managers are notified at 50%, 80% and 100%.</p>
    {editing && <BudgetDialog row={editing} onClose={() => setEditing(null)} onSaved={row => saved(row, `Budget for ${row.project_code} saved.`)} />}
    {extra && <ExtraDialog row={extra.row} request={extra.request} onClose={() => setExtra(null)} onSaved={row => { answered(extra.request); saved(row, `Extra budget added for ${row.project_code}. ${Budget.usd(row.remaining_usd)} left to spend.`) }} />}
    {declining && <DeclineDialog request={declining} onClose={() => setDeclining(null)} onSaved={() => { answered(declining); setDeclining(null); setNotice(`Request for ${declining.project_code} declined.`) }} />}
  </div>
}
