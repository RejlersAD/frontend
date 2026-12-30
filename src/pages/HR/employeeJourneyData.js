// One list for everyone on the way in: chosen in Talent Acquisition, pre-onboarding form, then the onboarding case.
//
// The same person is recognised by identifiers only, never by name:
//  1. candidate ID, shared by new hires and pre-onboarding forms;
//  2. onboarding case ID, which a new hire carries once the employee exists;
//  3. the exact email, because one person can be registered twice in Talent Acquisition.
// A blank email never matches anything.
import { HIRING_ACTIONS, STAGES } from './hiringProgressData.js'

export const FORM_STATES = {
  submitted: { label: 'Ready for review', tone: 'review', next: 'Review the pre-onboarding form' },
  correction_requested: { label: 'Waiting for correction', tone: 'waiting', next: 'Waiting for the person to correct the form' },
  verified: { label: 'Verified', tone: 'verified', next: 'Create the employee record' },
}
export const STAGE_BADGES = { new_hire: 'New hire', form: 'Pre-onboarding form', joined: 'Onboarding', onboarding: 'Onboarding', offboarding: 'Offboarding' }

const emailKey = value => String(value || '').trim().toLowerCase()

export const recordKey = record => record.key || `${record.workflow}-${record.id}`
export const stageOf = record => record.stage || record.workflow

function earlyRecord(hire, form) {
  const id = hire?.id ?? form.candidate
  const stage = form || hire.in_forms ? 'form' : hire.stage === 'joined' ? 'joined' : 'new_hire'
  return {
    key: `candidate-${id}`, id, workflow: 'onboarding', stage, hire, form, linked: [],
    employee_name: form?.name || hire.name,
    position: form?.position || hire?.position || '',
    department: form?.department || '',
    reference: form?.reference || hire.reference,
    email: form?.email || '',
    joining_date: hire?.joining_date || null,
    date: form ? form.submitted_at : hire.joining_date,
    attention: Boolean(form ? form.state === 'submitted' || (form.state === 'verified' && form.can_convert) : hire.attention),
  }
}

/**
 * Join the three sources. Returns
 *  - early: one record per person who has no onboarding case in the workflow yet;
 *  - byCase: onboarding case ID -> { hire, linked } for people who do.
 */
export function buildEmployeeJourney({ cases = [], hires = [], forms = [] }) {
  const caseIds = new Set(cases.filter(record => record.status !== 'cancelled').map(record => String(record.id)))
  const formByCandidate = new Map(forms.map(form => [form.candidate, form]))
  const byCase = new Map()
  const caseEntry = id => {
    if (!byCase.has(String(id))) byCase.set(String(id), { hire: null, linked: [] })
    return byCase.get(String(id))
  }
  const early = []
  for (const hire of hires) {
    const form = formByCandidate.get(hire.id)
    formByCandidate.delete(hire.id)
    // The onboarding case is the furthest stage, so it is the one place this person is shown.
    if (hire.onboarding && caseIds.has(String(hire.onboarding.id))) caseEntry(hire.onboarding.id).hire = hire
    else early.push(earlyRecord(hire, hire.employee ? undefined : form))
  }
  for (const form of formByCandidate.values()) early.push(earlyRecord(null, form))

  // New hires carry no email. The forms list says which other candidates share a form's email.
  const emailByReference = new Map()
  for (const form of forms) {
    const email = emailKey(form.email)
    if (!email) continue
    for (const reference of [form.reference, ...(form.also_registered || [])]) emailByReference.set(reference, email)
  }
  // Only work in progress is joined by email: a returning employee's finished case must not swallow a new form.
  const caseByEmail = new Map()
  for (const record of cases) {
    if (['completed', 'cancelled'].includes(record.status)) continue
    const emails = [emailKey(record.employee_email), emailByReference.get(byCase.get(String(record.id))?.hire?.reference)]
    emails.filter(email => email && !caseByEmail.has(email)).forEach(email => caseByEmail.set(email, record.id))
  }
  const result = []
  const groups = new Map()
  for (const record of early) {
    const email = record.stage === 'joined' ? '' : emailByReference.get(record.reference)
    if (!email) result.push(record)
    else if (caseByEmail.has(email)) caseEntry(caseByEmail.get(email)).linked.push(record)
    else groups.set(email, [...(groups.get(email) || []), record])
  }
  for (const group of groups.values()) {
    const [furthest, ...others] = group.sort((a, b) => (b.stage === 'form') - (a.stage === 'form') || b.attention - a.attention || b.id - a.id)
    result.push({ ...furthest, linked: others, attention: furthest.attention || others.some(record => record.attention) })
  }
  return { early: result, byCase }
}

/** Add what Talent Acquisition knows to an existing onboarding case, without changing the case itself. */
export function withJourney(record, byCase) {
  const entry = record.workflow === 'onboarding' ? byCase.get(String(record.id)) : null
  if (!entry) return record
  return { ...record, hire: entry.hire, linked: entry.linked, reference: entry.hire?.reference,
    attention: Boolean(entry.hire?.attention) || entry.linked.some(item => item.attention) }
}

/** A finished checklist is still open work until the person has actually joined. */
export const awaitsArrival = record => Boolean(record.hire) && record.hire.stage !== 'joined'

/** What HR can do next for this person. Empty for a case, whose own Review button stays as it is. */
export function journeyActions(record) {
  const { hire, form } = record
  if (!record.stage) return hire?.next_action === 'joining' ? [{ id: 'joining', label: HIRING_ACTIONS.joining, primary: true }] : []
  if (form) {
    const actions = [{ id: 'form', label: form.state === 'submitted' ? 'Review form' : 'View form', primary: false }]
    if (form.state === 'verified' && form.can_convert) actions.push({ id: 'create', label: 'Create employee', primary: true })
    else if (form.state === 'verified' && hire?.next_action === 'candidate') actions.push({ id: 'candidate', label: HIRING_ACTIONS.candidate, primary: false })
    return actions
  }
  return [{ id: hire.next_action, label: HIRING_ACTIONS[hire.next_action], primary: hire.next_action === 'create' }]
}

export function journeyState({ hire, form }) {
  if (!form) return { label: STAGES[hire.stage], tone: `lw-hire-${hire.stage}`, next: hire.next_step }
  const { label, tone, next } = FORM_STATES[form.state]
  return { label, tone: `lw-form-${tone}`, next: form.state === 'verified' ? hire?.next_step || (form.can_convert ? next : '') : next }
}

/** Documents promised or missing on the submitted form, as one short line. */
export function pendingDocuments({ form }) {
  const pending = form?.documents_pending || []
  return pending.length ? `${pending.length} ${pending.length === 1 ? 'document' : 'documents'} still to come` : ''
}

/** Same-email candidates that are not already joined to this row (for example someone who only applied). */
export const otherRegistrations = ({ form, linked = [] }) => (form?.also_registered || [])
  .filter(reference => !linked.some(record => record.reference === reference))

export const inScope = (record, { entity, department }) => (entity === 'all' || record.branch === entity)
  && (department === 'all' || record.department === department)

export function isUpcoming(date, dateRange, now = new Date()) {
  if (!date) return false
  const key = value => [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-')
  const end = new Date(now)
  end.setDate(end.getDate() + Number(dateRange))
  const day = String(date).slice(0, 10)
  return day >= key(now) && (dateRange === 'all' || day <= key(end))
}
