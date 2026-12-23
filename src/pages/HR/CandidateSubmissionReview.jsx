import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { talentAcquisitionService as service } from '../../services/talentAcquisition.service'
import CandidateFormView from './CandidateFormView'
import './CandidateOnlineForm.css'
import './CandidateFormsWorkspace.css'

const titles = { cv: 'Candidate CV Submission Form', pre_onboarding: 'Pre-Onboarding Employee Form' }
const message = error => error?.response?.data?.detail || error?.message || 'The form could not be loaded.'

export default function CandidateSubmissionReview({ candidateId, openKind, onChanged }) {
  const [invitations, setInvitations] = useState([])
  const [review, setReview] = useState(null)
  const [version, setVersion] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [correctionLink, setCorrectionLink] = useState('')
  const [suitable, setSuitable] = useState(false)
  const opened = useRef(false)
  useEffect(() => {
    let active = true
    service.invitations(candidateId).then(rows => { if (active) setInvitations(rows.filter(row => row.versions.length)) }).catch(failure => { if (active) setError(message(failure)) }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [candidateId])
  const run = async action => {
    setBusy(true); setError(''); setNotice(''); setCorrectionLink('')
    try { await action() } catch (failure) { setError(message(failure)) }
    finally { setBusy(false) }
  }
  const open = item => run(async () => {
    const result = await service.formReview(item.id)
    setReview(result); setVersion(String(result.submissions[0]?.version || '')); setNote(''); setSuitable(false)
  })
  // The Onboarding page goes straight to the pre-onboarding form.
  useEffect(() => {
    const item = openKind && !opened.current && invitations.find(row => row.kind === openKind)
    if (item) { opened.current = true; open(item) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitations, openKind])
  const submission = review?.submissions.find(item => String(item.version) === version)
  // Pre-onboarding can only be verified for someone HR found suitable; HR can record that here.
  const needsOutcome = review?.kind === 'pre_onboarding' && review.state === 'submitted' && review.interview_outcome !== 'suitable'
  const reviewAction = action => run(async () => {
    if (action === 'verify' && needsOutcome) await service.saveCandidate({ interview_outcome: 'suitable' }, candidateId)
    const result = await service.reviewForm(review.id, { action, version: Number(version), ...(action === 'correction' ? { note } : {}) })
    setReview(await service.formReview(review.id))
    // Pre-onboarding corrections get a new private link for the candidate.
    const emailed = { sent: ` A new link to the form was emailed to ${result.recipient}.`,
      failed: ' The email could not be sent. Copy the link below and share it with the candidate.',
      no_email: ' Copy the link below and share it with the candidate.' }[result.correction_email] || ''
    setNotice(action === 'verify' ? 'Submission verified.' : `Correction requested.${emailed}`)
    if (result.correction_link) setCorrectionLink(result.correction_link)
    onChanged?.()
  })
  return <div className="ta-online-forms">
    {!review && <div className="tof-invitations">{invitations.map(item => <article key={item.id}><div><strong>{titles[item.kind]}</strong><p>{item.position} · {item.state.replaceAll('_', ' ')}</p></div><button className="ta-button" disabled={busy} onClick={() => open(item)}>View submission</button></article>)}{!invitations.length && <p>{busy ? 'Loading submissions…' : 'No submitted forms for this candidate yet.'}</p>}</div>}
    {review && <section className="tof-review"><h3>{titles[review.kind]}</h3><div className="tof-review-controls"><label>Submission version<select aria-label="Submission version" value={version} onChange={event => setVersion(event.target.value)}>{review.submissions.map(item => <option key={item.id} value={item.version}>Version {item.version} · {new Date(item.created_at).toLocaleString()}</option>)}</select></label><button className="ta-button" disabled={busy} onClick={() => run(async () => { const blob = await service.exportForm(review.id, Number(version)); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `RAD-${review.kind}-v${version}.docx`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) })}>Download Word</button></div>{submission?.attachments?.length > 0 && <div className="tof-review-controls">{submission.attachments.map(file => <button className="ta-button" key={file.id} disabled={busy} onClick={() => run(async () => { const blob = await service.formAttachment(review.id, file.id); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) })}>Download {file.kind === 'photo' ? 'professional photo' : file.name}</button>)}</div>}{submission && <CandidateFormView schema={review.schema} data={submission.data} />}{needsOutcome && (review.interview_outcome === 'not_proceeding'
      ? <p role="alert" className="ta-error">The interview outcome for this person is &quot;Not proceeding&quot;. Change it in Talent Acquisition before verifying.</p>
      : <label className="tof-outcome"><input type="checkbox" checked={suitable} disabled={busy} onChange={event => setSuitable(event.target.checked)} /><span>I confirm this person was interviewed and found suitable. This is saved as their interview outcome.</span></label>)}<label>Correction note<textarea maxLength={4000} value={note} onChange={event => setNote(event.target.value)} /></label><div className="tof-review-actions"><button className="ta-button" disabled={busy || !note.trim() || Number(version) !== review.submissions[0]?.version || !['submitted', 'verified'].includes(review.state)} onClick={() => reviewAction('correction')}>Request correction</button><button className="ta-button ta-primary" disabled={busy || Number(version) !== review.submissions[0]?.version || review.state !== 'submitted' || (needsOutcome && (review.interview_outcome === 'not_proceeding' || !suitable))} onClick={() => reviewAction('verify')}>Verify submission</button><button className="ta-button" onClick={() => setReview(null)}>Back to forms</button></div></section>}
    {error && <p role="alert" className="ta-error">{error}</p>}{notice && <p role="status" className="tof-notice">{notice}</p>}
    {correctionLink && <label className="tof-notice">Link for the candidate (keep it private)<input readOnly value={correctionLink} onFocus={event => event.target.select()} /></label>}
  </div>
}
CandidateSubmissionReview.propTypes = { candidateId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, openKind: PropTypes.string, onChanged: PropTypes.func }
