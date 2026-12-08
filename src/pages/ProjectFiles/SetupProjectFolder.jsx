import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CheckCircle2, Folder, FolderPlus, Loader2 } from 'lucide-react'
import { createProject, listProjects } from '../../services/projectControl.service'
import { updateAIProject } from '../../services/radaiIntelligence.service'
import { DEPARTMENTS_FIELD, departmentCatalogue, findProjectScope } from '../../services/fileReplica.service'
import { PROJECT_FILES_TEXT as TEXT, PROJECT_STATUS_LABELS } from '../../config/projectFiles.config'
import DepartmentPicker, { suggestDepartments } from './DepartmentPicker'

/** "5901234 Pipeline FEED" -> {code: '5901234', name: 'Pipeline FEED'} (same numeric-prefix rule as the R: folders). */
export function splitProjectName(text) {
  const match = /^\s*([0-9][0-9A-Za-z.-]{2,49})(?:[\s_-]+(.*))?$/.exec(text || '')
  return match ? { code: match[1], name: (match[2] || '').trim() } : { code: '', name: (text || '').trim() }
}

const errorText = err => {
  const data = err?.response?.data
  if (typeof data?.detail === 'string') return data.detail
  if (data && typeof data === 'object') {
    if (data.code) return /already exists/i.test(String(data.code)) ? TEXT.setupNumberTaken : `Project number: ${[].concat(data.code).join(' ')}`
    const first = Object.entries(data).find(([, value]) => value)
    if (first) return `${first[0]}: ${[].concat(first[1]).join(' ')}`
  }
  return 'The project folder could not be set up.'
}

const words = text => (text || '').toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2)

/** Projects the typed number or name could mean, best first: the number's first digits, or most words of the name. */
export function similarProjects(rows, { code, name }, limit = 4) {
  const number = code.trim().toLocaleLowerCase()
  const typed = [...new Set(words(name))]
  return rows.map(row => {
    const known = words(`${row.name} ${row.client_name || ''}`)
    const shared = typed.length ? typed.filter(word => known.some(other => other.startsWith(word))).length / typed.length : 0
    const sameStart = number.length > 1 && row.code.toLocaleLowerCase().startsWith(number)
    return { row, score: (sameStart ? 1 : 0) + (shared >= 0.6 ? shared : 0) }
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map(item => item.row)
}

async function allProjects() {
  const rows = []
  for (let page = 1; page <= 10; page += 1) {
    const result = await listProjects({ page })
    if (Array.isArray(result)) return result
    rows.push(...(result.results || []))
    if (!result.next) break
  }
  return rows
}

const details = row => [row.client_name, PROJECT_STATUS_LABELS[row.status], row.owner_name && `Owner: ${row.owner_name}`].filter(Boolean).join(' · ')

/**
 * Files tab of an unlinked RAD Intelligence project. One form: type the project number or name. A project already in
 * RADAI is recognised and its folder opened; any other number creates the enterprise project, whose folder is built
 * from the Project Setup Standard as it is created.
 */
export default function SetupProjectFolder({ aiProject, onLinked }) {
  const guess = splitProjectName(aiProject.name)
  const [form, setForm] = useState({ code: guess.code, name: guess.name || aiProject.description?.slice(0, 120) || '', client_name: '', start_date: '', end_date: '' })
  const [projects, setProjects] = useState(null)  // null while loading
  const [folder, setFolder] = useState(null)      // {id, name} of the recognised project's folder; name '' when there is none to open
  const [catalogue, setCatalogue] = useState({ departments: [], common_folders: 0 })
  const [chosen, setChosen] = useState([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const created = useRef(null)  // kept when only the linking failed, so "try again" does not create it twice
  const numberInput = useRef(null)

  useEffect(() => {
    let live = true
    allProjects().then(rows => { if (live) setProjects(rows.filter(row => row.code)) })
      .catch(() => { if (live) setProjects([]) })  // the server still refuses a number that is already used
    departmentCatalogue()
      .then(data => { if (live) { setCatalogue(data); setChosen(data.departments.map(row => row.name)) } })
      .catch(() => {})  // no list: the project gets every department, and can be changed later
    return () => { live = false }
  }, [])

  const set = field => event => { setError(''); setForm({ ...form, [field]: event.target.value }) }
  const number = form.code.trim().toLocaleLowerCase()
  const match = useMemo(() => (number && projects?.find(row => row.code.trim().toLocaleLowerCase() === number)) || null, [projects, number])
  const similar = useMemo(() => (match || !projects ? [] : similarProjects(projects, form)), [projects, match, form])
  const clients = useMemo(() => [...new Set((projects || []).map(row => row.client_name).filter(Boolean))].sort(), [projects])
  const matchId = match?.id

  useEffect(() => {
    if (!matchId) return undefined
    let live = true
    findProjectScope(matchId).then(([scope]) => { if (live) setFolder({ id: matchId, name: scope?.relative_path || '' }) }).catch(() => {})
    return () => { live = false }
  }, [matchId])

  const submit = async event => {
    event.preventDefault()
    setError('')
    try {
      let projectId = matchId
      if (!projectId && created.current?.code === number) projectId = created.current.id
      if (!projectId) {
        setBusy('Creating the project and its folders…')
        const fields = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value))
        const project = await createProject({
          ...fields, ...(chosen.length < catalogue.departments.length ? { custom_fields: { [DEPARTMENTS_FIELD]: chosen } } : {}),
        })
        created.current = { code: number, id: project.id }
        projectId = project.id
      }
      setBusy('Opening the project folder…')
      await updateAIProject(aiProject.id, { enterprise_project_id: projectId })
      await onLinked()
    } catch (err) { setError(errorText(err)); setBusy('') }
  }

  const ready = projects && (match || (number && form.name.trim() && (chosen.length || !catalogue.departments.length)))
  return <form className="pf-setup" onSubmit={submit}>
    <FolderPlus size={36} />
    <h3>{TEXT.setupTitle}</h3>
    <p className="pf-muted">{TEXT.setupIntro}</p>
    <fieldset className="pf-setup-grid" disabled={Boolean(busy)}>
      <label>Project number<input ref={numberInput} className="pf-input" required maxLength={50} autoComplete="off" value={form.code} onChange={set('code')} placeholder="5901234" /></label>
      <label>Project name<input className="pf-input" required maxLength={255} autoComplete="off" readOnly={Boolean(match)} value={match ? match.name : form.name} onChange={set('name')} placeholder="Temperature Sensing for Sulphur Lines" /></label>
      <div className="pf-wide" aria-live="polite">
        {!projects && <p className="pf-muted pf-small"><Loader2 size={13} className="pf-spin" /> Checking projects already in RADAI…</p>}
        {match && <div className="pf-setup-match">
          <CheckCircle2 size={18} />
          <div>
            <strong>{match.code} is already in RADAI</strong>
            <span>{details(match)}</span>
            {folder?.id === matchId && <span>{folder.name ? <><Folder size={13} /> {folder.name}</> : TEXT.setupNoFolder}</span>}
          </div>
          <button type="button" className="pf-link" onClick={() => { setForm({ ...form, code: '' }); numberInput.current?.focus() }}>Not this one</button>
        </div>}
        {similar.length > 0 && <div className="pf-setup-similar">
          <p className="pf-muted pf-small">Already in RADAI. Is it one of these?</p>
          {similar.map(row => <button key={row.id} type="button" onClick={() => { setError(''); setForm({ ...form, code: row.code }) }}>
            <strong>{row.code} {row.name}</strong><span>{details(row)}</span>
          </button>)}
        </div>}
      </div>
      {!match && <>
        <label className="pf-wide">Client (optional)<input className="pf-input" list="pf-setup-clients" maxLength={255} value={form.client_name} onChange={set('client_name')} placeholder="ADNOC Gas" /></label>
        <datalist id="pf-setup-clients">{clients.map(name => <option key={name} value={name} />)}</datalist>
        <div className="pf-wide pf-setup-dates">
          <label>Start date (optional)<input type="date" className="pf-input" max={form.end_date || undefined} value={form.start_date} onChange={set('start_date')} /></label>
          <label>Finish date (optional)<input type="date" className="pf-input" min={form.start_date || undefined} value={form.end_date} onChange={set('end_date')} /></label>
        </div>
        {catalogue.departments.length > 0 && <div className="pf-wide">
          <DepartmentPicker departments={catalogue.departments} commonFolders={catalogue.common_folders} value={chosen} onChange={setChosen} disabled={Boolean(busy)}
            suggestion={suggestDepartments(`${form.name} ${aiProject.name} ${aiProject.folder || ''}`, catalogue.departments)} />
          <p className="pf-muted pf-small">{TEXT.departmentsLater}</p>
        </div>}
      </>}
    </fieldset>
    {error && <p className="pf-error" role="alert">{error}</p>}
    <button type="submit" className="pf-button pf-primary" disabled={Boolean(busy) || !ready}>
      {busy ? <><Loader2 size={16} className="pf-spin" />{busy}</> : match ? `Use project ${match.code}` : number ? `Create project ${form.code.trim()}` : 'Enter a project number'}
    </button>
    <p className="pf-muted pf-small">{match ? TEXT.departmentsLink : TEXT.setupNote}</p>
  </form>
}

SetupProjectFolder.propTypes = {
  aiProject: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, name: PropTypes.string, description: PropTypes.string, folder: PropTypes.string }).isRequired,
  onLinked: PropTypes.func.isRequired,
}
