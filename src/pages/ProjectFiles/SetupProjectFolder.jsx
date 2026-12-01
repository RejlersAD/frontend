import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { FolderPlus, Link2, Loader2 } from 'lucide-react'
import { createProject, listProjects } from '../../services/projectControl.service'
import { updateAIProject } from '../../services/radaiIntelligence.service'
import { PROJECT_FILES_TEXT as TEXT } from '../../config/projectFiles.config'

/** "5901234 Pipeline FEED" -> {code: '5901234', name: 'Pipeline FEED'} (same numeric-prefix rule as the R: folders). */
export function splitProjectName(text) {
  const match = /^\s*([0-9][0-9A-Za-z.-]{2,49})(?:[\s_-]+(.*))?$/.exec(text || '')
  return match ? { code: match[1], name: (match[2] || '').trim() } : { code: '', name: (text || '').trim() }
}

const errorText = err => {
  const data = err?.response?.data
  if (typeof data?.detail === 'string') return data.detail
  if (data && typeof data === 'object') {
    if (data.code) return `Project number: ${[].concat(data.code).join(' ')} Use "Link an existing project" if it is the same project.`
    const first = Object.entries(data).find(([, value]) => value)
    if (first) return `${first[0]}: ${[].concat(first[1]).join(' ')}`
  }
  return 'The project folder could not be set up.'
}

/**
 * One click from the Files tab of an unlinked RAD Intelligence project: create the enterprise project (its
 * folder is built from the Project Setup Standard as it is created) or pick an existing one, then link it.
 */
export default function SetupProjectFolder({ aiProject, onLinked }) {
  const guess = splitProjectName(aiProject.name)
  const [mode, setMode] = useState('create')
  const [form, setForm] = useState({ code: guess.code, name: guess.name || aiProject.description?.slice(0, 120) || '', client_name: '' })
  const [existing, setExisting] = useState([])
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    listProjects({ page: 1, page_size: 200 })
      .then(result => {
        if (!live) return
        const rows = Array.isArray(result) ? result : result.results || []
        setExisting(rows)
        const same = guess.code && rows.find(row => String(row.code) === guess.code)
        if (same) { setMode('link'); setChoice(String(same.id)) }  // that number already exists: offer to link it
      })
      .catch(() => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      let projectId = Number(choice)
      if (mode === 'create') {
        const created = await createProject({ code: form.code.trim(), name: form.name.trim(), client_name: form.client_name.trim() })
        projectId = created.id
      }
      await updateAIProject(aiProject.id, { enterprise_project_id: projectId })
      await onLinked()
    } catch (err) { setError(errorText(err)); setBusy(false) }
  }

  const ready = mode === 'create' ? form.code.trim() && form.name.trim() : choice
  return <form className="pf-setup" onSubmit={submit}>
    <FolderPlus size={36} />
    <h3>{TEXT.setupTitle}</h3>
    <p className="pf-muted">{TEXT.setupIntro}</p>
    <div className="pf-setup-modes" role="radiogroup" aria-label="How to set up the folder">
      <label className={mode === 'create' ? 'pf-active' : ''}><input type="radio" name="pf-mode" checked={mode === 'create'} onChange={() => setMode('create')} /><FolderPlus size={15} />Create a new project</label>
      <label className={mode === 'link' ? 'pf-active' : ''}><input type="radio" name="pf-mode" checked={mode === 'link'} onChange={() => setMode('link')} /><Link2 size={15} />Link an existing project</label>
    </div>
    {mode === 'create' ? <div className="pf-setup-grid">
      <label>Project number<input className="pf-input" required maxLength={50} value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="5901234" /></label>
      <label>Project name<input className="pf-input" required maxLength={255} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Temperature Sensing for Sulphur Lines" /></label>
      <label className="pf-wide">Client (optional)<input className="pf-input" maxLength={255} value={form.client_name} onChange={e => setForm({ ...form, client_name: e.target.value })} placeholder="ADNOC Gas" /></label>
    </div> : <label className="pf-wide">Enterprise project
      <select className="pf-input" value={choice} onChange={e => setChoice(e.target.value)} required>
        <option value="">Choose a project</option>
        {existing.map(row => <option key={row.id} value={String(row.id)}>{row.code ? `${row.code} – ` : ''}{row.name}</option>)}
      </select></label>}
    {error && <p className="pf-error" role="alert">{error}</p>}
    <button type="submit" className="pf-button pf-primary" disabled={busy || !ready}>
      {busy ? <><Loader2 size={16} className="pf-spin" />Setting up the folder…</> : mode === 'create' ? 'Create project and set up folders' : 'Link and open its folder'}
    </button>
    <p className="pf-muted pf-small">{TEXT.setupNote}</p>
  </form>
}

SetupProjectFolder.propTypes = {
  aiProject: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, name: PropTypes.string, description: PropTypes.string }).isRequired,
  onLinked: PropTypes.func.isRequired,
}
