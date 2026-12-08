import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import { Navigate, useLocation } from 'react-router-dom'
import {
  AlertTriangle, ArrowRightLeft, CheckCircle2, ChevronRight, Download, Eye, EyeOff, FileText, Folder, FolderOpen, FolderPlus, History, Layers, ListChecks,
  Loader2, MessageSquare, Pencil, RefreshCw, RotateCcw, Search, Settings2, Trash2, Upload, Users, X,
} from 'lucide-react'
import * as Files from '../../services/fileReplica.service'
import { CHANGE_LABELS, FILING_SHORTCUTS, PROJECT_FILES_PLACEMENT, PROJECT_FILES_TEXT as TEXT, UPLOAD_LIMITS } from '../../config/projectFiles.config'
import DepartmentPicker from './DepartmentPicker'
import SetupProjectFolder from './SetupProjectFolder'
import RadaiProjectActions from '../RadaiProjectActions'
import './ProjectFiles.css'

const sizeLabel = bytes => {
  if (!bytes) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`
}
const dateLabel = value => value ? new Date(value).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
const tail = (path, root) => path === root ? '' : path.slice(root.length + 1)

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Dialog({ title, onClose, children, busy }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  return <div className="pf-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <section className="pf-dialog" role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button type="button" className="pf-icon" aria-label="Close" disabled={busy} onClick={onClose}><X size={18} /></button></header>
      <div className="pf-dialog-body">{children}</div>
    </section>
  </div>
}

function NameDialog({ title, initial = '', action, onDone, onClose }) {
  const [name, setName] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('')
    try { await action(name.trim()); onDone() } catch (err) { setError(Files.replicaError(err)); setBusy(false) }
  }
  return <Dialog title={title} onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      <label className="pf-label" htmlFor="pf-name">Name</label>
      <input id="pf-name" className="pf-input" autoFocus value={name} onChange={event => setName(event.target.value)} maxLength={255} />
      {error && <p className="pf-error" role="alert">{error}</p>}
      <div className="pf-actions"><button type="button" className="pf-button" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="pf-button pf-primary" disabled={busy || !name.trim() || name.trim() === initial}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form>
  </Dialog>
}

/** Before an upload: files RADAI thinks belong elsewhere, each with its suggested folder (the person decides). */
function PlacementDialog({ scope, here, files, suggestions, onUpload, onClose }) {
  const [choice, setChoice] = useState(() => Object.fromEntries(files.map(file => [file.name, suggestions[file.name] ? 'suggested' : 'here'])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hereLabel = tail(here, scope.relative_path) || 'Project root'
  const submit = async () => {
    setBusy(true); setError('')
    try { await onUpload(files.map(file => ({ file, path: choice[file.name] === 'suggested' ? suggestions[file.name].path : here }))) }
    catch (err) { setError(Files.replicaError(err)); setBusy(false) }
  }
  return <Dialog title="Where should these go?" onClose={onClose} busy={busy}>
    <p className="pf-muted">RADAI read the file names and the project folders. Choose for each file; nothing is uploaded until you confirm.</p>
    <ul className="pf-placement">{files.map(file => {
      const advice = suggestions[file.name]
      return <li key={file.name}>
        <strong>{file.name}</strong>
        {advice ? <>
          <label className="pf-check"><input type="radio" name={`pf-place-${file.name}`} checked={choice[file.name] === 'suggested'} onChange={() => setChoice(c => ({ ...c, [file.name]: 'suggested' }))} />
            <span>{advice.folder}<small className="pf-muted"> · {advice.reason} ({advice.confidence})</small></span></label>
          <label className="pf-check"><input type="radio" name={`pf-place-${file.name}`} checked={choice[file.name] === 'here'} onChange={() => setChoice(c => ({ ...c, [file.name]: 'here' }))} />
            <span>Keep here: {hereLabel}</span></label>
          {advice.rename && <small className="pf-muted">Naming rule: {advice.rename}</small>}
        </> : <small className="pf-muted">Uploads here ({hereLabel}).</small>}
      </li>
    })}</ul>
    {error && <p className="pf-error" role="alert">{error}</p>}
    <div className="pf-actions"><button type="button" className="pf-button" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="button" className="pf-button pf-primary" disabled={busy} onClick={submit}>{busy ? 'Uploading…' : `Upload ${files.length} file${files.length === 1 ? '' : 's'}`}</button></div>
  </Dialog>
}

/** Add or remove a project's departments, or choose them for a folder that is not built yet (`project`). */
function DepartmentsDialog({ scope = null, project = null, onDone, onClose }) {
  const [rows, setRows] = useState(null)
  const [common, setCommon] = useState(null)
  const [value, setValue] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const scopeId = scope?.id
  useEffect(() => {
    let live = true
    const request = scopeId ? Files.scopeDepartments(scopeId).then(departments => ({ departments })) : Files.departmentCatalogue()
    request.then(data => {
      if (!live) return
      setRows(data.departments); setCommon(data.common_folders ?? null)
      setValue(data.departments.filter(row => !scopeId || row.included).map(row => row.name))
    }).catch(err => { if (live) setError(Files.replicaError(err, 'Departments could not be loaded.')) })
    return () => { live = false }
  }, [scopeId])
  const submit = async () => {
    setBusy(true); setError('')
    try { await onDone(scopeId ? await Files.changeDepartments(scopeId, value) : await Files.setupProjectFiles(project, value.length ? value : null)) }
    catch (err) { setError(Files.replicaError(err, 'Departments could not be saved.')); setBusy(false) }
  }
  const unchanged = scopeId && rows?.every(row => row.included === value.includes(row.name))
  const held = scopeId ? (rows || []).filter(row => row.files > 0 && !value.includes(row.name)) : []
  return <Dialog title={scopeId ? 'Departments' : 'Set up folders'} onClose={onClose} busy={busy}>
    {scopeId && <p className="pf-muted">{TEXT.departmentsChange}</p>}
    {rows ? rows.length > 0 && <DepartmentPicker departments={rows} commonFolders={common} value={value} onChange={setValue} disabled={busy} /> : !error && <p className="pf-muted"><Loader2 size={15} className="pf-spin" /> Loading…</p>}
    {held.length > 0 && <p className="pf-error" role="status">{held.map(row => row.name).join(', ')} will stay: people have put files there. Move or delete the files first.</p>}
    {error && <p className="pf-error" role="alert">{error}</p>}
    <div className="pf-actions"><button type="button" className="pf-button" onClick={onClose} disabled={busy}>Cancel</button>
      <button type="button" className="pf-button pf-primary" disabled={busy || !rows || (rows.length > 0 && !value.length) || Boolean(unchanged)} onClick={submit}>{busy ? 'Saving…' : scopeId ? 'Save' : 'Set up folders'}</button></div>
  </Dialog>
}

const departmentsNotice = result => [
  result.added.length && `Added ${result.added.join(', ')}.`, result.removed.length && `Moved ${result.removed.join(', ')} to the trash.`,
  result.kept.length && `Kept ${result.kept.map(row => row.name).join(', ')}: people have put files there.`,
].filter(Boolean).join(' ') || 'Departments saved.'

function MoveDialog({ scope, entry, onDone, onClose }) {
  const [path, setPath] = useState(scope.relative_path)
  const [folders, setFolders] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    Files.listFolder(scope.id, path, controller.signal)
      .then(items => setFolders(items.filter(item => item.is_directory && item.id !== entry.id)))
      .catch(err => { if (!controller.signal.aborted) setError(Files.replicaError(err)) })
    return () => controller.abort()
  }, [scope.id, path, entry.id])
  const submit = async () => {
    setBusy(true); setError('')
    try { await Files.moveEntry(entry.id, path); onDone() } catch (err) { setError(Files.replicaError(err)); setBusy(false) }
  }
  const parts = tail(path, scope.relative_path).split('/').filter(Boolean)
  return <Dialog title={`Move "${entry.name}"`} onClose={onClose} busy={busy}>
    <nav className="pf-crumbs" aria-label="Destination"><button type="button" onClick={() => setPath(scope.relative_path)}>Project root</button>{parts.map((part, index) => <span key={index}><ChevronRight size={13} /><button type="button" onClick={() => setPath([scope.relative_path, ...parts.slice(0, index + 1)].join('/'))}>{part}</button></span>)}</nav>
    <ul className="pf-picker">{folders.length ? folders.map(folder => <li key={folder.id}><button type="button" onClick={() => setPath(folder.relative_path)}><Folder size={16} />{folder.name}</button></li>) : <li className="pf-muted">No sub-folders here.</li>}</ul>
    {error && <p className="pf-error" role="alert">{error}</p>}
    <div className="pf-actions"><button type="button" className="pf-button" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="pf-button pf-primary" onClick={submit} disabled={busy || path === entry.parent_path}>{busy ? 'Moving…' : 'Move here'}</button></div>
  </Dialog>
}

function VersionsDialog({ entry, canEdit, onDone, onClose }) {
  const [versions, setVersions] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { Files.listVersions(entry.id).then(setVersions).catch(err => setError(Files.replicaError(err))) }, [entry.id])
  const restore = async version => {
    setBusy(version.id); setError('')
    try { await Files.restoreVersion(entry.id, version.id); onDone() } catch (err) { setError(Files.replicaError(err)); setBusy('') }
  }
  const download = async version => {
    try { saveBlob(await Files.downloadVersion(entry.id, version.id), entry.name) } catch (err) { setError(Files.replicaError(err)) }
  }
  return <Dialog title={`Versions of "${entry.name}"`} onClose={onClose} busy={Boolean(busy)}>
    {!versions && !error && <p className="pf-muted">Loading…</p>}
    {versions && <table className="pf-table"><thead><tr><th>Version</th><th>Saved</th><th>Size</th><th /></tr></thead><tbody>{versions.map(version => <tr key={version.id}>
      <td>v{version.number}{version.id === entry.current_version && <span className="pf-pill pf-ok">Current</span>}</td><td>{dateLabel(version.created_at)}</td><td>{sizeLabel(version.size_bytes)}</td>
      <td className="pf-row-actions"><button type="button" className="pf-icon" title="Download this version" aria-label={`Download version ${version.number}`} onClick={() => download(version)}><Download size={16} /></button>{canEdit && version.id !== entry.current_version && <button type="button" className="pf-button" disabled={Boolean(busy)} onClick={() => restore(version)}>{busy === version.id ? 'Restoring…' : 'Restore'}</button>}</td>
    </tr>)}</tbody></table>}
    {canEdit && <p className="pf-muted">Restoring saves the old content as a new version, so no history is lost.</p>}
    {error && <p className="pf-error" role="alert">{error}</p>}
  </Dialog>
}

function AccessDialog({ scope, onClose }) {
  const [grants, setGrants] = useState([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [role, setRole] = useState('viewer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(() => Files.listGrants(scope.id).then(setGrants).catch(err => setError(Files.replicaError(err))), [scope.id])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); return undefined }
    const controller = new AbortController()
    const timer = setTimeout(() => Files.searchEmployees(query, controller.signal)
      .then(data => setResults((data.results || data || []).filter(item => item.user_id).slice(0, 8)))
      .catch(() => {}), 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query])
  const run = async operation => {
    setBusy(true); setError('')
    try { await operation(); await load(); setQuery(''); setResults([]) } catch (err) { setError(Files.replicaError(err)) } finally { setBusy(false) }
  }
  return <Dialog title={`Access to ${scope.relative_path}`} onClose={onClose} busy={busy}>
    <p className="pf-muted">Administrators always have full control. Project members get their default access. Viewers can open files, contributors can also upload, editors can also rename, move and delete.</p>
    <div className="pf-grant-form">
      <input className="pf-input" placeholder="Search employees by name or email" value={query} onChange={event => setQuery(event.target.value)} aria-label="Search employees" />
      <select className="pf-input" value={role} onChange={event => setRole(event.target.value)} aria-label="Role"><option value="viewer">Viewer</option><option value="contributor">Contributor</option><option value="editor">Editor</option></select>
    </div>
    {results.length > 0 && <ul className="pf-picker">{results.map(person => <li key={person.user_id}><button type="button" disabled={busy} onClick={() => run(() => Files.grantAccess(scope.id, person.user_id, role))}><Users size={16} />{`${person.first_name || ''} ${person.last_name || ''}`.trim() || person.email}<span className="pf-muted">{person.email}</span></button></li>)}</ul>}
    <table className="pf-table"><thead><tr><th>Person</th><th>Role</th><th>Granted by</th><th /></tr></thead><tbody>
      {grants.length ? grants.map(grant => <tr key={grant.id}><td>{grant.user_detail?.name}<div className="pf-muted">{grant.user_detail?.email}</div></td>
        <td><select className="pf-input" value={grant.role} disabled={busy} onChange={event => run(() => Files.grantAccess(scope.id, grant.user, event.target.value))} aria-label={`Role for ${grant.user_detail?.name}`}><option value="viewer">Viewer</option><option value="contributor">Contributor</option><option value="editor">Editor</option></select></td>
        <td>{grant.granted_by_name || '—'}</td><td><button type="button" className="pf-button pf-danger" disabled={busy} onClick={() => run(() => Files.revokeAccess(scope.id, grant.user))}>Remove</button></td></tr>)
        : <tr><td colSpan={4} className="pf-muted">No extra people yet.</td></tr>}
    </tbody></table>
    {error && <p className="pf-error" role="alert">{error}</p>}
  </Dialog>
}

function HistoryDialog({ scope, onClose }) {
  const [changes, setChanges] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { Files.listChanges(scope.id).then(setChanges).catch(err => setError(Files.replicaError(err))) }, [scope.id])
  return <Dialog title="Change history" onClose={onClose}>
    {!changes && !error && <p className="pf-muted">Loading…</p>}
    {changes && (changes.length ? <ul className="pf-history">{changes.map(change => <li key={change.id}>
      <strong>{CHANGE_LABELS[change.action] || change.action}</strong> <span>{tail(change.path, scope.relative_path) || 'project folder'}</span>
      {change.detail?.previous_path && <span className="pf-muted"> (was {tail(change.detail.previous_path, scope.relative_path)})</span>}
      {change.detail?.email && <span className="pf-muted"> {change.detail.email}{change.detail.role ? ` as ${change.detail.role}` : ''}</span>}
      <div className="pf-muted">{change.actor_name} · {dateLabel(change.created_at)}</div></li>)}</ul> : <p className="pf-muted">No changes yet.</p>)}
    {error && <p className="pf-error" role="alert">{error}</p>}
  </Dialog>
}

// Explorer-style tree: the project's folders, each expandable to its sub-folders (loaded on demand).
function FolderTree({ scope, path, revision, onOpen }) {
  const root = scope.relative_path
  const [children, setChildren] = useState({})
  const [expanded, setExpanded] = useState(() => new Set([root]))
  const [loading, setLoading] = useState(() => new Set())
  const loaded = useRef(new Set())

  const load = useCallback(async folder => {
    setLoading(previous => new Set(previous).add(folder))
    try {
      const items = await Files.listFolder(scope.id, folder)
      loaded.current.add(folder)
      setChildren(previous => ({ ...previous, [folder]: items.filter(item => item.is_directory) }))
    } catch { setChildren(previous => ({ ...previous, [folder]: previous[folder] || [] })) }
    finally { setLoading(previous => { const next = new Set(previous); next.delete(folder); return next }) }
  }, [scope.id])

  // Open the current folder's ancestors so the tree always shows where you are.
  useEffect(() => {
    const parts = tail(path, root).split('/').filter(Boolean)
    const chain = [root, ...parts.map((_, index) => [root, ...parts.slice(0, index + 1)].join('/'))]
    setExpanded(previous => new Set([...previous, ...chain.slice(0, -1)]))
    chain.slice(0, -1).forEach(folder => { if (!loaded.current.has(folder)) load(folder) })
  }, [path, root, load])

  // After a change, reload every folder already shown.
  useEffect(() => {
    const folders = loaded.current.size ? [...loaded.current] : [root]
    loaded.current = new Set()
    folders.forEach(load)
  }, [revision, root, load])

  const toggle = folder => {
    setExpanded(previous => {
      const next = new Set(previous)
      if (next.has(folder)) next.delete(folder)
      else { next.add(folder); if (!loaded.current.has(folder)) load(folder) }
      return next
    })
  }

  const branch = (folder, depth) => (children[folder] || []).map(item => {
    const open = expanded.has(item.relative_path)
    const kids = children[item.relative_path]
    const leaf = kids && kids.length === 0
    return <li key={item.id} role="treeitem" aria-expanded={leaf ? undefined : open} aria-selected={item.relative_path === path}>
      <div className={`pf-tree-row${item.relative_path === path ? ' pf-current' : ''}`} style={{ paddingLeft: 6 + depth * 14 }}>
        <button type="button" className="pf-tree-twisty" aria-label={open ? `Collapse ${item.name}` : `Expand ${item.name}`} disabled={leaf} onClick={() => toggle(item.relative_path)}>
          {loading.has(item.relative_path) ? <Loader2 size={13} className="pf-spin" /> : leaf ? null : <ChevronRight size={13} className={open ? 'pf-open' : ''} />}
        </button>
        <button type="button" className="pf-tree-name" title={item.name} onClick={() => onOpen(item.relative_path)}>
          {open && !leaf ? <FolderOpen size={15} className="pf-folder" /> : <Folder size={15} className="pf-folder" />}<span>{item.name}</span>
        </button>
      </div>
      {open && kids && kids.length > 0 && <ul role="group">{branch(item.relative_path, depth + 1)}</ul>}
    </li>
  })

  return <nav className="pf-tree" aria-label="Folders">
    <div className={`pf-tree-row pf-tree-root${path === root ? ' pf-current' : ''}`}>
      <button type="button" className="pf-tree-name" onClick={() => onOpen(root)}><FolderOpen size={15} className="pf-folder" /><span>{scope.source_purpose === 'standard' ? 'Standard' : 'Project root'}</span></button>
    </div>
    {loading.has(root) && !children[root] ? <p className="pf-muted pf-small"><Loader2 size={13} className="pf-spin" /> Loading folders…</p>
      : <ul role="tree" aria-label="Folder tree">{branch(root, 0)}</ul>}
  </nav>
}

const startPath = (scope, initialPath) => (initialPath && (initialPath === scope.relative_path || initialPath.startsWith(`${scope.relative_path}/`)) ? initialPath : scope.relative_path)

function Browser({ scope, isAdmin, onChanged, initialPath = '' }) {
  const [path, setPath] = useState(() => startPath(scope, initialPath))
  const [items, setItems] = useState([])
  const [trashMode, setTrashMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState(null)
  const [uploading, setUploading] = useState(null)
  const [filter, setFilter] = useState('')
  const [revision, setRevision] = useState(0)
  const fileInput = useRef(null)
  const canEdit = Boolean(scope.can_edit)
  const canUpload = Boolean(scope.can_upload ?? scope.can_edit)

  useEffect(() => { setPath(startPath(scope, initialPath)); setTrashMode(false) }, [scope.id, scope.relative_path, initialPath]) // eslint-disable-line react-hooks/exhaustive-deps
  const load = useCallback(signal => {
    setLoading(true); setError('')
    const request = trashMode ? Files.listTrash(scope.id, signal) : Files.listFolder(scope.id, path, signal)
    return request.then(setItems).catch(err => { if (!signal?.aborted) setError(Files.replicaError(err)) })
      .finally(() => { if (!signal?.aborted) setLoading(false) })
  }, [scope.id, path, trashMode])
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort() }, [load])

  const done = message => { setDialog(null); setNotice(message); load(); setRevision(value => value + 1); onChanged?.() }
  const openFolder = folder => { setTrashMode(false); setFilter(''); setPath(folder) }
  const act = async (operation, message) => {
    setError(''); setNotice('')
    try { await operation(); done(message) } catch (err) { setError(Files.replicaError(err)) }
  }
  const upload = async fileList => {
    if (!fileList?.length) return
    const tooBig = Array.from(fileList).filter(file => file.size > UPLOAD_LIMITS.maxFileBytes)
    if (tooBig.length) { setError(`Too large to upload: ${tooBig.map(file => file.name).join(', ')}.`); return }
    if (fileList.length > UPLOAD_LIMITS.maxFilesPerUpload) { setError(`Upload at most ${UPLOAD_LIMITS.maxFilesPerUpload} files at a time.`); return }
    const files = Array.from(fileList)
    if (scope.source_purpose === 'projects') {
      // Ask where each file belongs; only clear suggestions for a different folder are offered.
      try {
        const advice = await Files.suggestPlacement(scope.id, files.map(file => file.name))
        const elsewhere = Object.fromEntries(files.map(file => [file.name, advice[file.name]])
          .filter(([, row]) => row && row.path !== path && row.confidence !== 'low'))
        if (Object.keys(elsewhere).length) {
          if (fileInput.current) fileInput.current.value = ''
          setDialog({ type: 'placement', files, suggestions: elsewhere }); return
        }
      } catch { /* advice is optional: upload where the person is */ }
    }
    await uploadGroups(files.map(file => ({ file, path })))
  }
  const uploadGroups = async placed => {
    const groups = placed.reduce((all, row) => ({ ...all, [row.path]: [...(all[row.path] || []), row.file] }), {})
    setUploading(0); setError(''); setNotice('')
    try {
      let total = 0, updated = 0
      for (const [target, group] of Object.entries(groups)) {
        const results = await Files.uploadFiles(scope.id, target, group, event => setUploading(event.total ? Math.round(event.loaded * 100 / event.total) : 0))
        total += results.length; updated += results.filter(row => !row.created).length
      }
      const elsewhere = Object.keys(groups).filter(target => target !== path)
      done(`${total} file${total === 1 ? '' : 's'} uploaded${updated ? ` (${updated} saved as a new version)` : ''}`
        + `${elsewhere.length ? ` · filed in ${elsewhere.map(target => tail(target, scope.relative_path)).join(', ')}` : ''}.`)
    } catch (err) { setError(Files.replicaError(err)); throw err } finally { setUploading(null); if (fileInput.current) fileInput.current.value = '' }
  }
  const download = async entry => {
    try { saveBlob(await Files.downloadEntry(entry.id), entry.name) } catch (err) { setError(Files.replicaError(err, 'The file could not be downloaded.')) }
  }
  const goToShortcut = async shortcut => {
    const target = `${scope.relative_path}/${shortcut.path}`
    const parent = target.slice(0, target.lastIndexOf('/'))
    const name = target.slice(target.lastIndexOf('/') + 1)
    setError(''); setNotice('')
    try {
      const siblings = await Files.listFolder(scope.id, parent)
      if (!siblings.some(item => item.is_directory && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        setError(`This project has no "${shortcut.path}" folder.`); return
      }
      openFolder(target)
      setNotice(`Opened ${shortcut.path}. Drop files here or use Upload.`)
    } catch (err) { setError(Files.replicaError(err)) }
  }
  const parts = tail(path, scope.relative_path).split('/').filter(Boolean)
  // Inside a deliverable folder ("PRO-009 Equipment List") it can be drafted from, or checked against, the drawings.
  const docId = scope.source_purpose === 'projects' && scope.project ? parts.map(part => part.match(/^([A-Z]{2,4}-\d{3})\b/)?.[1]).find(Boolean) : ''
  const closeDraft = () => { setDialog(null); load(); setRevision(value => value + 1) }
  const shown = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase()
    return needle ? items.filter(item => item.name.toLocaleLowerCase().includes(needle)) : items
  }, [items, filter])

  return <section className="pf-browser" aria-label={`Files of ${scope.relative_path}`}
    onDragOver={event => { if (canUpload && !trashMode) event.preventDefault() }}
    onDrop={event => { if (canUpload && !trashMode) { event.preventDefault(); upload(event.dataTransfer.files) } }}>
    <header className="pf-browser-head">
      <div>
        <h2>{scope.source_purpose === 'standard' ? TEXT.standardTitle : scope.relative_path}</h2>
        <p className="pf-muted">{scope.source_purpose === 'standard' ? TEXT.standardHint
          : canEdit ? TEXT.canEdit : canUpload ? TEXT.canUpload : TEXT.readOnly}</p>
      </div>
      <div className="pf-toolbar">
        {canUpload && !trashMode && docId && <button type="button" className="pf-button" onClick={() => setDialog({ type: 'draft', docId })}><ListChecks size={16} />Draft / check</button>}
        {canUpload && !trashMode && <>
          <button type="button" className="pf-button" onClick={() => setDialog({ type: 'folder' })}><FolderPlus size={16} />New folder</button>
          <button type="button" className="pf-button pf-primary" disabled={uploading !== null} onClick={() => fileInput.current?.click()}>{uploading !== null ? <><Loader2 size={16} className="pf-spin" />{uploading}%</> : <><Upload size={16} />Upload</>}</button>
          <input ref={fileInput} type="file" multiple hidden onChange={event => upload(event.target.files)} />
        </>}
        {scope.can_choose_departments && !trashMode && <button type="button" className="pf-button" onClick={() => setDialog({ type: 'departments' })}><Layers size={16} />Departments</button>}
        {canEdit && <button type="button" className={`pf-button${trashMode ? ' pf-active' : ''}`} aria-pressed={trashMode} onClick={() => setTrashMode(value => !value)}><Trash2 size={16} />Trash</button>}
        {isAdmin && scope.source_purpose === 'projects' && <button type="button" className="pf-button" onClick={() => setDialog({ type: 'access' })}><Users size={16} />Access</button>}
        {canEdit && <button type="button" className="pf-button" onClick={() => setDialog({ type: 'history' })}><History size={16} />History</button>}
        <button type="button" className="pf-icon" aria-label="Refresh" onClick={() => load()}><RefreshCw size={16} /></button>
      </div>
    </header>

    {canUpload && !trashMode && scope.source_purpose === 'projects' && FILING_SHORTCUTS.length > 0 && <div className="pf-shortcuts" aria-label="Where does it go?">
      <span className="pf-muted">Add documents to:</span>
      {FILING_SHORTCUTS.map(shortcut => <button key={shortcut.id} type="button" className="pf-chip" title={`${shortcut.hint} (${shortcut.path})`} onClick={() => goToShortcut(shortcut)}>{shortcut.label}</button>)}
    </div>}
    <div className="pf-split">
    <FolderTree scope={scope} path={trashMode ? '' : path} revision={revision} onOpen={openFolder} />
    <div className="pf-list">
    {trashMode
      ? <p className="pf-crumbs-static"><Trash2 size={14} /> Deleted items. Restoring a folder brings back everything deleted with it.</p>
      : <nav className="pf-crumbs" aria-label="Folder path"><button type="button" onClick={() => setPath(scope.relative_path)}>{scope.source_purpose === 'standard' ? 'Standard' : 'Project root'}</button>{parts.map((part, index) => <span key={index}><ChevronRight size={13} /><button type="button" aria-current={index === parts.length - 1 ? 'page' : undefined} onClick={() => setPath([scope.relative_path, ...parts.slice(0, index + 1)].join('/'))}>{part}</button></span>)}</nav>}

    <div className="pf-filter"><Search size={15} /><input value={filter} onChange={event => setFilter(event.target.value)} placeholder="Filter this folder" aria-label="Filter this folder" /></div>
    {notice && <p className="pf-notice" role="status"><CheckCircle2 size={15} />{notice}</p>}
    {error && <p className="pf-error" role="alert"><AlertTriangle size={15} />{error}</p>}

    <table className="pf-table pf-files">
      <thead><tr><th>Name</th><th>{trashMode ? 'Deleted' : 'Modified'}</th><th>Size</th><th>{trashMode ? 'Deleted by' : 'Version'}</th><th><span className="pf-sr">Actions</span></th></tr></thead>
      <tbody>
        {loading && <tr><td colSpan={5} className="pf-muted"><Loader2 size={15} className="pf-spin" /> Loading…</td></tr>}
        {!loading && !shown.length && <tr><td colSpan={5} className="pf-empty">{trashMode ? 'The trash is empty.' : canUpload ? TEXT.emptyUpload : TEXT.emptyNoUpload}</td></tr>}
        {!loading && shown.map(entry => <tr key={entry.id}>
          <td className="pf-name">{entry.is_directory && !trashMode
            ? <button type="button" onClick={() => setPath(entry.relative_path)}><Folder size={17} className="pf-folder" />{entry.name}</button>
            : <span>{entry.is_directory ? <Folder size={17} className="pf-folder" /> : <FileText size={17} />}{trashMode ? tail(entry.trashed_path, scope.relative_path) : entry.name}
              {entry.use_in_chat && !trashMode && <span className="pf-pill pf-ok" title="Given to RAD Intelligence chat with every question">In chat</span>}</span>}</td>
          <td>{dateLabel(trashMode ? entry.deleted_at : entry.modified_at)}</td>
          <td>{entry.is_directory ? '—' : sizeLabel(entry.size_bytes)}</td>
          <td>{trashMode ? entry.deleted_by_name || '—' : entry.is_directory ? '—' : entry.version_number ? `v${entry.version_number}` : '—'}</td>
          <td className="pf-row-actions">
            {trashMode
              ? canEdit && <button type="button" className="pf-button" onClick={() => act(() => Files.restoreEntry(entry.id), `Restored "${entry.name}".`)}><RotateCcw size={15} />Restore</button>
              : <>
                {!entry.is_directory && <button type="button" className="pf-icon" title="Download" aria-label={`Download ${entry.name}`} onClick={() => download(entry)}><Download size={16} /></button>}
                {!entry.is_directory && <button type="button" className="pf-icon" title="Versions" aria-label={`Versions of ${entry.name}`} onClick={() => setDialog({ type: 'versions', entry })}><History size={16} /></button>}
                {!entry.is_directory && canUpload && scope.source_purpose === 'projects' && <button type="button" className={`pf-icon${entry.use_in_chat ? ' pf-active' : ''}`} aria-pressed={Boolean(entry.use_in_chat)}
                  title={entry.use_in_chat ? 'Used in chat: click to stop' : 'Use in chat (project knowledge)'} aria-label={`${entry.use_in_chat ? 'Stop using' : 'Use'} ${entry.name} in chat`}
                  onClick={() => act(() => Files.setUseInChat(entry.id, !entry.use_in_chat), entry.use_in_chat ? `"${entry.name}" is no longer used in chat.` : `"${entry.name}" is now used in chat.`)}><MessageSquare size={16} /></button>}
                {canEdit && <>
                  <button type="button" className="pf-icon" title="Rename" aria-label={`Rename ${entry.name}`} onClick={() => setDialog({ type: 'rename', entry })}><Pencil size={16} /></button>
                  <button type="button" className="pf-icon" title="Move" aria-label={`Move ${entry.name}`} onClick={() => setDialog({ type: 'move', entry })}><ArrowRightLeft size={16} /></button>
                  <button type="button" className="pf-icon pf-danger" title="Delete" aria-label={`Delete ${entry.name}`} onClick={() => setDialog({ type: 'delete', entry })}><Trash2 size={16} /></button>
                </>}
              </>}
          </td>
        </tr>)}
      </tbody>
    </table>
    </div>
    </div>

    {dialog?.type === 'folder' && <NameDialog title="New folder" action={name => Files.createFolder(scope.id, path, name)} onDone={() => done('Folder created.')} onClose={() => setDialog(null)} />}
    {dialog?.type === 'rename' && <NameDialog title={`Rename "${dialog.entry.name}"`} initial={dialog.entry.name} action={name => Files.renameEntry(dialog.entry.id, name)} onDone={() => done('Renamed.')} onClose={() => setDialog(null)} />}
    {dialog?.type === 'placement' && <PlacementDialog scope={scope} here={path} files={dialog.files} suggestions={dialog.suggestions}
      onUpload={uploadGroups} onClose={() => setDialog(null)} />}
    {dialog?.type === 'move' && <MoveDialog scope={scope} entry={dialog.entry} onDone={() => done('Moved.')} onClose={() => setDialog(null)} />}
    {dialog?.type === 'versions' && <VersionsDialog entry={dialog.entry} canEdit={canEdit} onDone={() => done('Version restored.')} onClose={() => setDialog(null)} />}
    {dialog?.type === 'departments' && <DepartmentsDialog scope={scope} onClose={() => setDialog(null)}
      onDone={result => { if (result.removed.length) setPath(scope.relative_path); done(departmentsNotice(result)) }} />}
    {dialog?.type === 'access' && <AccessDialog scope={scope} onClose={() => setDialog(null)} />}
    {dialog?.type === 'draft' && <Dialog title={`${dialog.docId}: draft or check`} onClose={closeDraft}>
      <p className="pf-muted">Reads the project&apos;s drawings and documents with AI (uses the project&apos;s AI budget). Choose which clouds on the drawings count. A run continues if you close this window; the result is saved in the folder.</p>
      <RadaiProjectActions project={{ enterprise_project_id: scope.project }}
        actions={[false, true].map(check => ({ op: dialog.docId === 'PRO-010' ? 'line_list' : 'deliverable', doc_id: dialog.docId, check }))} />
    </Dialog>}
    {dialog?.type === 'history' && <HistoryDialog scope={scope} onClose={() => setDialog(null)} />}
    {dialog?.type === 'delete' && <Dialog title={`Delete "${dialog.entry.name}"?`} onClose={() => setDialog(null)}>
      <p>{dialog.entry.is_directory ? 'The folder and everything in it go to the trash.' : 'The file goes to the trash.'} You can restore it from the trash at any time.</p>
      <div className="pf-actions"><button type="button" className="pf-button" onClick={() => setDialog(null)}>Cancel</button><button type="button" className="pf-button pf-danger-fill" onClick={() => act(() => Files.deleteEntry(dialog.entry.id), `Moved "${dialog.entry.name}" to the trash.`)}>Delete</button></div>
    </Dialog>}
  </section>
}

function SetupPill({ row }) {
  if (!row.scope) return <span className="pf-pill">Not set up</span>
  if (row.setup_status === 'completed') return <span className="pf-pill pf-ok">Ready</span>
  if (row.setup_status === 'failed') return <span className="pf-pill pf-bad">Setup failed</span>
  if (row.setup_status === 'running') return <span className="pf-pill">Setting up…</span>
  return <span className="pf-pill">Partial</span>
}

/**
 * All project folders the person can open (and, for administrators, the Project Setup Standard and setup).
 * Shown in RADAI Intelligence under Projects; `initialProject` / `initialScope` open one folder directly.
 */
export function ProjectFilesConsole({ initialProject = null, initialScope = null, onClose = null }) {
  const user = useSelector(state => state.auth?.user)
  const isAdmin = Files.canManageReplica(user)
  const [overview, setOverview] = useState(null)
  const [scopes, setScopes] = useState([])
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [busyProject, setBusyProject] = useState(null)
  const [choosing, setChoosing] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showHidden, setShowHidden] = useState(false)
  const opened = useRef(false)

  const refresh = useCallback(async () => {
    setError('')
    try {
      if (isAdmin) setOverview(await Files.managedOverview(showHidden))
      setScopes(await Files.listManagedScopes('projects'))
    } catch (err) { setError(Files.replicaError(err, 'Project files could not be loaded.')) } finally { setLoading(false) }
  }, [isAdmin, showHidden])
  useEffect(() => { refresh() }, [refresh])

  const openScope = useCallback(async id => {
    if (!id) return
    try { setSelected(await Files.getScope(id)) }
    catch (err) { setError(Files.replicaError(err, 'That folder is not available to you.')) }
  }, [])

  // Open a folder passed in (deep link) once the lists are loaded.
  useEffect(() => {
    if (loading || opened.current) return
    if (initialScope) { opened.current = true; openScope(initialScope); return }
    if (initialProject) {
      const match = scopes.find(scope => String(scope.project) === String(initialProject))
        || overview?.projects.find(row => String(row.project) === String(initialProject))
      opened.current = true
      if (match?.scope || match?.id) openScope(match.scope || match.id)
    }
  }, [loading, initialScope, initialProject, scopes, overview, openScope])

  const zipInput = useRef(null)
  const [adminBusy, setAdminBusy] = useState('')
  const [notice, setNotice] = useState('')
  const adminRun = async (label, operation, message) => {
    setAdminBusy(label); setError(''); setNotice('')
    try { const result = await operation(); setNotice(typeof message === 'function' ? message(result) : message); await refresh() }
    catch (err) { setError(Files.replicaError(err, 'The action could not be completed.')) } finally { setAdminBusy('') }
  }
  const importZip = file => file && adminRun('zip', () => Files.importStandardZip(file),
    result => `Standard imported: ${result.folders} folders, ${result.files} files.`)
  const pendingSetup = (overview?.projects || []).filter(row => !row.hidden && row.setup_status !== 'completed').length
  const toggleHidden = row => adminRun(`hide-${row.project}`, () => Files.setProjectHidden(row.project, !row.hidden),
    row.hidden ? `${row.code} is shown in Project Files again.` : `${row.code} is hidden from Project Files. Nothing was deleted.`)

  const setUp = async row => {
    if (!row.scope) { setChoosing(row); return }  // a new folder: choose its departments first
    setBusyProject(row.project); setError('')
    try { const result = await Files.setupProjectFiles(row.project); await refresh(); if (result.scope) openScope(result.scope) }
    catch (err) { setError(Files.replicaError(err, 'Setup could not be completed.')) } finally { setBusyProject(null) }
  }

  const needle = search.trim().toLocaleLowerCase()
  const rows = isAdmin
    ? (overview?.projects || []).filter(row => !needle || `${row.code} ${row.name}`.toLocaleLowerCase().includes(needle))
    : scopes.filter(scope => !needle || `${scope.relative_path} ${scope.project_name}`.toLocaleLowerCase().includes(needle))
      .map(scope => ({ project: scope.project, code: scope.project_code, name: scope.project_name, scope: scope.id, folder: scope.relative_path, setup_status: scope.setup_status }))

  return <div className="project-files">
    <header className="pf-page-head">
      <div><h1>{TEXT.consoleTitle}</h1><p className="pf-muted">{TEXT.consoleSubtitle}</p></div>
      <div className="pf-toolbar">
        {isAdmin && pendingSetup > 0 && <button type="button" className="pf-button" disabled={Boolean(adminBusy)} onClick={() => adminRun('all', Files.setupAllProjects,
          result => `Setting up ${result.queued} project folder${result.queued === 1 ? '' : 's'} in the background. Refresh in a minute to see them.`)}>
          {adminBusy === 'all' ? <Loader2 size={16} className="pf-spin" /> : <FolderPlus size={16} />}Set up all projects ({pendingSetup})</button>}
        <button type="button" className="pf-button" onClick={() => { setLoading(true); refresh() }}><RefreshCw size={16} />Refresh</button>
        {onClose && <button type="button" className="pf-icon" aria-label="Close project files" onClick={onClose}><X size={18} /></button>}
      </div>
    </header>
    {error && <p className="pf-error" role="alert"><AlertTriangle size={15} />{error}</p>}
    {notice && <p className="pf-notice" role="status"><CheckCircle2 size={15} />{notice}</p>}
    <div className="pf-layout">
      <aside className="pf-projects" aria-label="Projects">
        {isAdmin && overview && <button type="button" className={`pf-standard${selected?.source_purpose === 'standard' ? ' pf-selected' : ''}`} disabled={!overview.standard.scope} onClick={() => openScope(overview.standard.scope)}>
          <Settings2 size={18} /><span><strong>{TEXT.standardTitle}</strong><small>{overview.standard.ready ? `${overview.standard.folder_count} folders per project` : 'Not imported yet'}</small></span>
        </button>}
        {isAdmin && overview && <div className="pf-standard-actions">
          {!overview.standard.ready && <button type="button" className="pf-button pf-primary" disabled={Boolean(adminBusy)} onClick={() => adminRun('builtin', Files.importBuiltInStandard,
            result => `Built-in standard ready: ${result.folders} folders per project.`)}>{adminBusy === 'builtin' ? <Loader2 size={15} className="pf-spin" /> : null}Use the built-in standard</button>}
          <button type="button" className="pf-link" disabled={Boolean(adminBusy)} onClick={() => zipInput.current?.click()}>{adminBusy === 'zip' ? 'Importing…' : overview.standard.ready ? 'Replace from zip…' : 'Import from zip…'}</button>
          <input ref={zipInput} type="file" accept=".zip" hidden onChange={event => { importZip(event.target.files?.[0]); event.target.value = '' }} />
        </div>}
        <div className="pf-filter"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search projects" aria-label="Search projects" /></div>
        {isAdmin && overview && (overview.hidden_count > 0 || showHidden) && <label className="pf-check pf-muted pf-small" title="Projects synced from other systems (e.g. QHSE), automatic placeholders and projects an administrator hid">
          <input type="checkbox" checked={showHidden} onChange={event => { setShowHidden(event.target.checked); setLoading(true) }} />
          Show hidden ({overview.hidden_count})</label>}
        {loading ? <p className="pf-muted"><Loader2 size={15} className="pf-spin" /> Loading…</p> : !rows.length ? <p className="pf-muted">{isAdmin ? 'No projects match.' : 'No project folders are shared with you yet.'}</p> :
          <ul>{rows.map(row => <li key={row.project || row.scope} className={`${selected && selected.id === row.scope ? 'pf-selected' : ''}${row.hidden ? ' pf-hidden-project' : ''}`}>
            <button type="button" className="pf-project" disabled={!row.scope} onClick={() => openScope(row.scope)}>
              <span className="pf-code">{row.code}</span><span className="pf-pname">{row.name}</span>
            </button>
            <div className="pf-project-meta">{row.hidden ? <span className="pf-pill" title="Not listed for engineers">Hidden · {row.hidden_reason}</span> : <SetupPill row={row} />}
              {isAdmin && <button type="button" className="pf-link" disabled={Boolean(adminBusy)} onClick={() => toggleHidden(row)}
                title={row.hidden ? 'List this project in Project Files' : 'Hide this project from Project Files (nothing is deleted)'}>
                {row.hidden ? <><Eye size={13} />Show</> : <><EyeOff size={13} />Hide</>}</button>}
              {isAdmin && !row.hidden && row.setup_status !== 'completed' && <button type="button" className="pf-link" disabled={busyProject !== null} onClick={() => setUp(row)}>{busyProject === row.project ? 'Setting up…' : row.scope ? 'Complete setup' : 'Set up folders'}</button>}
            </div>
            {row.setup_status === 'failed' && row.setup_detail?.error && <p className="pf-error pf-small">{row.setup_detail.error}</p>}
          </li>)}</ul>}
      </aside>
      <main className="pf-main">
        {selected ? <Browser key={selected.id} scope={selected} isAdmin={isAdmin} onChanged={isAdmin ? refresh : undefined} />
          : <div className="pf-placeholder"><Folder size={40} /><p>Choose a project to see its files.</p></div>}
      </main>
    </div>
    {choosing && <DepartmentsDialog project={choosing.project} onClose={() => setChoosing(null)}
      onDone={async result => { setChoosing(null); await refresh(); if (result.scope) openScope(result.scope) }} />}
  </div>
}

/** One enterprise project's folder: the "Files" tab of a linked RAD Intelligence project. */
export function ProjectFilesPanel({ enterpriseProjectId, aiProject = null, onLinked = null, initialPath = '' }) {
  const user = useSelector(state => state.auth?.user)
  const isAdmin = Files.canManageReplica(user)
  const [scope, setScope] = useState(null)
  const [state, setState] = useState('loading')
  const [error, setError] = useState('')
  const [choosing, setChoosing] = useState(false)

  const load = useCallback(async () => {
    if (!enterpriseProjectId) { setState('not_linked'); return }
    setState('loading'); setError('')
    try {
      const [match] = await Files.findProjectScope(enterpriseProjectId)
      if (!match) { setState('none'); return }
      setScope(await Files.getScope(match.id)); setState('ready')
    } catch (err) { setError(Files.replicaError(err, 'Project files could not be loaded.')); setState('error') }
  }, [enterpriseProjectId])
  useEffect(() => { load() }, [load])

  if (state === 'ready' && scope) return <div className="project-files pf-embedded"><Browser key={scope.id} scope={scope} isAdmin={isAdmin} initialPath={initialPath} /></div>
  if (state === 'not_linked' && aiProject?.role === 'owner' && onLinked) {
    return <div className="project-files pf-embedded"><div className="pf-placeholder"><SetupProjectFolder aiProject={aiProject} onLinked={onLinked} /></div></div>
  }
  return <div className="project-files pf-embedded"><div className="pf-placeholder">
    {state === 'loading' ? <p className="pf-muted"><Loader2 size={15} className="pf-spin" /> Loading project files…</p> : <>
      <Folder size={40} />
      <p>{state === 'not_linked' ? (aiProject ? TEXT.notLinkedViewer : TEXT.notLinked) : state === 'none' ? (isAdmin ? TEXT.notSetUp : TEXT.notShared) : error}</p>
      {state === 'none' && isAdmin && <button type="button" className="pf-button pf-primary" onClick={() => setChoosing(true)}>Set up folders from the standard</button>}
      {choosing && <DepartmentsDialog project={enterpriseProjectId} onClose={() => setChoosing(false)} onDone={async () => { setChoosing(false); await load() }} />}
      {state === 'error' && <button type="button" className="pf-button" onClick={load}><RefreshCw size={16} />Try again</button>}
      {error && state !== 'error' && <p className="pf-error" role="alert">{error}</p>}
    </>}
  </div></div>
}

/** Old /project-files links open Project files inside RADAI Intelligence (query kept). */
export function ProjectFilesRedirect() {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  params.set('view', PROJECT_FILES_PLACEMENT.view)
  return <Navigate to={`${PROJECT_FILES_PLACEMENT.hostPath}?${params.toString()}`} replace />
}

const scopeShape = PropTypes.shape({
  id: PropTypes.string.isRequired, relative_path: PropTypes.string.isRequired, source_purpose: PropTypes.string,
  can_edit: PropTypes.bool, can_upload: PropTypes.bool, can_choose_departments: PropTypes.bool,
})
const entryShape = PropTypes.shape({
  id: PropTypes.string.isRequired, name: PropTypes.string, relative_path: PropTypes.string, parent_path: PropTypes.string,
  current_version: PropTypes.string,
})
Dialog.propTypes = { title: PropTypes.string.isRequired, onClose: PropTypes.func.isRequired, children: PropTypes.node, busy: PropTypes.bool }
NameDialog.propTypes = { title: PropTypes.string.isRequired, initial: PropTypes.string, action: PropTypes.func.isRequired, onDone: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }
DepartmentsDialog.propTypes = { scope: scopeShape, project: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), onDone: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }
MoveDialog.propTypes = { scope: scopeShape.isRequired, entry: entryShape.isRequired, onDone: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }
VersionsDialog.propTypes = { entry: entryShape.isRequired, canEdit: PropTypes.bool, onDone: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }
AccessDialog.propTypes = { scope: scopeShape.isRequired, onClose: PropTypes.func.isRequired }
HistoryDialog.propTypes = { scope: scopeShape.isRequired, onClose: PropTypes.func.isRequired }
FolderTree.propTypes = { scope: scopeShape.isRequired, path: PropTypes.string.isRequired, revision: PropTypes.number.isRequired, onOpen: PropTypes.func.isRequired }
Browser.propTypes = { scope: scopeShape.isRequired, isAdmin: PropTypes.bool, onChanged: PropTypes.func, initialPath: PropTypes.string }
PlacementDialog.propTypes = { scope: scopeShape.isRequired, here: PropTypes.string.isRequired, files: PropTypes.array.isRequired, suggestions: PropTypes.object.isRequired, onUpload: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }
SetupPill.propTypes = { row: PropTypes.shape({ scope: PropTypes.string, setup_status: PropTypes.string }).isRequired }
ProjectFilesConsole.propTypes = { initialProject: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), initialScope: PropTypes.string, onClose: PropTypes.func }
ProjectFilesPanel.propTypes = {
  enterpriseProjectId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  aiProject: PropTypes.object, onLinked: PropTypes.func, initialPath: PropTypes.string,
}

export default ProjectFilesConsole
