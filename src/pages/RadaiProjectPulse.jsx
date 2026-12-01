import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import {
  Activity, CalendarClock, ClipboardList, ExternalLink, FileText, FolderOpen, Loader2, PackageOpen, RefreshCw, ShieldAlert,
  Sparkles, UserPlus, Wallet,
} from 'lucide-react'
import { addAIMember, getAIProjectPulse, importAIProjectDocument } from '../services/radaiIntelligence.service'

// Connections > Enterprise project link, put to work: a live pulse of the linked RADAI project, one-click reports
// (which start a chat with a project skill on), and smart setup (invite its team, add its documents as knowledge).
// Everything comes from the server's permission-checked snapshot; the link itself never grants access.
const TONE = {
  green: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  red: 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200',
}
const HEALTH_LABEL = { schedule: 'Schedule', cost: 'Cost', changes: 'Changes', engineering: 'Engineering' }
const REPORTS = [
  ['project_status_report', 'Weekly status report', FileText],
  ['project_change_impact', 'Change impact note', ShieldAlert],
  ['project_kickoff_brief', 'Kick-off brief', ClipboardList],
]
const number = (value, currency = '') => (value === null || value === undefined ? '—'
  : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}${currency ? ` ${currency}` : ''}`)

function Tile({ icon: Icon, label, value, hint }) {
  return <div className="min-w-0 rounded-xl border border-[var(--rd-border-soft)] p-3">
    <div className="flex items-center gap-1.5 text-xs text-[var(--rd-text-muted)]"><Icon size={13} aria-hidden="true" />{label}</div>
    <div className="mt-1 truncate text-lg font-semibold" title={String(value)}>{value}</div>
    {hint && <div className="truncate text-[11px] text-[var(--rd-text-muted)]" title={hint}>{hint}</div>}
  </div>
}
Tile.propTypes = { icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, value: PropTypes.node, hint: PropTypes.string }

function RecordList({ title, rows, render, empty }) {
  return <div className="min-w-0">
    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--rd-text-muted)]">{title}</div>
    {rows?.length ? <ul className="space-y-1 text-sm">{rows.map((row, index) => <li key={row.id || `${row.name}-${index}`} className="flex min-w-0 items-baseline gap-2">{render(row)}</li>)}</ul>
      : <p className="text-sm text-[var(--rd-text-muted)]">{empty}</p>}
  </div>
}
RecordList.propTypes = { title: PropTypes.string.isRequired, rows: PropTypes.array, render: PropTypes.func.isRequired, empty: PropTypes.string }

export default function RadaiProjectPulse({ project, isOwner, card, muted, busy, run, onStartChat, onProjectUpdated, onOpenFiles }) {
  const [pulse, setPulse] = useState(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState('')
  const [done, setDone] = useState({})

  const load = useCallback(() => {
    setLoading(true); setFailed('')
    return getAIProjectPulse(project.id)
      .then(setPulse)
      .catch(() => setFailed('The linked project could not be loaded right now.'))
      .finally(() => setLoading(false))
  }, [project.id])
  useEffect(() => { load() }, [load, project.enterprise_project_id])

  if (!project.enterprise_project_id) {
    return <div className={card}>
      <div className="flex items-center gap-2 text-sm font-semibold"><Activity size={16} />Project pulse</div>
      <p className={`mt-1 text-sm ${muted}`}>Link a RADAI project above and this AI project comes alive with it:</p>
      <ul className={`mt-2 list-disc space-y-1 pl-5 text-sm ${muted}`}>
        <li>a live pulse of schedule, cost, changes and procurement,</li>
        <li>chat answers from the project&apos;s live records, cited,</li>
        <li>one-click status reports, change impact notes and kick-off briefs,</li>
        <li>suggestions to invite its team and add its documents as knowledge.</li>
      </ul>
      <p className={`mt-2 text-xs ${muted}`}>Everyone only sees records their own RADAI access allows.</p>
    </div>
  }
  if (loading && !pulse) return <div className={card}><p className={`flex items-center gap-2 text-sm ${muted}`} role="status"><Loader2 size={15} className="animate-spin" />Loading the linked project…</p></div>
  if (failed) return <div className={card}><p className={`text-sm ${muted}`}>{failed}</p><button type="button" className="rd-btn mt-3" onClick={load}><RefreshCw size={14} />Try again</button></div>
  if (!pulse) return null
  if (!pulse.visible) return <div className={card}><div className="flex items-center gap-2 text-sm font-semibold"><Activity size={16} />Project pulse</div><p className={`mt-2 text-sm ${muted}`}>{pulse.reason}</p></div>

  const { overview: o, health = {}, schedule, changes, orders, requisitions, documents } = pulse.snapshot
  const suggestions = pulse.suggestions
  const invite = person => run(async () => {
    await addAIMember(project.id, { user_id: person.user_id, role: 'viewer' })
    setDone(previous => ({ ...previous, [`u${person.user_id}`]: true }))
    await onProjectUpdated()
  }, `${person.name} invited as viewer. They'll see it in Approvals.`)
  const addDocument = doc => run(async () => {
    await importAIProjectDocument(project.id, doc.id)
    setDone(previous => ({ ...previous, [`d${doc.id}`]: true }))
    await onProjectUpdated()
  }, `${doc.name} added to this project's knowledge.`)
  const openValue = (orders?.open_value || []).map(row => number(row.amount, row.currency)).join(' + ')

  return <div className={`${card} lg:col-span-2`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold"><Activity size={16} />Project pulse</div>
        <p className="mt-1 truncate text-base font-semibold" title={o.name}>{o.name}</p>
        <p className={`text-xs ${muted}`}>{[o.code, o.client, o.status?.replace('_', ' '), `as of ${pulse.snapshot.as_of}`].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {Object.entries(health).map(([key, value]) => <span key={key} title={value.reason}
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${TONE[value.state] || TONE.amber}`}>{HEALTH_LABEL[key] || key}: {value.reason}</span>)}
        {onOpenFiles && <button type="button" className="rd-btn" onClick={onOpenFiles} title="Folders and documents of this project (S3)"><FolderOpen size={14} />Project files</button>}
        <button type="button" className="rd-btn !px-2" onClick={load} disabled={loading} aria-label="Refresh project pulse"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
      </div>
    </div>

    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--rd-surface-subtle)]" aria-label={`Progress ${o.progress}%`}>
      <div className="h-full rounded-full bg-[var(--rd-primary)]" style={{ width: `${Math.min(100, Math.max(0, o.progress || 0))}%` }} />
    </div>

    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Tile icon={Activity} label="Progress" value={`${o.progress ?? 0}%`} hint={o.start_date ? `${o.start_date} → ${o.end_date || '?'}` : 'No dates set'} />
      <Tile icon={CalendarClock} label="Days left" value={o.days_left ?? '—'} hint={schedule ? `${schedule.overdue_milestone_count + schedule.overdue_task_count} overdue` : undefined} />
      <Tile icon={Wallet} label="Budget used" value={o.budget_used_percent !== null && o.budget_used_percent !== undefined ? `${o.budget_used_percent}%` : '—'} hint={`${number(o.spent, o.currency)} of ${number(o.budget, o.currency)}`} />
      <Tile icon={ShieldAlert} label="Open changes" value={changes ? changes.open_count : '—'} />
      <Tile icon={PackageOpen} label="Open POs" value={orders ? orders.open_count : 'No access'} hint={openValue || undefined} />
      <Tile icon={ClipboardList} label="Open PRs" value={requisitions ? requisitions.open_count : 'No access'} />
    </div>

    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <RecordList title="Milestones" rows={[...(schedule?.overdue_milestones || []).map(m => ({ ...m, late: true })), ...(schedule?.upcoming_milestones || [])].slice(0, 5)}
        empty="No open milestones." render={m => <><span className={`shrink-0 text-xs ${m.late ? 'font-semibold text-red-600' : muted}`}>{m.date}</span><span className="truncate">{m.name}</span></>} />
      <RecordList title="Open purchase orders and requisitions" rows={[...(orders?.items || []), ...(requisitions?.items || [])].slice(0, 5)}
        empty={orders || requisitions ? 'Nothing open.' : 'You have no procurement access.'}
        render={r => <><Link to={r.url} className="truncate text-[var(--rd-primary)] hover:underline" title={r.name}>{r.name}</Link><span className={`shrink-0 text-xs ${muted}`}>{r.status.replace('_', ' ')}</span></>} />
      <RecordList title="Change events" rows={changes?.items} empty="No open change events."
        render={c => <><span className="shrink-0 rounded bg-[var(--rd-surface-subtle)] px-1.5 text-[10px] uppercase">{c.severity}</span><span className="truncate">{c.name}</span></>} />
    </div>

    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--rd-border-soft)] pt-4">
      <span className={`mr-1 inline-flex items-center gap-1.5 text-sm ${muted}`}><Sparkles size={14} />Ask RADAI:</span>
      {REPORTS.map(([skillId, label, Icon]) => <button key={skillId} type="button" className="rd-btn" onClick={() => onStartChat(skillId)}><Icon size={14} />{label}</button>)}
      <span className={`text-xs ${muted}`}>Chats in this project use these live records, cited.</span>
    </div>

    {isOwner && suggestions && (suggestions.people.length > 0 || suggestions.documents.length > 0) && <div className="mt-4 grid gap-4 border-t border-[var(--rd-border-soft)] pt-4 md:grid-cols-2">
      <RecordList title="Project team not in this AI project" rows={suggestions.people} empty="Everyone on the project team is here."
        render={person => <><span className="min-w-0 flex-1 truncate" title={person.email}>{person.name} <span className={`text-xs ${muted}`}>{person.role.replace('_', ' ')}</span></span>
          <button type="button" className="rd-btn !py-1 text-xs" disabled={busy || done[`u${person.user_id}`]} onClick={() => invite(person)}><UserPlus size={13} />{done[`u${person.user_id}`] ? 'Invited' : 'Invite'}</button></>} />
      <RecordList title="Project documents not in knowledge" rows={suggestions.documents} empty="All project documents are already in knowledge."
        render={doc => <><span className="min-w-0 flex-1 truncate" title={doc.name}>{doc.name}</span>
          <button type="button" className="rd-btn !py-1 text-xs" disabled={busy || done[`d${doc.id}`]} onClick={() => addDocument(doc)}><FileText size={13} />{done[`d${doc.id}`] ? 'Added' : 'Add'}</button></>} />
    </div>}
    {documents && documents.count > 0 && !isOwner && <p className={`mt-3 text-xs ${muted}`}>{documents.count} project document{documents.count === 1 ? '' : 's'} on the linked project.</p>}
    <p className={`mt-3 flex items-center gap-1 text-xs ${muted}`}><ExternalLink size={12} />Read-only view of RADAI records you already have access to. The link never grants extra access.</p>
  </div>
}

RadaiProjectPulse.propTypes = {
  project: PropTypes.object.isRequired, isOwner: PropTypes.bool, card: PropTypes.string, muted: PropTypes.string,
  busy: PropTypes.bool, run: PropTypes.func.isRequired, onStartChat: PropTypes.func.isRequired, onProjectUpdated: PropTypes.func.isRequired,
  onOpenFiles: PropTypes.func,
}
