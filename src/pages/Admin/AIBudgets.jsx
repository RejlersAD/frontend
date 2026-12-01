import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, CircleDollarSign, History, Loader2, Pencil, RefreshCw, Search, X } from 'lucide-react'
import * as Budget from '../../services/aiBudget.service'

const FILTERS = [['all', 'All projects'], ['with', 'With budget'], ['none', 'No budget'], ['near', 'Near limit'], ['out', 'Used up']]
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

function BudgetDialog({ row, onSaved, onClose }) {
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState({ total_usd: row.total_usd || '', monthly_usd: row.monthly_usd || '', enabled: row.has_budget ? row.enabled : true, notes: row.notes || '', reason: '' })
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { Budget.getBudget(row.project).then(setDetail).catch(reason => setError(Budget.budgetError(reason))) }, [row.project])
  const set = (name, value) => setForm(previous => ({ ...previous, [name]: value }))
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
        <label className="aik-check"><input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} /> Enforce the caps (pause AI at 100%)</label>
        <label>Notes<input maxLength={2000} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="e.g. Client-funded under PO 4500123" /></label>
        <label>Reason for this change (required, kept in the audit trail)<input required minLength={5} maxLength={2000} value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="e.g. FEED phase approved by PM" /></label>
      </fieldset>
      {detail && <div className="aib-facts">
        <span>Spent this month <strong>{Budget.usd(detail.spent_month_usd)}</strong></span>
        <span>Spent in total <strong>{Budget.usd(detail.spent_total_usd)}</strong></span>
      </div>}
      {detail?.history?.length > 0 && <details className="aib-history"><summary><History size={14} />Change history ({detail.history.length})</summary>
        <ul>{detail.history.map((item, index) => <li key={index}><strong>{when(item.at)}</strong> · {item.actor}: total {Budget.usd(item.before.total_usd)} → {Budget.usd(item.after.total_usd)}, monthly {Budget.usd(item.before.monthly_usd)} → {Budget.usd(item.after.monthly_usd)}{item.after.enabled === false ? ' (not enforced)' : ''} — “{item.reason}”</li>)}</ul>
      </details>}
      {detail?.recent_spend?.length > 0 && <details className="aib-history"><summary><CircleDollarSign size={14} />Recent AI spend</summary>
        <ul>{detail.recent_spend.map((item, index) => <li key={index}>{when(item.at)} · {item.source} · {item.model || item.provider} · {item.user || '—'} · <strong>${item.cost_usd}</strong>{item.dedicated_key ? ' · project key' : ''}</li>)}</ul>
      </details>}
      <footer><button type="button" className="aik-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="aik-button aik-primary" disabled={busy || form.reason.trim().length < 5}>{busy && <Loader2 size={16} className="aik-spin" />}Save budget</button></footer>
    </form>
  </Dialog>
}
BudgetDialog.propTypes = { row: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }

export default function AIBudgets() {
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true)
  const [search, setSearch] = useState(''), [filter, setFilter] = useState('all'), [editing, setEditing] = useState(null), [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setData(await Budget.listBudgets()) } catch (reason) { setError(Budget.budgetError(reason)) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (data?.results || []).filter(row => (!needle || `${row.project_code} ${row.project_name}`.toLowerCase().includes(needle))
      && (filter === 'all' || (filter === 'with' && row.has_budget) || (filter === 'none' && !row.has_budget)
        || (filter === 'near' && row.state === 'warning') || (filter === 'out' && row.state === 'exhausted')))
  }, [data, search, filter])
  const totals = useMemo(() => {
    const all = data?.results || []
    const sum = key => all.reduce((acc, row) => acc + Number(row[key] || 0), 0)
    return { budgeted: all.filter(row => row.has_budget).length, monthly: sum('monthly_usd'), spentMonth: sum('spent_month_usd'),
      out: all.filter(row => row.state === 'exhausted').length, near: all.filter(row => row.state === 'warning').length }
  }, [data])

  return <div className="aib">
    <div className="aib-summary">
      <div><span>Projects with a budget</span><strong>{totals.budgeted}</strong></div>
      <div><span>Monthly budgets allocated</span><strong>{Budget.usd(totals.monthly)}</strong></div>
      <div><span>AI spend this month (projects)</span><strong>{Budget.usd(totals.spentMonth)}</strong></div>
      <div><span>Outside any project, this month</span><strong>{Budget.usd(data?.unassigned_month_usd)}</strong></div>
      <div className={totals.out ? 'aib-alert' : ''}><span>Near limit / used up</span><strong>{totals.near} / {totals.out}</strong></div>
    </div>
    {notice && <p role="status" className="aik-message aik-success">{notice}</p>}
    {error && <p role="alert" className="aik-message aik-warning"><AlertTriangle size={16} />{error}</p>}
    <div className="aik-card">
      <header className="aib-toolbar">
        <h2>Project AI budgets</h2>
        <div className="aib-controls">
          <label className="aib-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search projects" aria-label="Search projects" /></label>
          <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Show">{FILTERS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
          <button type="button" className="aik-button" disabled={loading} onClick={load}><RefreshCw size={15} className={loading ? 'aik-spin' : ''} />Refresh</button>
        </div>
      </header>
      {loading && !data ? <p className="aik-message" role="status">Loading budgets…</p> : <div className="aik-table-scroll" role="region" aria-label="Project AI budgets" tabIndex={0}>
        <table><thead><tr><th>Project</th><th>Total cap</th><th>Monthly cap</th><th>Spent (month)</th><th>Spent (total)</th><th>Left</th><th>Used</th><th>Status</th><th><span className="aik-sr">Actions</span></th></tr></thead>
          <tbody>{rows.length ? rows.map(row => {
            const [label, tone] = Budget.BUDGET_STATES[row.state] || [row.state, '']
            return <tr key={row.project}>
              <th scope="row">{row.project_code}<small>{row.project_name}</small></th>
              <td>{Budget.usd(row.total_usd)}</td><td>{Budget.usd(row.monthly_usd)}</td>
              <td>{Budget.usd(row.spent_month_usd)}</td><td>{Budget.usd(row.spent_total_usd)}</td><td>{Budget.usd(row.remaining_usd)}</td>
              <td><UsageBar row={row} /></td>
              <td><span className={`aik-badge ${tone}`}>{label}</span></td>
              <td><div className="aik-row-actions"><button type="button" onClick={() => setEditing(row)}><Pencil size={13} /> {row.has_budget ? 'Edit' : 'Set budget'}<span className="aik-sr"> for {row.project_code}</span></button></div></td>
            </tr>
          }) : <tr><td colSpan={9} className="aib-muted">No projects match.</td></tr>}</tbody></table>
      </div>}
    </div>
    <p className="aik-footnote">Spend is the provider cost RADAI records for each AI call (RAD Intelligence chat and AI-vision line lists), charged to the project the work belongs to. Owners and AI budget managers are notified at 50%, 80% and 100%.</p>
    {editing && <BudgetDialog row={editing} onClose={() => setEditing(null)} onSaved={saved => {
      setData(previous => ({ ...previous, results: previous.results.map(row => row.project === saved.project ? saved : row) }))
      setEditing(null); setNotice(`Budget for ${saved.project_code} saved.`)
    }} />}
  </div>
}
