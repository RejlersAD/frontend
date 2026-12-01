import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ClipboardList, FileWarning, FolderInput, FolderOpen, Hourglass,
  Inbox, Loader2, RefreshCw, Sparkles, Trophy,
} from 'lucide-react'
import { getAIAdvisor } from '../services/radaiIntelligence.service'
import { moveEntry, replicaError } from '../services/fileReplica.service'

// Project Overview: next best actions for an engineering project, worked out from the register and the project
// folder (no AI cost). Each card says why, and opens the place to act: a folder in Files, or the Register.
const KIND = {
  late: [AlertTriangle, 'Late', 'text-red-600'], hold: [Hourglass, 'Waiting for inputs', 'text-amber-600'],
  soon: [CalendarClock, 'Due soon', 'text-amber-600'], input: [Inbox, 'Client documents', 'text-sky-700'],
  mismatch: [FileWarning, 'Register vs files', 'text-amber-700'], misplaced: [FolderInput, 'Tidy up', 'text-slate-600'],
  undated: [CalendarClock, 'Plan', 'text-red-600'], setup: [ClipboardList, 'Set up', 'text-slate-600'],
}
const PRIORITY = { 1: 'Do now', 2: 'This week', 3: 'Quick win' }
const tone = score => (score >= 85 ? 'text-emerald-600' : score >= 65 ? 'text-amber-600' : 'text-red-600')
const ring = score => (score >= 85 ? '#059669' : score >= 65 ? '#d97706' : '#dc2626')

export default function RadaiProjectAdvisor({ project, card, muted, onOpenFolder, onOpenTab }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('all')
  const [showAll, setShowAll] = useState(false)
  const [moved, setMoved] = useState(() => new Set())

  const load = useCallback(() => {
    setLoading(true)
    return getAIAdvisor(project.id).then(result => { setData(result); setError('') })
      .catch(err => setError(err?.response?.data?.detail || 'Recommendations are not available.'))
      .finally(() => setLoading(false))
  }, [project.id])
  useEffect(() => { if (project.enterprise_project_id) load() }, [load, project.enterprise_project_id])

  if (!project.enterprise_project_id) return null
  const act = item => {
    if (item.action === 'register' || (!item.path && item.kind === 'undated')) return onOpenTab?.('Register')
    if (item.action === 'files' || !item.path) return onOpenFolder?.('')
    return onOpenFolder?.(item.action === 'move' ? item.file_path.slice(0, item.file_path.lastIndexOf('/')) : item.path)
  }
  const moveThere = async item => {
    setNotice(''); setError('')
    try {
      await moveEntry(item.entry_id, item.path)
      setMoved(previous => new Set(previous).add(item.entry_id))
      setNotice(`Moved ${item.file_path.split('/').pop()} to ${item.path.split('/').slice(1).join('/')}.`)
    } catch (err) { setError(replicaError(err, 'The file could not be moved.')) }
  }
  const items = (data?.items || []).filter(item => !moved.has(item.entry_id)
    && (filter === 'all' || String(item.priority) === filter))
  const shown = showAll ? items : items.slice(0, 6)

  return <div className={`${card} lg:col-span-3`} aria-label="Next best actions">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {data && <div className="relative grid h-14 w-14 place-items-center" role="img" aria-label={`Project health ${data.score} of 100, ${data.grade}`}>
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--rd-surface-subtle)" strokeWidth="4" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke={ring(data.score)} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${data.score * 0.974} 100`} /></svg>
          <span className={`text-sm font-bold ${tone(data.score)}`}>{data.score}</span>
        </div>}
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} />Next best actions</div>
          {data && <p className={`text-xs ${muted}`}><span className={`font-semibold ${tone(data.score)}`}>{data.grade}</span>
            {data.progress?.spi !== null && data.progress?.spi !== undefined ? ` · SPI ${data.progress.spi}` : ''}
            {data.progress?.actual !== null && data.progress?.actual !== undefined ? ` · ${data.progress.actual}% earned of ${data.progress.planned ?? 0}% planned` : ''}
            {data.quick_wins ? ` · ${data.quick_wins} quick win${data.quick_wins === 1 ? '' : 's'}` : ''}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {[['all', 'All'], ['1', PRIORITY[1]], ['2', PRIORITY[2]], ['3', PRIORITY[3]]].map(([value, label]) =>
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
            className={`rounded-full border px-2.5 py-1 text-xs ${filter === value ? 'border-[var(--rd-primary)] font-semibold text-[var(--rd-primary)]' : 'border-[var(--rd-border-soft)]'}`}>{label}</button>)}
        <button type="button" className="rd-btn !px-2" onClick={load} disabled={loading} aria-label="Refresh recommendations"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
      </div>
    </div>
    {data?.penalties && Object.keys(data.penalties).length > 0 && <p className={`mt-2 text-[11px] ${muted}`} title="How the score is worked out: 100 minus these">
      Score: 100 {Object.entries(data.penalties).map(([kind, points]) => `− ${points} ${(KIND[kind] || [null, kind])[1].toLowerCase()}`).join(' ')}</p>}
    {notice && <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700" role="status"><CheckCircle2 size={14} />{notice}</p>}
    {error && <p className={`mt-2 text-sm ${muted}`}>{error}</p>}
    {!data && !error && <p className={`mt-3 flex items-center gap-2 text-sm ${muted}`}><Loader2 size={14} className="animate-spin" />Reading the register and project folder…</p>}
    {data && !items.length && <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700"><Trophy size={16} />Nothing needs attention{filter !== 'all' ? ' here' : ''}. Well done.</p>}
    <ul className="mt-3 grid gap-2 md:grid-cols-2">
      {shown.map((item, index) => {
        const [Icon, label, color] = KIND[item.kind] || [Sparkles, item.kind, '']
        return <li key={`${item.kind}-${item.doc_id}-${item.entry_id || index}`} className="flex min-w-0 flex-col rounded-xl border border-[var(--rd-border-soft)] p-3">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className={`flex items-center gap-1 font-semibold uppercase tracking-wide ${color}`}><Icon size={13} />{label}</span>
            <span className={muted}>{PRIORITY[item.priority]}</span>
          </div>
          <p className="mt-1 text-sm font-medium">{item.title}</p>
          <p className={`mt-0.5 text-xs ${muted}`}>{item.detail}</p>
          {item.checklist && <ul className={`mt-1 list-disc pl-5 text-xs ${muted}`}>{item.checklist.map(row => <li key={`${row.discipline}-${row.label}`}><span className="font-medium text-[var(--rd-text)]">{row.discipline}:</span> {row.label}</li>)}</ul>}
          <div className="mt-auto flex flex-wrap gap-2 pt-2">
            {item.action === 'move' && item.entry_id && item.path && <button type="button" className="rd-btn rd-btn-primary !py-1 text-xs" onClick={() => moveThere(item)}><FolderInput size={13} />Move there</button>}
            <button type="button" className="rd-btn !py-1 text-xs" onClick={() => act(item)}>
              {item.action === 'register' ? <><ClipboardList size={13} />Open register</> : item.action === 'upload' ? <><FolderOpen size={13} />Open folder to upload</> : <><FolderOpen size={13} />Open folder</>}<ArrowRight size={12} /></button>
          </div>
        </li>
      })}
    </ul>
    {items.length > 6 && <button type="button" className="mt-2 text-sm text-[var(--rd-primary)] hover:underline" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer' : `Show all ${items.length}`}</button>}
  </div>
}

RadaiProjectAdvisor.propTypes = {
  project: PropTypes.object.isRequired, card: PropTypes.string, muted: PropTypes.string,
  onOpenFolder: PropTypes.func, onOpenTab: PropTypes.func,
}
