import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { ClipboardCheck, RefreshCw } from 'lucide-react'
import { talentAcquisitionService as service } from '../../services/talentAcquisition.service'
import CandidateSubmissionReview from './CandidateSubmissionReview'
import TalentDialog from './TalentDialog'
import { formatOnboardingDate } from './onboardingDashboardData'

const states = {
  submitted: { label: 'Ready for review', tone: 'review' },
  correction_requested: { label: 'Waiting for correction', tone: 'waiting' },
  verified: { label: 'Verified', tone: 'verified' },
}

/** People who completed the Pre-Onboarding form and are not employees yet: review, verify, create employee. */
export default function PreOnboardingForms({ onCreateEmployee, openCandidate, onReviewClosed, refreshKey }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [denied, setDenied] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [reviewing, setReviewing] = useState(null)
  const load = useCallback(() => service.preOnboardingForms()
    .then(result => { setData(result); setError(false); return result })
    .catch(failure => { if ([401, 403].includes(failure?.response?.status)) setDenied(true); else setError(true) }), [])
  useEffect(() => { load() }, [load, refreshKey])
  // /hr/onboarding?form=<candidate> (from the notification) opens that person's form straight away.
  useEffect(() => { if (openCandidate) setReviewing(openCandidate) }, [openCandidate])
  // The forms hold personal data: people without Human Resources access do not see this section.
  if (denied) return null

  const forms = data?.forms || []
  const current = forms.find(form => form.candidate === reviewing)
  const close = () => { setReviewing(null); onReviewClosed?.(); load() }
  return <section className="lw-panel lw-forms" aria-label="Completed pre-onboarding forms">
    <div className="lw-panel-heading"><h2>Completed pre-onboarding forms{data && ` (${forms.length})`}</h2>
      {forms.length > 5 && <button className="lw-link" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer' : `View all (${forms.length})`}</button>}</div>
    {error ? <p className="lw-empty" role="alert">The submitted forms could not be loaded. <button className="lw-link" onClick={load}>Try again</button></p>
      : !data ? <p className="lw-empty" role="status"><RefreshCw size={14} className="animate-spin" /> Loading submitted forms…</p>
        : !forms.length ? <p className="lw-empty">No forms are waiting. A form appears here as soon as the person submits it.</p>
          : <div className="lw-table-scroll"><table className="lw-forms-table"><thead><tr><th>Person</th><th>Position</th><th>Submitted</th><th>Status</th><th>Next step</th></tr></thead>
            <tbody>{(showAll ? forms : forms.slice(0, 5)).map(form => <tr key={form.candidate}>
              <td><strong>{form.name}</strong><small>{form.reference} · {form.email}</small>{form.also_registered.length > 0 && <small className="lw-forms-match">Same email as {form.also_registered.join(', ')} in Talent Acquisition</small>}</td>
              <td>{form.position || 'Not set'}</td>
              <td>{formatOnboardingDate(form.submitted_at.slice(0, 10))}</td>
              <td><span className={`lw-form-state lw-form-${states[form.state].tone}`}>{states[form.state].label}</span></td>
              <td><div className="lw-row-actions"><button className="lw-review" aria-label={`Open form of ${form.name}`} onClick={() => setReviewing(form.candidate)}>{form.state === 'submitted' ? 'Review form' : 'View form'}</button>
                {form.state === 'verified' && form.can_convert && <button className="lw-review lw-primary" aria-label={`Create employee from ${form.name}`} onClick={() => onCreateEmployee(form.candidate)}>Create employee</button>}</div></td>
            </tr>)}</tbody></table></div>}
    {data?.started > 0 && <p className="lw-forms-note">{data.started} {data.started === 1 ? 'form has' : 'forms have'} been saved but not submitted yet. They appear here once submitted.</p>}
    {reviewing && <TalentDialog title="Pre-onboarding form" onClose={close}>
      <CandidateSubmissionReview key={reviewing} candidateId={reviewing} openKind="pre_onboarding" onChanged={load} />
      {current?.state === 'verified' && current.can_convert && <div className="lw-forms-next"><p><ClipboardCheck size={18} />The form is verified. Create the employee to start onboarding.</p><button className="ta-button ta-primary" onClick={() => onCreateEmployee(reviewing)}>Create employee</button></div>}
    </TalentDialog>}
  </section>
}
PreOnboardingForms.propTypes = {
  onCreateEmployee: PropTypes.func.isRequired,
  openCandidate: PropTypes.number,
  onReviewClosed: PropTypes.func,
  refreshKey: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
}
