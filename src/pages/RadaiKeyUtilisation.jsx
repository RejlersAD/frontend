import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Activity, CheckCircle2, CircleDollarSign, KeyRound, Loader2, PauseCircle, RefreshCw, AlertTriangle } from 'lucide-react'
import { BUDGET_STATES, askExtra, budgetError, getWorkspaceUtilisation, usd } from '../services/aiBudget.service'

// One "AI usage & budget" card for the project Overview: the project's AI budget (what is left, when AI pauses) and
// the live status of the AI keys it uses, from one API. Keys themselves are never sent to the browser.
const STATE = {
  ready: ['Available', 'ok'], project_key: ['Project key', 'ok'], busy: ['Busy (high demand)', 'warn'],
  limit: ['Rate limited', 'warn'], credit: ['Out of credit', 'bad'], credentials: ['Key rejected', 'bad'],
  not_configured: ['Not set up', 'off'], unavailable: ['Not responding', 'warn'],
  timeout: ['Too slow to answer', 'warn'], rejected: ['Request rejected', 'warn'],
  model_missing: ['Model not available', 'warn'],
}
const TONE = {
  ok: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  warn: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  bad: 'bg-[var(--rd-danger-soft)] text-[var(--rd-danger)]',
  off: 'bg-[var(--rd-surface-subtle)] text-[var(--rd-text-muted)]',
}
const ago = value => {
  if (!value) return '—'
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`
  return new Date(value).toLocaleDateString()
}
const tokens = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n || 0)

/** The project team asks an AI budget manager for extra budget; one request at a time. */
function ExtraBudget({ projectId, extra, muted, onAsked }) {
  const [open, setOpen] = useState(false), [amount, setAmount] = useState(''), [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try { await askExtra(projectId, { amount_usd: amount, reason }); setOpen(false); setAmount(''); setReason(''); await onAsked() }
    catch (problem) { setError(budgetError(problem)) } finally { setBusy(false) }
  }
  return <div className="mt-2 text-sm">
    {extra.paused && <p className="text-[var(--rd-danger)]">AI is paused for this project because its budget is used up.</p>}
    {extra.request ? <p className={muted}>{extra.request.by} asked for {usd(extra.request.amount_usd)} extra {ago(extra.request.at)}. Waiting for an AI budget manager.</p>
      : !open ? <button type="button" className="rd-btn mt-1" onClick={() => setOpen(true)}>Ask for extra budget</button>
        : <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium">Amount (USD)<input required autoFocus inputMode="decimal" className="rd-input mt-1 block w-28" value={amount} onChange={e => setAmount(e.target.value)} placeholder="50" /></label>
          <label className="min-w-[220px] flex-1 text-xs font-medium">What is it for?<input required minLength={5} maxLength={2000} className="rd-input mt-1 block w-full" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. 40 more P&amp;IDs to check" /></label>
          <button type="submit" className="rd-btn rd-btn-primary" disabled={busy || !(Number(amount) > 0) || reason.trim().length < 5}>Send request</button>
          <button type="button" className="rd-btn" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        </form>}
    {error && <p role="alert" className="mt-1 text-[var(--rd-danger)]">{error}</p>}
  </div>
}
ExtraBudget.propTypes = { projectId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, extra: PropTypes.object.isRequired, muted: PropTypes.string, onAsked: PropTypes.func.isRequired }

export default function RadaiKeyUtilisation({ project, card, muted }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [paused, setPaused] = useState(false)
  const timer = useRef(null)

  const load = useCallback(async signal => {
    setLoading(true)
    try { setData(await getWorkspaceUtilisation(project.id, signal)); setError('') }
    catch (reason) { if (!signal?.aborted) setError(reason?.response?.data?.detail || 'Live key status is unavailable.') }
    finally { if (!signal?.aborted) setLoading(false) }
  }, [project.id])

  // Refresh while the page is visible (the server suggests how often); stop when the tab is hidden.
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    const schedule = () => {
      clearTimeout(timer.current)
      if (paused || document.hidden) return
      timer.current = setTimeout(async () => { await load(controller.signal); schedule() }, (data?.refresh_seconds || 30) * 1000)
    }
    schedule()
    const onVisible = () => { if (!document.hidden) { load(controller.signal); schedule() } else clearTimeout(timer.current) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { controller.abort(); clearTimeout(timer.current); document.removeEventListener('visibilitychange', onVisible) }
  }, [load, paused, project.enterprise_project_id]) // eslint-disable-line react-hooks/exhaustive-deps

  const budget = data?.budget?.has_budget ? data.budget : null
  const budgetPct = Math.min(100, budget?.percent_used || 0)
  const budgetTone = budget?.state === 'exhausted' ? 'bg-[var(--rd-danger)]' : budget?.state === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
  return <div className={`${card} lg:col-span-3`} aria-label="AI usage and budget">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold"><Activity size={16} />AI usage &amp; budget
        {data?.project && <span className={`text-xs font-normal ${muted}`}>· {data.project.code}</span>}</div>
      <div className="flex items-center gap-2 text-xs">
        <span className={muted} aria-live="polite">{loading ? <Loader2 size={13} className="inline animate-spin" /> : data ? `Updated ${ago(data.generated_at)}` : ''}</span>
        <button type="button" className="rd-btn !px-2" onClick={() => setPaused(value => !value)} aria-pressed={paused} title={paused ? 'Resume live updates' : 'Pause live updates'}>
          {paused ? <RefreshCw size={14} /> : <PauseCircle size={14} />}<span className="sr-only">{paused ? 'Resume' : 'Pause'}</span></button>
        <button type="button" className="rd-btn !px-2" onClick={() => load()} disabled={loading} aria-label="Refresh now"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
      </div>
    </div>
    {error && <p className={`mt-2 text-sm ${muted}`}>{error}</p>}
    {data && <>
      {budget && <div className="mt-3 rounded-xl border border-[var(--rd-border-soft)] p-3" aria-label="AI budget">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-1.5 font-semibold"><CircleDollarSign size={15} />Budget</span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${budget.state === 'exhausted' ? 'bg-[var(--rd-danger-soft)] text-[var(--rd-danger)]' : 'bg-[var(--rd-surface-subtle)]'}`}>{(BUDGET_STATES[budget.state] || [budget.state])[0]}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--rd-surface-subtle)]" role="img" aria-label={`${budget.percent_used ?? 0}% of the AI budget used`}>
          <div className={`h-full rounded-full ${budgetTone}`} style={{ width: `${budgetPct}%` }} />
        </div>
        <p className={`mt-1.5 text-sm ${muted}`}>
          {budget.remaining_usd !== null ? <><strong className="text-[var(--rd-text)]">{usd(budget.remaining_usd)}</strong> left</> : 'No cap'}
          {budget.monthly_usd !== null && <> · this month {usd(budget.spent_month_usd)} of {usd(budget.month_limit_usd)}{Number(budget.extra_month_usd) > 0 && ` (includes ${usd(budget.extra_month_usd)} extra)`}</>}
          {budget.total_usd !== null && <> · total {usd(budget.spent_total_usd)} of {usd(budget.total_usd)}</>}
        </p>
      </div>}
      {data.extra?.can_ask && <ExtraBudget projectId={project.id} extra={data.extra} muted={muted} onAsked={load} />}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {data.providers.map(row => {
          const [label, tone] = STATE[row.state] || [row.state, 'off']
          return <div key={row.provider} className="rounded-xl border border-[var(--rd-border-soft)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{row.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[tone]}`}>{label}</span>
            </div>
            <p className={`mt-1 flex items-center gap-1 text-xs ${muted}`}><KeyRound size={12} />{row.key_label || 'No key'}{row.model ? ` · ${row.model}` : ''}</p>
            {row.retry_at && <p className="mt-1 text-xs text-[var(--rd-danger)]">Skipped until {new Date(row.retry_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
            {row.last_error && !row.retry_at && <p className="mt-1 text-xs text-amber-700">Last error: {(STATE[row.last_error.reason] || [row.last_error.reason])[0].toLowerCase()}{row.last_error.model ? ` (${row.last_error.model})` : ''} · {ago(row.last_error.at * 1000)}</p>}
            {row.busy_models?.length > 0 && <p className="mt-1 text-xs text-amber-700">Busy: {row.busy_models.join(', ')} (backup model answers)</p>}
            <div className={`mt-2 grid grid-cols-3 gap-1 text-center text-[11px] ${muted}`}>
              <div><div className="text-sm font-semibold text-[var(--rd-text)]">{row.calls_month}</div>calls</div>
              <div><div className="text-sm font-semibold text-[var(--rd-text)]">{tokens(row.tokens_month)}</div>tokens</div>
              <div><div className="text-sm font-semibold text-[var(--rd-text)]">{usd(row.cost_month_usd)}</div>this month</div>
            </div>
            <p className={`mt-1 text-[11px] ${muted}`}>Last call {ago(row.last_call_at)} · key test {row.last_test_status || 'not run'}</p>
          </div>
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-1"><CircleDollarSign size={14} /><strong>{usd(data.month_cost_usd)}</strong> <span className={muted}>this month · {data.month_calls} AI calls{data.scope === 'ai_project' ? ' (this AI project; link an enterprise project to track the whole project)' : ''}</span></span>
        {data.providers.every(row => ['credit', 'credentials', 'not_configured'].includes(row.state)) && <span className="flex items-center gap-1 text-[var(--rd-danger)]"><AlertTriangle size={14} />No AI provider can answer right now</span>}
        {data.providers.some(row => ['ready', 'project_key'].includes(row.state)) && <span className="flex items-center gap-1 text-emerald-700"><CheckCircle2 size={14} />AI available</span>}
      </div>
      {data.by_source.length > 0 && <p className={`mt-2 text-xs ${muted}`}>Where it went this month: {data.by_source.map(row => `${row.source} ${usd(row.cost_usd)} (${row.calls})`).join(' · ')}</p>}
      {data.recent.length > 0 && <details className="mt-2 text-xs"><summary className="cursor-pointer font-medium">Recent AI calls</summary>
        <ul className={`mt-1 space-y-0.5 ${muted}`}>{data.recent.map((row, index) => <li key={index}>{ago(row.at)} · {row.source} · {row.model || row.provider} · {tokens(row.tokens)} tokens · ${row.cost_usd}{row.project_key ? ' · project key' : ''}</li>)}</ul>
      </details>}
    </>}
  </div>
}

RadaiKeyUtilisation.propTypes = { project: PropTypes.object.isRequired, card: PropTypes.string, muted: PropTypes.string }
