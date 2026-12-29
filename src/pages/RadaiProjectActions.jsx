import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CheckCircle2, Download, Eye, FolderOpen, ListChecks, Loader2, Play, AlertTriangle } from 'lucide-react'
import * as Files from '../services/fileReplica.service'
import { CLOUD_CHOICES, PROJECT_ACTIONS } from '../config/projectFiles.config'

// The assistant PROPOSES actions as fenced ```radai_action {json}``` blocks; the person runs them here.
const ACTION_BLOCK = /```radai_(action|file)\s*([\s\S]*?)(?:```|$)/g

/** Split an answer into its readable text, the actions it proposes (unknown ops are ignored) and the file it prepared. */
export function splitActions(content) {
  const actions = []
  let file = null
  const text = String(content || '').replace(ACTION_BLOCK, (_, kind, body) => {
    try {
      const action = JSON.parse(body.trim())
      if (kind === 'file') file = file || action
      else if (action?.op === 'deliverable' && String(action.doc_id).toUpperCase() === 'PRO-010') actions.push({ ...action, op: 'line_list', pids: action.sources })
      else if (action && PROJECT_ACTIONS[action.op]) actions.push(action)
    } catch { /* not valid JSON: drop the block */ }
    return ''
  }).trim()
  return { text, actions, file }
}

const textList = (value, limit) => (Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).slice(0, limit) : [])
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

// "Auto" and "Free" let RADAI pick; any other model chosen in the chat reads the drawings for this request.
const chosenModel = model => (model && model.model_id && !['auto', 'free'].includes(model.provider) ? model : null)

function ActionCard({ action, enterpriseProjectId, workspaceId, conversationId, onOpenFiles, onPreview, model }) {
  const spec = PROJECT_ACTIONS[action.op]
  const [scope, setScope] = useState(null)
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef(null)
  const draft = action.op === 'deliverable' // any deliverable of the project; otherwise the line list
  const docId = draft ? String(action.doc_id || '').toUpperCase() : ''
  const check = action.check === true // compare an existing list with the drawings instead of drafting
  const against = typeof action.against === 'string' ? action.against : ''
  const [plan, setPlan] = useState(null)
  const [clouds, setClouds] = useState(CLOUD_CHOICES.some(row => row.value === action.clouds) ? action.clouds : 'all')
  const pids = textList(draft ? action.sources : action.pids, 40)
  // Files attached to this chat: saved into the project folder when the action runs.
  const attached = textList(action.attachments, 20)
  const title = plan ? `${check ? 'Check' : 'Draft'} ${plan.title} (${plan.doc_id})${check ? ' against the drawings' : ''}`
    : check ? `Check ${docId || 'the line list'} against the drawings` : draft ? `${spec.title} ${docId}` : spec.title

  // Find the project folder, and a job this conversation already started for the same request.
  useEffect(() => {
    let live = true
    if (!enterpriseProjectId) { setError('Link this AI project to an enterprise project first (Connections tab).'); return undefined }
    Files.findProjectScope(enterpriseProjectId).then(async ([match]) => {
      if (!live) return
      if (!match) { setError('This project has no project folder you can open.'); return }
      setScope(match)
      const jobs = await Files.listJobs(match.id)
      // Outside a chat (Files page) only a run that is still going is picked up.
      const same = jobs.find(row => row.kind === spec.kind && (conversationId ? String(row.origin?.conversation) === String(conversationId) : ['queued', 'running'].includes(row.status))
        && Boolean(row.params?.check) === check && (row.params?.against || '') === against
        && (draft ? row.params?.doc_id === docId && (row.params.focus || '') === String(action.focus || '') && pids.every(name => row.params?.sources?.includes(name.trim())) && attached.every(name => row.params?.sources?.some(path => path.endsWith(`/${name}`)))
          && (pids.length || attached.length || !row.params?.sources)
          : JSON.stringify(row.params?.pids || []) === JSON.stringify(pids)))
      if (live && same) setJob(same)
      if (draft || check) {
        const next = await Files.planDeliverable(match.id, { doc_id: docId || 'PRO-010', sources: pids, attachments: attached, check, against })
        if (live) setPlan(next)
      }
    }).catch(err => { if (live) setError(Files.replicaError(err)) })
    return () => { live = false }
  }, [enterpriseProjectId, conversationId, spec.kind]) // eslint-disable-line react-hooks/exhaustive-deps

  const poll = useCallback(id => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      try {
        const next = await Files.getJob(id)
        setJob(next)
        if (['queued', 'running'].includes(next.status)) poll(id)
      } catch (err) { setError(Files.replicaError(err)) }
    }, spec.pollMs)
  }, [spec.pollMs])
  useEffect(() => {
    if (job && ['queued', 'running'].includes(job.status)) poll(job.id)
    return () => clearTimeout(timer.current)
  }, [job?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // A run that finishes while the person watches opens its main result in the preview panel (not on a reload).
  const watched = useRef(false)
  const preview = file => onPreview?.(file, job?.result?.revision ? `${title} · Revision ${job.result.revision} · DRAFT` : title)
  useEffect(() => {
    if (['queued', 'running'].includes(job?.status)) watched.current = true
    else if (job?.status === 'completed' && watched.current && job.result?.files?.length) { watched.current = false; preview(job.result.files[0]) }
  }, [job?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    setBusy(true); setError('')
    try {
      const reader = chosenModel(model)
      const params = { ...(draft ? { doc_id: docId, legend: textList(action.legend, 3), columns: textList(action.columns, 25), ...(action.focus ? { focus: String(action.focus) } : {}) } : {}),
        ...(pids.length ? { [draft ? 'sources' : 'pids']: pids } : {}), ...(attached.length ? { attachments: attached } : {}),
        clouds, ...(check ? { check, ...(against ? { against } : {}) } : {}),
        ...(reader ? { model: { provider: reader.provider, model_id: reader.model_id } } : {}) }
      const started = await Files.startJob(scope.id, spec.kind, params, { ai_workspace: workspaceId, conversation: conversationId })
      setJob(started)
      if (['queued', 'running'].includes(started.status)) poll(started.id)
    } catch (err) { setError(Files.replicaError(err, 'The action could not be started.')) } finally { setBusy(false) }
  }
  const download = async file => {
    try {
      const blob = await Files.downloadEntry(file.id)
      const url = URL.createObjectURL(blob)
      const link = Object.assign(document.createElement('a'), { href: url, download: file.name })
      document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) { setError(Files.replicaError(err, 'The file could not be downloaded.')) }
  }

  const status = job?.status
  const progress = job?.progress || {}
  return <div className="mt-3 rounded-xl border border-[var(--rd-border-soft)] bg-[var(--rd-surface-subtle)] p-3 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-semibold"><ListChecks size={15} />{title}</p>
        {draft && plan && <p className="mt-0.5 text-xs text-[var(--rd-text-muted)]">{[
          plan.sources.length && `Reads ${plural(plan.sources.length, 'file')}: ${plan.sources.join(', ')}`,
          attached.length && `Attached: ${attached.join(', ')} (saved to ${plan.attachment_folder} first)`,
          textList(action.legend, 3).length && `Legend: ${textList(action.legend, 3).join(', ')}`,
          action.focus && `Only: ${action.focus}`,
          check ? `Checks ${plan.against}; saves a report to ${plan.folder}/Check. The list is not changed` : `saves ${plan.mode === 'table' ? 'an Excel list' : 'a Word document'} to ${plan.folder}`, 'DRAFT for engineering check',
        ].filter(Boolean).join(' · ')}</p>}
        {!draft && <p className="mt-0.5 text-xs text-[var(--rd-text-muted)]">{attached.length ? `Attached: ${attached.join(', ')} (saved to ${spec.pidFolderLabel} first)` : pids.length ? `${pids.length} P&ID${pids.length === 1 ? '' : 's'}: ${pids.join(', ')}` : spec.allLabel} · {check ? `checks ${plan?.against || 'the newest list'}, saves a report to ${spec.outputLabel} › Check` : `saves to ${spec.outputLabel}`} · DRAFT for engineering check</p>}
        {!job && draft && <p className="mt-0.5 text-xs text-[var(--rd-text-muted)]">{chosenModel(model) ? <>Every page is read by <strong>{chosenModel(model).label || chosenModel(model).model_id}</strong>. Change the model in the chat box to use another.</> : 'Model: Auto. The first AI model with a working key reads every page; choose a model in the chat box to pick one.'}</p>}
        {!job && !draft && <p className="mt-0.5 text-xs text-[var(--rd-text-muted)]">{chosenModel(model) ? <>Drawings read by <strong>{chosenModel(model).label || chosenModel(model).model_id}</strong> and the drawing text; lines found by both are marked “Confirmed twice”. Change the model in the chat box to use another.</> : model?.fallbackFrom ? `${model.fallbackFrom} could not answer just now (credit, key or busy), so the first AI model with a working key reads the drawings alongside the drawing text.` : 'Model: Auto. The first AI model with a working key reads every drawing alongside the drawing text; choose a model in the chat box to pick one.'}</p>}
      </div>
      {(!job || status === 'completed') && <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-[var(--rd-text-muted)]">Clouds on drawings
          <select className="rd-select mt-0.5 block" value={clouds} disabled={busy} title={CLOUD_CHOICES.find(row => row.value === clouds)?.hint} onChange={event => setClouds(event.target.value)}>
            {CLOUD_CHOICES.map(row => <option key={row.value} value={row.value}>{row.label}</option>)}</select></label>
        <button type="button" className={`rd-btn${job ? '' : ' rd-btn-primary'}`} disabled={!scope || busy || ((draft || check) && !plan)} onClick={run}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}{job ? 'Run again' : 'Run'}</button></div>}
    </div>
    {(!job || status === 'completed') && clouds !== 'all' && <p className="mt-1 text-xs text-[var(--rd-text-muted)]">{CLOUD_CHOICES.find(row => row.value === clouds)?.hint}</p>}
    {status && ['queued', 'running'].includes(status) && <p className="mt-2 flex items-center gap-2 text-xs" role="status"><Loader2 size={14} className="animate-spin" />
      {progress.total ? `Reading ${draft ? 'file' : 'P&ID'} ${Math.min((progress.done || 0) + 1, progress.total)} of ${progress.total}${progress.current ? `: ${progress.current}` : ''}…` : 'Starting…'} Drawings without readable text take several minutes.</p>}
    {status === 'completed' && job.result && <div className="mt-2 space-y-2" role="status">
      <p className="flex items-center gap-2 text-xs"><CheckCircle2 size={14} className="text-[var(--rd-success)]" />{job.result.check ? `${job.result.check.list} checked` : `Revision ${job.result.revision}`}: {plural(job.result.lines, job.result.unit || 'line')} from {plural(job.result.pids?.length || 0, draft ? 'file' : 'P&ID')}{job.params?.clouds ? ` · ${CLOUD_CHOICES.find(row => row.value === job.params.clouds)?.label.toLowerCase()}` : ''}{job.result.outside ? ` · ${job.result.outside} outside, on their own sheet` : ''}{job.result.archived?.length ? ` · previous revision moved to the archive` : ''}.</p>
      <ul className="space-y-1">{(job.result.pids || []).map(pid => <li key={pid.name} className="text-xs text-[var(--rd-text-muted)]">{pid.name}: {job.result.unit === 'section' ? '' : `${plural(pid.lines, job.result.unit || 'line')} · `}read by {pid.method}{pid.error ? ` · ${pid.error}` : ''}</li>)}</ul>
      <div className="flex flex-wrap gap-2">{(job.result.files || []).map(file => <span key={file.id} className="inline-flex gap-1">
        {onPreview && <button type="button" className="rd-btn rd-btn-primary" onClick={() => preview(file)} title={`Preview ${file.name}`}><Eye size={14} />{file.name}</button>}
        <button type="button" className="rd-btn" onClick={() => download(file)} aria-label={`Download ${file.name}`} title="Download">{onPreview ? <Download size={14} /> : <><Download size={14} />{file.name}</>}</button></span>)}
        {onOpenFiles && <button type="button" className="rd-btn" onClick={() => onOpenFiles(job.result.scope)}><FolderOpen size={14} />Open in Project files</button>}</div>
    </div>}
    {status === 'failed' && <p className="mt-2 flex items-start gap-2 text-xs text-[var(--rd-danger)]" role="alert"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{job.error || 'The action failed.'}</p>}
    {status === 'failed' && <button type="button" className="rd-btn mt-2" disabled={busy} onClick={() => { setJob(null); run() }}><Play size={14} />Run again</button>}
    {error && <p className="mt-2 text-xs text-[var(--rd-danger)]" role="alert">{error}</p>}
  </div>
}

ActionCard.propTypes = {
  action: PropTypes.shape({ op: PropTypes.string.isRequired, pids: PropTypes.array, attachments: PropTypes.array,
    doc_id: PropTypes.string, sources: PropTypes.array, legend: PropTypes.array, columns: PropTypes.array, focus: PropTypes.string,
    clouds: PropTypes.string, check: PropTypes.bool, against: PropTypes.string }).isRequired,
  enterpriseProjectId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  workspaceId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  conversationId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onOpenFiles: PropTypes.func,
  onPreview: PropTypes.func,
  model: PropTypes.shape({ provider: PropTypes.string, model_id: PropTypes.string, label: PropTypes.string, fallbackFrom: PropTypes.string }),
}

/** Proposed actions under an assistant answer. `model` is the model currently chosen in the chat box. */
export default function RadaiProjectActions({ actions, project, conversationId, onOpenFiles, onPreview, model }) {
  if (!actions?.length || !project) return null
  return actions.map((action, index) => <ActionCard key={`${action.op}-${index}`} action={action}
    enterpriseProjectId={project.enterprise_project_id} workspaceId={project.id} conversationId={conversationId} onOpenFiles={onOpenFiles} onPreview={onPreview} model={model} />)
}

RadaiProjectActions.propTypes = {
  actions: PropTypes.array, project: PropTypes.object, conversationId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onOpenFiles: PropTypes.func, onPreview: PropTypes.func,
  model: PropTypes.shape({ provider: PropTypes.string, model_id: PropTypes.string, label: PropTypes.string }),
}
