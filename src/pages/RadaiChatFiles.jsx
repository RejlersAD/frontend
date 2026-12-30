import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, Download, Eye, FileSpreadsheet, FileText, FileUp, Loader2 } from 'lucide-react'
import { downloadAIAnswerFile } from '../services/radaiIntelligence.service'
import { ANSWER_FILE_TYPES } from '../config/radaiChatFiles.config'

const fileName = (name, type) => `${String(name || 'RADAI answer').replace(/[<>:"/\\|?*]+/g, ' ').replace(/\.(xlsx|docx|pdf|csv)$/i, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'RADAI answer'}.${type}`

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// The error body of a file request is a blob too: read the server's own sentence out of it.
async function failureText(exc) {
  try {
    const data = JSON.parse(await exc.response.data.text())
    const first = Object.values(data)[0]
    return String(Array.isArray(first) ? first[0] : first)
  } catch {
    return 'The file could not be created. Try again in a moment.'
  }
}

/** Files of one answer: the file the assistant prepared (when asked for one), and the answer in any format. */
export function AnswerFiles({ message, file, title, projectId, conversationId, design, onPreview }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  if (!/^\d+$/.test(String(message.id)) || message.generated_document) return null
  const load = type => downloadAIAnswerFile(projectId, conversationId, message.id, type, design).then(response => response.data)
  const name = type => fileName(file?.name || title, type)
  const download = async type => {
    setBusy(type); setError('')
    try { saveBlob(await load(type), name(type)) } catch (exc) { setError(await failureText(exc)) } finally { setBusy('') }
  }
  const main = ANSWER_FILE_TYPES.find(row => row.id === file?.format)
  const Icon = ['xlsx', 'csv'].includes(main?.id) ? FileSpreadsheet : FileText
  return (
    <div className="radai-ai-answer-files">
      {message.token_usage?.stopped === 'answer_limit' && (
        <p role="status" className="radai-ai-answer-cut"><AlertTriangle size={14} aria-hidden="true" />This answer reached its length limit and may be incomplete. Ask RADAI to continue, or to split the work.</p>
      )}
      {main && (
        <div className="radai-ai-answer-file">
          <span className={`radai-ai-answer-file-icon is-${main.id}`}><Icon size={20} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1"><strong title={name(main.id)}>{name(main.id)}</strong><small>{main.label} file · AI draft, check before use</small></div>
          {main.id !== 'csv' && <button type="button" onClick={() => onPreview({ key: `answer:${message.id}:${main.id}`, name: name(main.id), subtitle: 'Made from this answer · not engineering-approved', load: () => load(main.id) })}><Eye size={14} aria-hidden="true" />Preview</button>}
          <button type="button" className="is-primary" onClick={() => download(main.id)} disabled={Boolean(busy)} aria-label={`Download ${name(main.id)}`}>
            {busy === main.id ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}Download
          </button>
        </div>
      )}
      <div className="radai-ai-answer-save" role="group" aria-label="Download this answer">
        <span>{main ? 'Also as' : 'Download as'}</span>
        {ANSWER_FILE_TYPES.filter(row => row.id !== main?.id).map(row => (
          <button key={row.id} type="button" onClick={() => download(row.id)} disabled={Boolean(busy)} aria-label={`Download answer as ${row.label}`}>
            {busy === row.id && <Loader2 size={12} className="animate-spin" aria-hidden="true" />}{row.label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="radai-ai-answer-cut">{error}</p>}
    </div>
  )
}

AnswerFiles.propTypes = {
  message: PropTypes.object.isRequired,
  file: PropTypes.object,
  title: PropTypes.string,
  projectId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  conversationId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  design: PropTypes.string,
  onPreview: PropTypes.func.isRequired,
}

const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files')
const dialogOpen = () => Boolean(document.querySelector('[role=dialog][aria-modal=true]'))

/**
 * Files dropped anywhere on the page while the chat is open go to the chat. Without this the browser opens the
 * dropped file in place of RADAI. Returns true while files are being dragged over the page.
 */
export function useFileDrop(enabled, onFiles) {
  const [dragging, setDragging] = useState(false)
  const handler = useRef(onFiles)
  useEffect(() => { handler.current = onFiles })
  useEffect(() => {
    if (!enabled) return undefined
    let depth = 0  // enter and leave also fire for every element inside the page
    const enter = event => { if (hasFiles(event) && !dialogOpen()) { event.preventDefault(); depth += 1; setDragging(true) } }
    const over = event => { if (hasFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = dialogOpen() ? 'none' : 'copy' } }
    const stop = () => { depth = 0; setDragging(false) }
    const leave = event => { if (hasFiles(event)) { depth -= 1; if (depth <= 0) stop() } }
    const drop = event => {
      if (!hasFiles(event)) return
      if (event.defaultPrevented) { stop(); return }  // another drop area took it
      event.preventDefault(); stop()
      if (!dialogOpen()) handler.current(Array.from(event.dataTransfer.files))
    }
    const events = [['dragenter', enter], ['dragover', over], ['dragleave', leave], ['drop', drop], ['dragend', stop]]
    events.forEach(([name, run]) => window.addEventListener(name, run))
    return () => { events.forEach(([name, run]) => window.removeEventListener(name, run)); setDragging(false) }
  }, [enabled])
  return dragging
}

export function DropOverlay() {
  return (
    <div className="radai-ai-drop" role="status">
      <div><FileUp size={30} aria-hidden="true" /><strong>Drop files to attach them</strong><span>Word, Excel, PowerPoint, PDF, CSV, text or pictures · up to 32 MB each</span></div>
    </div>
  )
}
