import { useState } from 'react'
import PropTypes from 'prop-types'
import { candidateFormRequest as request } from '../../services/candidateFormsPublic.service'
import { DOCUMENT_STATUS, MAX_FILE_MB, UAE_QUESTION, documentRows, saveBlob, stillToCome } from './joiningDocuments'
import './CandidateDocuments.css'

const fileTypes = accept => accept.includes('.docx') ? 'PDF or Word' : 'PDF, JPG, PNG or WebP'

/**
 * The joining documents. While the form is open each one is attached, promised for later or marked not
 * applicable. Once the form is with HR (`late`), files can only be added.
 */
export default function CandidateDocuments({ schema, data, attachments, session, onAnswer, onUpload, onRemove, disabled, preview, late }) {
  const [errors, setErrors] = useState({})
  const [working, setWorking] = useState('')
  const [samples, setSamples] = useState([])
  const rows = documentRows(schema, data, preview ? samples : attachments).filter(row => !row.skipped)
  const max = schema.max_files || 5
  const answers = data.documents || {}
  const settled = rows.length - stillToCome(rows).length
  const required = schema.documents_required

  const run = async (kind, action) => {
    setWorking(kind); setErrors(previous => ({ ...previous, [kind]: '' }))
    try { await action() } catch (failure) { setErrors(previous => ({ ...previous, [kind]: failure.message })) }
    finally { setWorking('') }
  }
  const choose = (event, row) => {
    const files = [...event.target.files]
    event.target.value = ''
    if (!files.length) return
    run(row.kind, async () => {
      if (row.files.length + files.length > max) throw new Error(`Each document can have up to ${max} files. Combine pages into one PDF.`)
      const large = files.find(file => file.size > MAX_FILE_MB * 1024 * 1024)
      if (large) throw new Error(`${large.name} is over ${MAX_FILE_MB} MB. Choose a smaller file.`)
      if (preview) {
        setSamples(previous => [...previous, ...files.map((file, index) => ({ id: `${row.kind}-${Date.now()}-${index}`, kind: row.kind, name: file.name }))])
        return
      }
      for (const file of files) await onUpload(file, row.kind, row.label)
    })
  }
  const remove = (row, file) => run(row.kind, () => preview
    ? setSamples(previous => previous.filter(item => item.id !== file.id))
    : onRemove(file.id))

  return <div className="cf-documents">
    <p className="cf-documents-intro">{late
      ? 'Your form is with HR. Attach the remaining documents here when you have them; HR is told each time.'
      : required ? 'Attach what you have now. For anything you do not have yet, choose "I will send it later" and you can still submit the form.'
        : 'Optional at this stage. Attach what you have ready; HR will ask for the rest if it is needed.'}</p>
    {!late && <label className="cf-check cf-documents-question"><input type="checkbox" checked={Boolean(answers[UAE_QUESTION])} onChange={event => onAnswer(UAE_QUESTION, event.target.checked)} /><span>My current or previous employer is based in the UAE</span></label>}
    <p className="cf-documents-count" aria-live="polite">{settled} of {rows.length} complete</p>
    <ul>{rows.map(row => {
      const id = `document-${row.kind}`
      const locked = disabled || Boolean(working)
      return <li key={row.kind} aria-labelledby={id} className={`cf-document is-${row.status}`}>
        <div className="cf-document-head">
          <div><h3 id={id}>{row.label}</h3>{row.hint && <p>{row.hint}</p>}</div>
          <span className="cf-document-status">{row.status === 'received' ? 'Attached' : row.status === 'missing' ? required || late ? 'Needed' : 'Optional' : DOCUMENT_STATUS[row.status]}</span>
        </div>
        {!!row.files.length && <ul className="cf-document-files">{row.files.map(file => <li key={file.id}>
          {preview ? <span>{file.name}</span> : <button type="button" className="cf-document-open" disabled={locked} aria-label={`Open ${file.name}`} onClick={() => run(row.kind, async () => saveBlob(await request(`uploads/${file.id}`, null, session, true), file.name))}>{file.name}</button>}
          {!late && !file.with_hr && <button type="button" className="cf-text-button" disabled={locked} aria-label={`Remove ${file.name}`} onClick={() => remove(row, file)}>Remove</button>}
        </li>)}</ul>}
        <div className="cf-document-actions">
          {row.files.length < max && <label className={`cf-document-pick${locked ? ' is-disabled' : ''}`}>
            {working === row.kind ? 'Working…' : row.files.length ? 'Add another file' : 'Choose file'}
            <input type="file" multiple accept={row.accept} disabled={locked} aria-label={`Attach ${row.label}`} onChange={event => choose(event, row)} />
          </label>}
          <small>{fileTypes(row.accept)} · up to {MAX_FILE_MB} MB each</small>
          {!late && !row.files.length && <label className="cf-document-answer">Not ready?
            <select aria-label={`${row.label}: not attaching now`} value={row.answer} onChange={event => onAnswer(`${row.kind}_status`, event.target.value)}>
              <option value="">Select</option>
              <option value="later">I will send it later</option>
              {required && <option value="provided">Already sent with my CV</option>}
              {row.optional && <option value="not_applicable">Not applicable to me</option>}
            </select>
          </label>}
        </div>
        {!late && row.status === 'later' && <label className="cf-document-note">Note for HR (optional)
          <input type="text" maxLength={500} placeholder="For example: the originals are in India, expected next week" value={answers[`${row.kind}_note`] || ''} onChange={event => onAnswer(`${row.kind}_note`, event.target.value)} />
        </label>}
        {late && row.note && <p className="cf-document-saved-note">Your note: {row.note}</p>}
        {errors[row.kind] && <p role="alert" className="cf-error">{errors[row.kind]}</p>}
      </li>
    })}</ul>
    {preview && <p className="cf-documents-intro">This is a preview: files chosen here are not saved. Open an invitation link to upload documents.</p>}
  </div>
}
CandidateDocuments.propTypes = {
  schema: PropTypes.object.isRequired, data: PropTypes.object.isRequired, attachments: PropTypes.array.isRequired,
  session: PropTypes.string, onAnswer: PropTypes.func, onUpload: PropTypes.func.isRequired, onRemove: PropTypes.func,
  disabled: PropTypes.bool, preview: PropTypes.bool, late: PropTypes.bool,
}
