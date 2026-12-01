import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, CalendarRange, CheckCircle2, Loader2, Search, X } from 'lucide-react'
import { applyAIRegisterSchedule } from '../services/radaiIntelligence.service'

// Review of a Primavera P6 schedule (.xer) against the register: each proposed match with why it was made and
// what would change. Nothing is saved until the person applies the rows they ticked.
const FIELDS = [['planned_start', 'Planned start'], ['planned_finish', 'Planned finish'], ['actual_issue', 'Actual issue'], ['status', 'Status']]
const CONFIDENCE = {
  high: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  medium: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  low: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200',
}
const SHOW = [['changes', 'With changes'], ['all', 'All matches'], ['review', 'Medium / low confidence'], ['rows', 'Deliverables not found'], ['items', 'Schedule items not matched']]

export default function RadaiRegisterSchedule({ projectId, result, statuses, onApplied, onClose }) {
  const [chosen, setChosen] = useState(() => new Set(result.matches.filter(m => m.selected).map(m => m.doc_id)))
  const [show, setShow] = useState('changes')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = useRef(null)
  const statusLabel = useMemo(() => Object.fromEntries(statuses.map(s => [s.value, s.label])), [statuses])
  useEffect(() => {
    first.current?.focus()
    const onKey = event => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const text = query.trim().toLowerCase()
  const matches = result.matches.filter(m => (show === 'all' || (show === 'changes' && Object.keys(m.changes).length)
    || (show === 'review' && m.confidence !== 'high'))
    && (!text || `${m.doc_id} ${m.title} ${m.activity.name}`.toLowerCase().includes(text)))
  const s = result.summary
  const toggle = id => setChosen(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const tickShown = on => setChosen(previous => { const next = new Set(previous); matches.forEach(m => { if (Object.keys(m.changes).length) { if (on) next.add(m.doc_id); else next.delete(m.doc_id) } }); return next })
  const value = (field, v) => (field === 'status' ? statusLabel[v] || v : v) || '—'

  const apply = async () => {
    const rows = result.matches.filter(m => chosen.has(m.doc_id) && Object.keys(m.changes).length)
      .map(m => ({ doc_id: m.doc_id, ...Object.fromEntries(Object.entries(m.changes).map(([field, change]) => [field, change.to])) }))
    if (!rows.length) return
    setBusy(true); setError('')
    try { onApplied(await applyAIRegisterSchedule(projectId, result.file, rows)) }
    catch (err) {
      const body = err?.response?.data
      setError((body && (body.detail || Object.values(body).flat().find(v => typeof v === 'string'))) || 'The schedule could not be applied.')
      setBusy(false)
    }
  }
  const ticked = result.matches.filter(m => chosen.has(m.doc_id) && Object.keys(m.changes).length).length

  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3 sm:p-4" role="presentation"
    onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="reg-xer-title"
      className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-[var(--rd-border-soft)] bg-[var(--rd-surface,#fff)] p-4 shadow-xl sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="reg-xer-title" className="flex items-center gap-2 text-lg font-semibold"><CalendarRange size={18} />Bring in the P6 schedule</h2>
          <p className="mt-0.5 text-xs text-[var(--rd-text-muted)]">{result.file}{result.schedule.project ? ` · P6 project ${result.schedule.project}` : ''}{result.schedule.data_date ? ` · data date ${result.schedule.data_date}` : ''} · {result.schedule.activities} activities read as {result.schedule.items} deliverable-sized items</p>
        </div>
        <button ref={first} type="button" className="rd-btn !px-2" aria-label="Close" disabled={busy} onClick={onClose}><X size={16} /></button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div className="rounded-lg border border-[var(--rd-border-soft)] p-2"><div className="text-xs text-[var(--rd-text-muted)]">Matched</div><div className="font-semibold">{s.matched}<span className="text-xs font-normal text-[var(--rd-text-muted)]"> · {s.by_doc_id} by Doc ID</span></div></div>
        <div className="rounded-lg border border-[var(--rd-border-soft)] p-2"><div className="text-xs text-[var(--rd-text-muted)]">Would change</div><div className="font-semibold">{s.with_changes}</div></div>
        <div className="rounded-lg border border-[var(--rd-border-soft)] p-2"><div className="text-xs text-[var(--rd-text-muted)]">Deliverables not in schedule</div><div className="font-semibold">{s.rows_unmatched}</div></div>
        <div className="rounded-lg border border-[var(--rd-border-soft)] p-2"><div className="text-xs text-[var(--rd-text-muted)]">Schedule items not matched</div><div className="font-semibold">{s.items_unmatched}</div></div>
      </div>
      <p className="mt-2 text-xs text-[var(--rd-text-muted)]">Matched by Doc ID where the schedule carries it, otherwise by meaning (abbreviations such as MR, TBE, GA, MTO expanded; document type and WBS discipline must agree). Planned finish is the IFR step; status only moves forward. Check medium and low matches before applying.</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-xs"><span className="sr-only">Search</span>
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--rd-text-muted)]" />
          <input className="rd-input w-full !pl-8" placeholder="Search Doc ID, deliverable or activity" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
          {SHOW.map(([key, label]) => <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)}
            className={`rounded-full border px-2.5 py-1 text-xs ${show === key ? 'border-[var(--rd-primary)] bg-[var(--rd-surface-subtle)] font-semibold text-[var(--rd-primary)]' : 'border-[var(--rd-border-soft)]'}`}>{label}</button>)}
        </div>
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-lg border border-[var(--rd-border-soft)]">
        {show === 'rows' || show === 'items' ? <ul className="divide-y divide-[var(--rd-border-soft)] text-sm">
          {(show === 'rows' ? result.unmatched_rows.map(r => [r.doc_id, `${r.doc_id} · ${r.title}`, ''])
            : result.unmatched_items.map((i, n) => [`${n}`, i.name, i.path]))
            .filter(([, label, path]) => !text || `${label} ${path}`.toLowerCase().includes(text))
            .map(([key, label, path]) => <li key={key} className="px-3 py-1.5">{label}{path && <span className="ml-2 text-xs text-[var(--rd-text-muted)]">{path}</span>}</li>)}
          {!(show === 'rows' ? result.unmatched_rows : result.unmatched_items).length && <li className="px-3 py-6 text-center text-[var(--rd-text-muted)]">None.</li>}
        </ul> : <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[var(--rd-surface-subtle)] text-xs text-[var(--rd-text-muted)]">
            <tr><th className="w-8 px-2 py-2"><span className="sr-only">Apply</span></th><th className="px-2 py-2">Deliverable</th><th className="px-2 py-2">Schedule (P6)</th><th className="px-2 py-2">Match</th><th className="px-2 py-2">Change</th></tr>
          </thead>
          <tbody>
            {matches.map(m => {
              const changes = Object.entries(m.changes)
              return <tr key={m.doc_id} className="border-t border-[var(--rd-border-soft)] align-top">
                <td className="px-2 py-1.5"><input type="checkbox" aria-label={`Apply ${m.doc_id}`} disabled={!changes.length || busy} checked={chosen.has(m.doc_id) && changes.length > 0} onChange={() => toggle(m.doc_id)} /></td>
                <td className="min-w-[200px] px-2 py-1.5"><span className="font-mono text-xs">{m.doc_id}</span> <span className="font-medium">{m.title}</span><div className="text-[11px] text-[var(--rd-text-muted)]">{m.discipline}</div></td>
                <td className="min-w-[200px] px-2 py-1.5"><div>{m.activity.name}</div><div className="text-[11px] text-[var(--rd-text-muted)]" title={m.activity.codes.join(', ')}>{m.activity.path}{m.activity.steps > 1 ? ` · ${m.activity.steps} steps` : ''}</div></td>
                <td className="px-2 py-1.5"><span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${CONFIDENCE[m.confidence]}`} title={m.reasons.join('\n')}>
                  {m.method === 'doc_id' ? 'Doc ID' : `${m.confidence} · ${Math.round(m.score * 100)}%`}</span>
                  {m.reasons.length > 0 && <div className="mt-0.5 max-w-[220px] text-[11px] text-[var(--rd-text-muted)]">{m.reasons.join('; ')}</div>}</td>
                <td className="min-w-[220px] px-2 py-1.5 text-xs">{changes.length ? changes.map(([field, change]) => <div key={field}>
                  <span className="text-[var(--rd-text-muted)]">{FIELDS.find(f => f[0] === field)?.[1]}:</span> {value(field, change.from)} → <strong>{value(field, change.to)}</strong></div>)
                  : <span className="text-[var(--rd-text-muted)]">Already agrees</span>}</td>
              </tr>
            })}
            {!matches.length && <tr><td colSpan={5} className="px-2 py-6 text-center text-[var(--rd-text-muted)]">Nothing to show.</td></tr>}
          </tbody>
        </table>}
      </div>

      {error && <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--rd-danger)]" role="alert"><AlertTriangle size={15} />{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--rd-text-muted)]">{ticked} deliverable{ticked === 1 ? '' : 's'} ticked · <button type="button" className="underline" onClick={() => tickShown(true)}>tick shown</button> · <button type="button" className="underline" onClick={() => tickShown(false)}>clear shown</button></span>
        <div className="flex gap-2">
          <button type="button" className="rd-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="rd-btn rd-btn-primary" disabled={busy || !ticked} onClick={apply}>{busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}Apply {ticked} to the register</button>
        </div>
      </div>
    </div>
  </div>
}

RadaiRegisterSchedule.propTypes = {
  projectId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  result: PropTypes.object.isRequired, statuses: PropTypes.arrayOf(PropTypes.object).isRequired,
  onApplied: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired,
}
