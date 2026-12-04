import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { CheckCircle2, Download, FileText, FolderOpen, Loader2, Maximize2, Minimize2, RefreshCw, AlertTriangle, X } from 'lucide-react'
import PdfDocumentPreview from '../components/Common/PdfDocumentPreview'
import SalesOfficeFilePreview from './Sales/SalesOfficeFilePreview'
import { filePreviewType, previewContent } from './Sales/salesOpportunityPreview'
import './Sales/SalesOpportunityFilePreview.css'

// RAD Intelligence: the document panel on the right of the chat (like an artifact view). It shows files the chat
// processed or produced - line lists from a run, generated documents, cited project files, attachments - without
// leaving the conversation. It reuses the RADAI file preview engine (PDF, Excel, Word, Outlook, images, text, ZIP;
// Office files are parsed in a sandboxed worker). Several files stay open as tabs.
// For RADAI deliverables it reads the check marks the run wrote ("Confirmed twice" / "Verify") and sums them up.
const CHECKS = [['Confirmed twice', 'confirmed'], ['Verify', 'verify']]

function checkSummary(content) {
  if (content?.kind !== 'xlsx') return null
  // Count on the sheet that holds the line table (the one with the most marks), not legend or summary text.
  let best = null
  for (const sheet of content.sheets || []) {
    const counts = { confirmed: 0, verify: 0 }
    for (const row of (sheet.rows || []).slice(1)) {  // row 1 is the header (its column is titled "Verify")
      for (const cell of row.cells || []) {
        const hit = CHECKS.find(([text]) => cell?.text === text)
        if (hit) counts[hit[1]] += 1
      }
    }
    if (!best || counts.confirmed + counts.verify > best.confirmed + best.verify) best = counts
  }
  return best && best.confirmed + best.verify ? best : null
}

function save(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function PreviewBody({ doc, expanded }) {
  const [state, setState] = useState({ loading: true })
  const [retry, setRetry] = useState(0)
  const blobRef = useRef(null)
  const urlRef = useRef('')

  useEffect(() => {
    let live = true
    const controller = new AbortController()
    setState({ loading: true })
    ;(async () => {
      try {
        const blob = await doc.load()
        if (!(blob instanceof Blob)) throw new Error('The file could not be loaded.')
        blobRef.current = blob
        const type = filePreviewType({ name: doc.name, mime_type: blob.type })
        const content = type.kind === 'unsupported' ? type : await previewContent(blob, type, { signal: controller.signal })
        if (!live) return
        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        urlRef.current = content.blob ? URL.createObjectURL(content.blob) : ''
        setState({ content: { ...content, url: urlRef.current || content.url } })
      } catch (failure) {
        if (live && failure?.name !== 'AbortError') {
          setState({ error: failure?.response?.status === 404 ? 'This file is no longer available (moved, archived or deleted).'
            : failure?.response?.status === 403 ? 'You no longer have access to this file.'
              : failure?.message || 'The preview could not be loaded.' })
        }
      }
    })()
    return () => { live = false; controller.abort() }
  }, [doc, retry])
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current) }, [])

  const summary = useMemo(() => checkSummary(state.content), [state.content])
  const download = async () => save(blobRef.current || await doc.load(), doc.name)
  const { content } = state

  return <>
    <div className="radai-preview-tools">
      {doc.subtitle && <span className="radai-preview-subtitle">{doc.subtitle}</span>}
      {summary && <span className="radai-preview-checks" title="Lines found by both readings (drawing text and the AI model) are confirmed; the rest need an engineer's check.">
        <span className="is-ok"><CheckCircle2 size={13} />{summary.confirmed} confirmed twice</span>
        <span className="is-verify"><AlertTriangle size={13} />{summary.verify} to verify</span>
      </span>}
      <span className="ml-auto flex items-center gap-1.5">
        {doc.onOpenFolder && <button type="button" className="rd-btn" onClick={doc.onOpenFolder} title="Open the folder in Project files"><FolderOpen size={14} />Folder</button>}
        <button type="button" className="rd-btn" onClick={download} disabled={state.loading}><Download size={14} />Download</button>
      </span>
    </div>
    <div className={`radai-preview-body sop-content ${expanded ? 'is-expanded' : ''}`} aria-busy={state.loading}>
      {state.loading ? <p className="sop-state" role="status"><Loader2 size={18} className="animate-spin" />Loading preview…</p>
        : state.error ? <div className="sop-state"><p role="alert">{state.error}</p><button type="button" className="rd-btn" onClick={() => setRetry(value => value + 1)}><RefreshCw size={14} />Retry</button></div>
          : content.kind === 'pdf' ? <PdfDocumentPreview url={content.url} title={doc.name} documentKey={`${doc.key}:${retry}`} continuous />
            : ['xlsx', 'docx', 'msg', 'eml'].includes(content.kind) ? <SalesOfficeFilePreview content={content} onClose={() => {}} />
              : content.kind === 'image' ? <div className="sop-image"><img src={content.url} alt={`Preview of ${doc.name}`} /></div>
                : content.kind === 'text' ? <div className="sop-text">{content.truncated && <p role="status">Showing the first 256 KB. Download the file for the rest.</p>}<pre>{content.text || 'This file contains no text.'}</pre></div>
                  : content.kind === 'zip' ? <div className="sop-zip"><p role="status">{content.entries.length} item{content.entries.length === 1 ? '' : 's'} in the archive</p><ul>{content.entries.map(entry => <li key={entry.name}><span>{entry.name}</span></li>)}</ul></div>
                    : <div className="sop-state"><FileText aria-hidden="true" /><h3>No preview for this file type</h3><p>Download the file to open it.</p></div>}
    </div>
  </>
}
PreviewBody.propTypes = { doc: PropTypes.object.isRequired, expanded: PropTypes.bool }

export default function RadaiPreviewPanel({ docs, activeKey, onSelect, onCloseDoc, onCloseAll }) {
  const [expanded, setExpanded] = useState(false)
  const active = docs.find(doc => doc.key === activeKey) || docs.at(-1)
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape' && !document.querySelector('[role=dialog][aria-modal=true]')) onCloseAll() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCloseAll])
  if (!active) return null
  return <aside className={`radai-preview ${expanded ? 'is-expanded' : ''}`} aria-label="Document preview">
    <header className="radai-preview-header">
      <div className="radai-preview-tabs" role="tablist" aria-label="Open documents">
        {docs.map(doc => <div key={doc.key} className={`radai-preview-tab ${doc.key === active.key ? 'is-active' : ''}`}>
          <button type="button" role="tab" aria-selected={doc.key === active.key} onClick={() => onSelect(doc.key)} title={doc.name}><FileText size={13} /><span>{doc.name}</span></button>
          {docs.length > 1 && <button type="button" className="radai-preview-tab-close" aria-label={`Close ${doc.name}`} onClick={() => onCloseDoc(doc.key)}><X size={12} /></button>}
        </div>)}
      </div>
      <button type="button" className="radai-ai-icon-btn" onClick={() => setExpanded(value => !value)} aria-label={expanded ? 'Narrow preview' : 'Widen preview'} title={expanded ? 'Narrow preview' : 'Widen preview'}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
      <button type="button" className="radai-ai-icon-btn" onClick={onCloseAll} aria-label="Close preview" title="Close preview (Esc)"><X size={17} /></button>
    </header>
    <PreviewBody key={active.key} doc={active} expanded={expanded} />
  </aside>
}

RadaiPreviewPanel.propTypes = {
  docs: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string.isRequired, name: PropTypes.string.isRequired, load: PropTypes.func.isRequired,
    subtitle: PropTypes.string, onOpenFolder: PropTypes.func })).isRequired,
  activeKey: PropTypes.string, onSelect: PropTypes.func.isRequired, onCloseDoc: PropTypes.func.isRequired, onCloseAll: PropTypes.func.isRequired,
}
