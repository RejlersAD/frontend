import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, CalendarClock, CalendarRange, CheckCircle2, ClipboardList, FileSpreadsheet, FolderOpen, Gauge, Loader2, PauseCircle, RefreshCw, Search, Upload } from 'lucide-react'
import { getAIRegister, importAIRegister, previewAIRegisterSchedule, seedAIRegister, updateAIRegisterRow } from '../services/radaiIntelligence.service'
import RadaiRegisterSchedule from './RadaiRegisterSchedule'

// Project > Register: the R: "Deliverables Register" kept live in RADAI for the linked project. Progress follows the
// workbook: earned % from status, planned = weight of deliverables past their planned finish, SPI = actual / planned.
const FILTERS = [['all', 'All'], ['open', 'Open'], ['late', 'Late'], ['hold', 'On hold'], ['soon', 'Due in 14 days'], ['issued', 'Issued'], ['files', 'R: mismatches']]
const ISSUED = ['ifr', 'ifa', 'ifc', 'afc', 'as_built']
const DONE = ['ifc', 'afc', 'as_built', 'na', 'void']
const spiTone = spi => (spi === null || spi === undefined ? '' : spi < 0.9 ? 'text-red-600' : spi < 0.95 ? 'text-amber-600' : 'text-emerald-600')
const pct = value => (value === null || value === undefined ? '—' : `${value}%`)

function Tile({ icon: Icon, label, value, hint, tone = '' }) {
  return <div className="min-w-0 rounded-xl border border-[var(--rd-border-soft)] p-3">
    <div className="flex items-center gap-1.5 text-xs text-[var(--rd-text-muted)]"><Icon size={13} aria-hidden="true" />{label}</div>
    <div className={`mt-1 text-lg font-semibold ${tone}`}>{value}</div>
    {hint && <div className="truncate text-[11px] text-[var(--rd-text-muted)]" title={hint}>{hint}</div>}
  </div>
}
Tile.propTypes = { icon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, value: PropTypes.node, hint: PropTypes.string, tone: PropTypes.string }

export default function RadaiEngineeringRegister({ project, card, muted }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [discipline, setDiscipline] = useState('')
  const [filter, setFilter] = useState('all')
  const fileInput = useRef(null)
  const xerInput = useRef(null)
  const [schedule, setSchedule] = useState(null)

  const load = useCallback(() => getAIRegister(project.id)
    .then(result => { setData(result); setError('') })
    .catch(err => { setData(null); setError(err?.response?.data?.detail || 'The register could not be loaded.') }), [project.id])
  useEffect(() => { load() }, [load, project.enterprise_project_id])

  const act = async (operation, message) => {
    setBusy(true); setError(''); setNotice('')
    try { const result = await operation(); await load(); setNotice(typeof message === 'function' ? message(result) : message) }
    catch (err) {
      const body = err?.response?.data
      setError((body && (body.detail || Object.values(body).flat().find(v => typeof v === 'string'))) || 'The change could not be saved.')
    } finally { setBusy(false) }
  }
  const save = (docId, field, value) => {
    const row = data.rows.find(item => item.doc_id === docId)
    if (!row || (row[field] ?? '') === (value ?? '')) return
    setBusy(true); setError('')
    updateAIRegisterRow(project.id, docId, { [field]: value })
      .then(result => setData(previous => ({ ...previous, summary: result.summary,
        rows: previous.rows.map(item => (item.doc_id === docId ? result.row : item)) })))
      .catch(err => setError(Object.values(err?.response?.data || {}).flat().find(v => typeof v === 'string') || 'The change could not be saved.'))
      .finally(() => setBusy(false))
  }
  const saveInfo = (field, value) => act(() => updateAIRegisterRow(project.id, 'info', { [field]: value }), 'Register details saved.')

  const rows = useMemo(() => {
    if (!data) return []
    const text = query.trim().toLowerCase()
    const soon = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
    const today = new Date().toISOString().slice(0, 10)
    return data.rows.filter(row => (!discipline || row.discipline === discipline)
      && (!text || `${row.doc_id} ${row.title} ${row.responsible}`.toLowerCase().includes(text))
      && (filter === 'all' || (filter === 'open' && !DONE.includes(row.status)) || (filter === 'late' && row.late)
        || (filter === 'hold' && row.on_hold) || (filter === 'issued' && ISSUED.includes(row.status))
        || (filter === 'files' && row.file_findings?.length)
        || (filter === 'soon' && !DONE.includes(row.status) && row.planned_finish && row.planned_finish >= today && row.planned_finish <= soon)))
  }, [data, query, discipline, filter])

  if (!project.enterprise_project_id) {
    return <div className={card}><div className="flex items-center gap-2 text-sm font-semibold"><ClipboardList size={16} />Engineering register</div>
      <p className={`mt-2 text-sm ${muted}`}>Link this AI project to a RADAI project in <strong>Connections</strong> to keep its deliverables register here: status, revisions, planned dates, progress, SPI, late and held deliverables.</p></div>
  }
  if (!data) {
    return <div className={card}>{error ? <p className={`text-sm ${muted}`}>{error}</p>
      : <p className={`flex items-center gap-2 text-sm ${muted}`} role="status"><Loader2 size={15} className="animate-spin" />Loading the register…</p>}</div>
  }
  const s = data.summary
  const editable = data.can_edit
  const importButton = editable && <>
    <input ref={fileInput} type="file" accept=".xlsx" className="hidden" onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (file) act(() => importAIRegister(project.id, file), result => `Imported ${file.name}: ${result.created} added, ${result.updated} updated${result.problems?.length ? `, ${result.problems.length} rows need a look` : ''}.`)
    }} />
    <button type="button" className="rd-btn" disabled={busy} onClick={() => fileInput.current?.click()}><Upload size={14} />Import register (.xlsx)</button>
  </>
  const scheduleButton = editable && data.rows.length > 0 && <>
    <input ref={xerInput} type="file" accept=".xer" className="hidden" onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''
      if (file) act(async () => setSchedule(await previewAIRegisterSchedule(project.id, file)), '')
    }} />
    <button type="button" className="rd-btn" disabled={busy} onClick={() => xerInput.current?.click()} title="Read a Primavera P6 .xer export, match its activities to these deliverables and review the dates before applying">
      {busy ? <Loader2 size={14} className="animate-spin" /> : <CalendarRange size={14} />}Import P6 schedule (.xer)</button>
  </>

  if (!data.rows.length) {
    return <div className={card}>
      <div className="flex items-center gap-2 text-sm font-semibold"><ClipboardList size={16} />Engineering register for {data.project.name}</div>
      <p className={`mt-1 max-w-2xl text-sm ${muted}`}>Start the register from the RADAI engineering standard (159 deliverables in 9 disciplines with their Needs and Feeds into), or import the project&apos;s <strong>Deliverables Register.xlsx</strong> from its R: folder (2. Project Management).</p>
      {error && <p className="mt-3 text-sm text-[var(--rd-danger)]" role="alert">{error}</p>}
      {editable ? <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="rd-btn rd-btn-primary" disabled={busy} onClick={() => act(() => seedAIRegister(project.id), result => `Register started with ${result.created} deliverables. Mark out-of-scope rows N/A and add planned dates.`)}><ClipboardList size={14} />Start from RADAI standard</button>
        {importButton}
      </div> : <p className={`mt-3 text-sm ${muted}`}>Someone with write access to the project can start it.</p>}
    </div>
  }

  return <div className="space-y-4">
    {schedule && <RadaiRegisterSchedule projectId={project.id} result={schedule} statuses={data.statuses} onClose={() => setSchedule(null)}
      onApplied={result => { setSchedule(null); load(); setNotice(`P6 schedule applied: ${result.updated} deliverable${result.updated === 1 ? '' : 's'} updated. Changes are in the audit log.`) }} />}
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold"><ClipboardList size={16} />Engineering register</div>
          <p className={`mt-0.5 text-xs ${muted}`}>{data.project.name}{data.project.code ? ` (${data.project.code})` : ''} · as of {data.as_of}{data.info.source_file ? ` · imported from ${data.info.source_file}` : data.info.source === 'standard' ? ' · from the RADAI standard' : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {scheduleButton}
          {importButton}
          <button type="button" className="rd-btn !px-2" onClick={load} disabled={busy} aria-label="Refresh register"><RefreshCw size={14} className={busy ? 'animate-spin' : ''} /></button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><span className={`whitespace-nowrap ${muted}`}>KOM date</span>
          <input type="date" className="rd-input !py-1" disabled={!editable || busy} defaultValue={data.info.kom_date || ''} key={`kom-${data.info.kom_date}`} onBlur={event => event.target.value !== (data.info.kom_date || '') && saveInfo('kom_date', event.target.value)} /></label>
        {data.info.team_project_managers?.length
          // The project team's Project Manager decides who uses RADAI Intelligence on this project.
          ? <span className="flex items-center gap-2"><span className={`whitespace-nowrap ${muted}`}>Project Manager</span>
              <strong>{data.info.team_project_managers.map(person => person.name).join(', ')}</strong>
              <span className={`text-xs ${muted}`}>from the project team</span></span>
          : <label className="flex items-center gap-2"><span className={`whitespace-nowrap ${muted}`}>Project Manager</span>
              <input className="rd-input !py-1" disabled={!editable || busy} defaultValue={data.info.typed_project_manager ?? data.info.project_manager} key={`pm-${data.info.project_manager}`} placeholder="Name" title="No one is marked Project Manager on the project team yet. Mark them in Project Control to let them manage access." onBlur={event => event.target.value !== (data.info.typed_project_manager ?? data.info.project_manager) && saveInfo('project_manager', event.target.value)} /></label>}
      </div>
      {data.server ? <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <FolderOpen size={13} className="text-[var(--rd-primary)]" aria-hidden="true" />
        <span>R: folder <strong>{data.server.folder}</strong></span>
        <span className={muted}>· last scan {data.server.last_scan ? new Date(data.server.last_scan).toLocaleString() : 'never'} · {data.server.files} files</span>
        {data.server.findings ? <button type="button" onClick={() => setFilter('files')} className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 hover:underline dark:bg-amber-950 dark:text-amber-200">{data.server.findings} register / R: mismatch{data.server.findings === 1 ? '' : 'es'} in {data.server.rows_with_findings} deliverable{data.server.rows_with_findings === 1 ? '' : 's'}</button>
          : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Register and R: files agree</span>}
      </p> : <p className={`mt-3 text-xs ${muted}`}>No R: folder is linked to this project yet. An administrator links it in File Server Replica; files are then checked against this register.</p>}
      {notice && <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300" role="status"><CheckCircle2 size={15} />{notice}</p>}
      {error && <p className="mt-3 text-sm text-[var(--rd-danger)]" role="alert">{error}</p>}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        <Tile icon={Gauge} label="Actual progress" value={pct(s.actual)} hint="Weight × earned % from status" />
        <Tile icon={CalendarClock} label="Planned to date" value={pct(s.planned)} hint={s.dated ? `${s.dated} of ${s.in_scope} rows have planned dates` : 'Add planned finish dates'} />
        <Tile icon={Gauge} label="SPI" value={s.spi ?? '—'} tone={spiTone(s.spi)} hint="Target 0.95 or more" />
        <Tile icon={CheckCircle2} label="Issued" value={`${s.issued} / ${s.in_scope}`} hint={`${s.complete} IFC / AFC / as-built`} />
        <Tile icon={AlertTriangle} label="Late" value={s.late} tone={s.late ? 'text-red-600' : ''} />
        <Tile icon={PauseCircle} label="On hold" value={s.holds} tone={s.holds ? 'text-amber-600' : ''} hint="Needs not issued yet" />
        <Tile icon={CalendarClock} label="Due in 14 days" value={s.due_soon} />
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
        {s.disciplines.map(d => <button type="button" key={d.discipline} onClick={() => setDiscipline(discipline === d.discipline ? '' : d.discipline)}
          className={`min-w-0 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--rd-surface-subtle)] ${discipline === d.discipline ? 'bg-[var(--rd-surface-subtle)]' : ''}`}>
          <div className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate font-medium">{d.discipline} <span className={muted}>({d.count})</span></span>
            <span className={muted}>{pct(d.actual)} of {pct(d.planned)}{d.late ? <span className="ml-1 text-red-600">· {d.late} late</span> : null}</span></div>
          <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--rd-surface-subtle)]">
            <div className="absolute inset-y-0 left-0 rounded-full bg-slate-300 dark:bg-slate-600" style={{ width: `${d.planned || 0}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-[var(--rd-primary)]" style={{ width: `${d.actual || 0}%` }} />
          </div>
        </button>)}
      </div>
    </div>

    <div className={card}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-xs"><span className="sr-only">Search deliverables</span>
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--rd-text-muted)]" />
          <input className="rd-input w-full !pl-8" placeholder="Search Doc ID, title or owner" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <select className="rd-input w-auto" aria-label="Discipline" value={discipline} onChange={event => setDiscipline(event.target.value)}>
          <option value="">All disciplines</option>{s.disciplines.map(d => <option key={d.discipline} value={d.discipline}>{d.discipline}</option>)}
        </select>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
          {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
            className={`rounded-full border px-2.5 py-1 text-xs ${filter === value ? 'border-[var(--rd-primary)] bg-[var(--rd-surface-subtle)] font-semibold text-[var(--rd-primary)]' : 'border-[var(--rd-border-soft)]'}`}>{label}</button>)}
        </div>
        <span className={`ml-auto text-xs ${muted}`}>{rows.length} of {data.rows.length}</span>
      </div>

      <div className="mt-3 max-h-[60vh] overflow-auto rounded-lg border border-[var(--rd-border-soft)]">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[var(--rd-surface-subtle)] text-xs text-[var(--rd-text-muted)]">
            <tr><th className="px-2 py-2">Doc ID</th><th className="px-2 py-2">Deliverable</th><th className="px-2 py-2">Status</th><th className="px-2 py-2">Rev</th>
              <th className="px-2 py-2">Planned finish</th><th className="px-2 py-2">Actual issue</th><th className="px-2 py-2">Responsible</th>{data.server && <th className="px-2 py-2">R: files</th>}<th className="px-2 py-2">Flags</th></tr>
          </thead>
          <tbody>
            {rows.map(row => <tr key={row.doc_id} className={`border-t border-[var(--rd-border-soft)] align-top ${['na', 'void'].includes(row.status) ? 'opacity-60' : ''}`}>
              <td className="whitespace-nowrap px-2 py-1.5 font-mono text-xs">{row.doc_id}</td>
              <td className="min-w-[260px] max-w-[420px] px-2 py-1.5"><div className="font-medium">{row.title}</div>
                <div className={`text-[11px] ${muted}`} title={`Needs: ${row.needs.join(', ') || '-'}\nFeeds into: ${row.feeds_into.join(', ') || '-'}`}>{row.discipline}{row.needs.length ? ` · needs ${row.needs.join(', ')}` : ''}</div>
                {row.file_findings?.map(text => <div key={text} className="mt-1 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-900 dark:bg-amber-950 dark:text-amber-100"><span className="font-semibold">R:</span> {text}</div>)}</td>
              <td className="px-2 py-1.5">{editable ? <select className="rd-input !py-1 text-xs" aria-label={`Status of ${row.doc_id}`} value={row.status} disabled={busy}
                onChange={event => save(row.doc_id, 'status', event.target.value)}>{data.statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select> : row.status_label}</td>
              <td className="px-2 py-1.5">{editable ? <input className="rd-input w-14 !py-1 text-xs" aria-label={`Revision of ${row.doc_id}`} defaultValue={row.rev} key={`rev-${row.doc_id}-${row.rev}`} disabled={busy}
                onBlur={event => save(row.doc_id, 'rev', event.target.value.trim())} /> : row.rev || '—'}</td>
              <td className="px-2 py-1.5">{editable ? <input type="date" className="rd-input !py-1 text-xs" aria-label={`Planned finish of ${row.doc_id}`} defaultValue={row.planned_finish || ''} key={`pf-${row.doc_id}-${row.planned_finish}`} disabled={busy}
                onBlur={event => save(row.doc_id, 'planned_finish', event.target.value || null)} /> : row.planned_finish || '—'}</td>
              <td className="px-2 py-1.5">{editable ? <input type="date" className="rd-input !py-1 text-xs" aria-label={`Actual issue of ${row.doc_id}`} defaultValue={row.actual_issue || ''} key={`ai-${row.doc_id}-${row.actual_issue}`} disabled={busy}
                onBlur={event => save(row.doc_id, 'actual_issue', event.target.value || null)} /> : row.actual_issue || '—'}</td>
              <td className="px-2 py-1.5">{editable ? <input className="rd-input w-36 !py-1 text-xs" aria-label={`Responsible for ${row.doc_id}`} defaultValue={row.responsible} key={`re-${row.doc_id}-${row.responsible}`} placeholder="Name" disabled={busy}
                onBlur={event => save(row.doc_id, 'responsible', event.target.value.trim())} /> : row.responsible || '—'}</td>
              {data.server && <td className="max-w-[260px] px-2 py-1.5 text-xs">
                {row.files?.working || row.files?.issued?.length ? <div title={[...(row.files.names || []), ...(row.files.issued || [])].join(', ')}>
                  {row.files.working} working{row.files.issued.length ? ` · ${row.files.issued.length} issued` : ''}</div> : <span className={muted}>—</span>}
              </td>}
              <td className="px-2 py-1.5 text-xs">
                {row.late && <span className="mr-1 inline-block rounded bg-red-50 px-1.5 py-0.5 text-red-700 dark:bg-red-950 dark:text-red-200">Late</span>}
                {row.on_hold && <span className="inline-block rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-200" title="Needs not issued yet">Waiting for {row.blocked_by.join(', ')}</span>}
              </td>
            </tr>)}
            {!rows.length && <tr><td colSpan={data.server ? 9 : 8} className={`px-2 py-6 text-center text-sm ${muted}`}>No deliverables match.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-xs ${muted}`}><FileSpreadsheet size={12} />Changes save as you leave each cell and are recorded in the audit log. R: keeps the official files; re-import the workbook to bring in changes made there.</p>
    </div>
  </div>
}

RadaiEngineeringRegister.propTypes = { project: PropTypes.object.isRequired, card: PropTypes.string, muted: PropTypes.string }
