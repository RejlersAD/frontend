import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Download, FileText, FolderOpen, Loader2, MessageSquare, UploadCloud, X } from 'lucide-react'
import * as Files from '../services/fileReplica.service'

// Knowledge of an AI project that has a project folder: the project files pinned "Use in chat". One copy of each
// document, in the project folder, with its version history; chat reads the pinned files with every question.
// New uploads here go to the project's 4. Client Input Data folder (company standard; soft-coded on the server) and are pinned at once.
export default function RadaiProjectKnowledge({ folder, legacy, card, muted, onOpenFolder }) {
  const [pinned, setPinned] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef(null)

  const load = useCallback(signal => Files.listPinned(folder.scope_id, signal).then(setPinned)
    .catch(err => { if (!signal?.aborted) setError(Files.replicaError(err)) }), [folder.scope_id])
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort() }, [load])

  const upload = async list => {
    const files = Array.from(list || [])
    if (!files.length) return
    setBusy(true); setError(''); setNotice('')
    try {
      const saved = await Files.uploadFiles(folder.scope_id, folder.path, files)
      for (const entry of saved) await Files.setUseInChat(entry.id, true)
      setNotice(`${saved.length} file${saved.length === 1 ? '' : 's'} saved to ${folder.folder} and used in chat.`)
      await load()
    } catch (err) { setError(Files.replicaError(err)) } finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  const unpin = async entry => {
    setError(''); setNotice('')
    try { await Files.setUseInChat(entry.id, false); setNotice(`"${entry.name}" is no longer used in chat (it stays in the project folder).`); await load() }
    catch (err) { setError(Files.replicaError(err)) }
  }
  const download = async entry => {
    try {
      const url = URL.createObjectURL(await Files.downloadEntry(entry.id))
      const link = Object.assign(document.createElement('a'), { href: url, download: entry.name })
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) { setError(Files.replicaError(err, 'The file could not be downloaded.')) }
  }

  return <div className="space-y-4">
    {folder.can_upload && <div onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files) }}
      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center ${dragging ? 'border-[var(--rd-primary)] bg-[var(--rd-primary-soft)]' : 'border-[var(--rd-border)] bg-[var(--rd-surface)]'}`}>
      <UploadCloud size={28} className="text-[var(--rd-primary)]" />
      <p className="mt-2 text-sm font-medium">Drop reference files here, or <button type="button" className="text-[var(--rd-primary)] underline" disabled={busy} onClick={() => input.current?.click()}>browse</button></p>
      <p className={`mt-1 text-xs ${muted}`}>Saved to <strong>{folder.folder}</strong> in the project folder and used in chat. To use any other project file, open it in Files and click its chat icon.</p>
      <input ref={input} type="file" multiple className="sr-only" aria-label="Upload knowledge" onChange={event => upload(event.target.files)} disabled={busy} />
      {busy && <p className="mt-2 flex items-center gap-1.5 text-xs" role="status"><Loader2 size={13} className="animate-spin" />Uploading…</p>}
    </div>}
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold"><MessageSquare size={16} />Used in chat <span className={`text-xs font-normal ${muted}`}>{pinned ? `${pinned.length} file${pinned.length === 1 ? '' : 's'}` : ''}</span></div>
        {onOpenFolder && <button type="button" className="rd-btn !py-1 text-xs" onClick={() => onOpenFolder(folder.path)}><FolderOpen size={13} />Open in Files</button>}
      </div>
      <p className={`mt-1 text-xs ${muted}`}>RADAI reads these project files with every question (up to about 24,000 characters in total), on top of searching the whole project folder. Keep this list short: standards, the basis of design, key client data.</p>
      {notice && <p className="mt-2 text-sm text-emerald-700" role="status">{notice}</p>}
      {error && <p className="mt-2 text-sm text-[var(--rd-danger)]" role="alert">{error}</p>}
      {pinned === null ? <p className={`mt-3 flex items-center gap-2 text-sm ${muted}`}><Loader2 size={14} className="animate-spin" />Loading…</p>
        : pinned.length ? <ul className="mt-3 divide-y divide-[var(--rd-border-soft)]">{pinned.map(entry => <li key={entry.id} className="flex flex-wrap items-center gap-3 py-2.5">
          <FileText size={16} className="shrink-0 text-[var(--rd-text-muted)]" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{entry.name}</p>
            <p className={`truncate text-xs ${muted}`}>{entry.parent_path.split('/').slice(1).join(' / ') || 'Project root'}{entry.version_number ? ` · v${entry.version_number}` : ''}</p></div>
          <button type="button" className="radai-ai-icon-btn" aria-label={`Download ${entry.name}`} title="Download" onClick={() => download(entry)}><Download size={15} /></button>
          {folder.can_upload && <button type="button" className="radai-ai-icon-btn" aria-label={`Stop using ${entry.name} in chat`} title="Stop using in chat" onClick={() => unpin(entry)}><X size={15} /></button>}
        </li>)}</ul>
          : <p className={`mt-3 text-sm ${muted}`}>No project files are used in chat yet. Upload reference files above, or click the chat icon on a file in Files.</p>}
    </div>
    {legacy.length > 0 && <div className={card}>
      <p className="text-sm font-semibold">Earlier Knowledge uploads ({legacy.length})</p>
      <p className={`mt-1 text-xs ${muted}`}>Uploaded before Knowledge moved into the project folder. Chat still reads them until an administrator moves them (move_knowledge_to_project_files); nothing new can be added here.</p>
      <ul className={`mt-2 list-disc pl-5 text-xs ${muted}`}>{legacy.slice(0, 20).map(doc => <li key={doc.id}>{doc.name} · v{doc.version}</li>)}</ul>
    </div>}
  </div>
}

RadaiProjectKnowledge.propTypes = {
  folder: PropTypes.shape({ scope_id: PropTypes.string.isRequired, path: PropTypes.string.isRequired, folder: PropTypes.string, can_upload: PropTypes.bool }).isRequired,
  legacy: PropTypes.array, card: PropTypes.string, muted: PropTypes.string, onOpenFolder: PropTypes.func,
}
RadaiProjectKnowledge.defaultProps = { legacy: [] }
