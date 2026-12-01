import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Activity, CheckCircle2, CircleDollarSign, KeyRound, Loader2, PauseCircle, RefreshCw, AlertTriangle } from 'lucide-react'
import { getWorkspaceUtilisation, usd } from '../services/aiBudget.service'

// Live status of the AI keys this project uses. Keys themselves are never sent to the browser.
const STATE = {
  ready: ['Available', 'ok'], project_key: ['Project key', 'ok'], busy: ['Busy (high demand)', 'warn'],
  limit: ['Rate limited', 'warn'], credit: ['Out of credit', 'bad'], credentials: ['Key rejected', 'bad'],
  not_configured: ['Not set up', 'off'], unavailable: ['Not responding', 'warn'],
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

  return <div className={`${card} lg:col-span-3`} aria-label="Live AI key utilisation">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold"><Activity size={16} />Live AI key utilisation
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
        {data.budget?.has_budget && <span className={muted}>Budget left: <strong className="text-[var(--rd-text)]">{usd(data.budget.remaining_usd)}</strong>{data.budget.state === 'exhausted' ? ' · AI paused' : ''}</span>}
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
