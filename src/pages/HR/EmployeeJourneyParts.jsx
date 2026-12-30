import PropTypes from 'prop-types'
import { AtSign, CalendarDays, ClipboardCheck, FileText, Hash } from 'lucide-react'
import CandidateSubmissionReview from './CandidateSubmissionReview'
import TalentDialog from './TalentDialog'
import { formatOnboardingDate } from './onboardingDashboardData'
import { progressText } from './hiringProgressData'
import { journeyActions, journeyState, otherRegistrations, pendingDocuments } from './employeeJourneyData'

const record = PropTypes.object

export function JourneyActions({ record: person, onAction }) {
  return journeyActions(person).map(({ id, label, primary }) => <button key={id} type="button" className={`lw-review${primary ? ' lw-primary' : ''}`} aria-label={`${label}: ${person.employee_name}`}
    onClick={event => { event.stopPropagation(); onAction(person, id) }}>{label}</button>)
}
JourneyActions.propTypes = { record: record.isRequired, onAction: PropTypes.func.isRequired }

/** Reference, plus any second registration of the same person with its own next step. */
export function JourneyIdentity({ record: person, onAction }) {
  const others = otherRegistrations(person)
  const number = person.stage && person.hire?.employee?.number
  if (!person.reference && !person.linked?.length) return null
  return <span className="lw-journey-identity">
    {person.stage && <small>{[person.reference, number, person.email].filter(Boolean).join(' · ')}</small>}
    {(person.linked || []).map(item => <small key={item.key} className="lw-forms-match">Same email as {item.reference} ({item.employee_name}): {journeyActions(item).map(({ id, label }) => <button key={id} type="button" className="lw-link" aria-label={`${label}: ${item.reference}`}
      onClick={event => { event.stopPropagation(); onAction(item, id) }}>{label}</button>)}</small>)}
    {others.length > 0 && <small className="lw-forms-match">Same email as {others.join(', ')} in Talent Acquisition</small>}
  </span>
}
JourneyIdentity.propTypes = { record: record.isRequired, onAction: PropTypes.func.isRequired }

export function JourneyProgress({ record: person }) {
  const { label, tone, next } = journeyState(person)
  const tasks = person.hire && progressText(person.hire)
  return <span className="lw-journey-progress"><span className={`lw-form-state ${tone}`}>{label}</span>{next && next !== label && <small className={person.hire?.attention && !person.form ? 'lw-hire-due' : ''}>{next}</small>}{pendingDocuments(person) && <small>{pendingDocuments(person)}</small>}{tasks && <small>{tasks}</small>}</span>
}
JourneyProgress.propTypes = { record: record.isRequired }

/** Workflow details for someone who has no onboarding checklist yet. */
export function JourneyDetails({ record: person, onAction }) {
  const { label, tone, next } = journeyState(person)
  const facts = [
    [Hash, 'Talent Acquisition reference', person.reference],
    [AtSign, 'Email', person.email],
    [FileText, 'Form submitted', person.form && formatOnboardingDate(person.form.submitted_at)],
    [FileText, 'Documents still to come', person.form?.documents_pending?.join(', ')],
    [CalendarDays, 'Joining date', formatOnboardingDate(person.joining_date)],
  ].filter(([, , value]) => value)
  return <>
    <dl className="lw-journey-facts">{facts.map(([Icon, name, value]) => <div key={name}><Icon size={15} aria-hidden="true" /><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <p className="lw-journey-note">{person.stage === 'joined' ? 'This person has joined. There is no onboarding checklist for them.' : 'The onboarding checklist starts once the employee record is created.'}</p>
    <div className="lw-next"><h3>Next action</h3><p><span className={`lw-form-state ${tone}`}>{label}</span>{next !== label && next}</p><div className="lw-row-actions lw-journey-actions"><JourneyActions record={person} onAction={onAction} /></div></div>
  </>
}
JourneyDetails.propTypes = { record: record.isRequired, onAction: PropTypes.func.isRequired }

export function PreOnboardingFormDialog({ candidateId, form, onClose, onChanged, onCreateEmployee }) {
  return <TalentDialog title="Pre-onboarding form" onClose={onClose}>
    <CandidateSubmissionReview key={candidateId} candidateId={candidateId} openKind="pre_onboarding" onChanged={onChanged} />
    {form?.state === 'verified' && form.can_convert && <div className="lw-forms-next"><p><ClipboardCheck size={18} />The form is verified. Create the employee to start onboarding.</p><button className="ta-button ta-primary" onClick={() => onCreateEmployee(candidateId)}>Create employee</button></div>}
  </TalentDialog>
}
PreOnboardingFormDialog.propTypes = { candidateId: PropTypes.number.isRequired, form: PropTypes.object, onClose: PropTypes.func.isRequired, onChanged: PropTypes.func.isRequired, onCreateEmployee: PropTypes.func.isRequired }
