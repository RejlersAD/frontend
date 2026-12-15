/** HR topics. Keep the values in step with backend apps/core/hr_help_desk.py. */
export const HR_TOPICS = [
  ['leave', 'Leave and absence'], ['payroll', 'Payroll and salary'], ['documents', 'Documents and letters'],
  ['insurance', 'Insurance and benefits'], ['visa', 'Visa and residency'],
  ['onboarding', 'Onboarding and offboarding'], ['workplace', 'Workplace concern'], ['other', 'Other HR matter'],
]

export const HELP_DESK_STATUSES = {
  new: ['New', 'blue'], assigned: ['Assigned', 'blue'], in_progress: ['In progress', 'amber'],
  waiting_user: ['Waiting for employee', 'violet'], responded: ['Replied', 'violet'],
  pending_confirmation: ['Employee to confirm', 'violet'], escalated: ['Escalated', 'red'],
  reopened: ['Reopened', 'red'], resolved: ['Resolved', 'green'], closed: ['Closed', 'green'], spam: ['Spam', 'grey'],
}
export const HELP_DESK_PRIORITIES = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' }
export const HELP_DESK_VIEWS = [
  ['action', 'Needs action'], ['open', 'All open'], ['new', 'New'], ['unassigned', 'Unassigned'], ['waiting', 'Waiting on employee'],
  ['overdue', 'Overdue'], ['mine', 'Assigned to me'], ['completed', 'Completed'], ['all', 'Everything'],
]
export const EMPTY_HELP_DESK_FILTERS = { search: '', status: '', urgency: '', topic: '', assigned_to: '', overdue: '', sort: '' }

export const statusLabel = value => HELP_DESK_STATUSES[value]?.[0] || 'Not recorded'
export const statusTone = value => HELP_DESK_STATUSES[value]?.[1] || 'grey'
export const isCompleted = status => ['resolved', 'closed', 'spam'].includes(status)

/** Query for the list endpoint: only the filters that are set, plus view and page. */
export function helpDeskQuery(view, filters, page = 1) {
  const set = Object.entries(filters).map(([key, value]) => [key, String(value ?? '').trim()]).filter(([, value]) => value)
  return { view, page, ...Object.fromEntries(set) }
}
export const activeFilterCount = filters =>
  Object.entries(filters).filter(([key, value]) => key !== 'sort' && String(value ?? '').trim()).length

/** The first message can repeat the original request, which the page already shows on its own. */
export function conversationOf(enquiry) {
  return (enquiry?.messages || []).filter((message, index) => !(index === 0 && message.sender_type === 'requester'
    && !message.is_internal && message.body?.trim() === enquiry.message?.trim()))
}

export function dueText(enquiry, now = Date.now()) {
  if (isCompleted(enquiry?.status)) return 'Completed'
  if (['waiting_user', 'responded', 'pending_confirmation'].includes(enquiry?.status)) return 'Waiting on employee'
  const due = Date.parse(enquiry?.due_at || '')
  if (!Number.isFinite(due)) return 'No deadline'
  const hours = Math.abs(due - now) / 3600000
  const span = hours < 1 ? 'under 1 hour' : hours < 48 ? `${Math.floor(hours)} h` : `${Math.floor(hours / 24)} days`
  return due < now ? `Overdue by ${span}` : `Due in ${span}`
}

// ── Report ──────────────────────────────────────────────────────────────────

/** First day of the period before or after this one, as YYYY-MM-DD. */
export function shiftPeriod({ kind, date }, step) {
  const day = new Date(`${date}T00:00:00Z`)
  if (kind === 'month') day.setUTCMonth(day.getUTCMonth() + step, 1)
  else day.setUTCDate(day.getUTCDate() + 7 * step)
  return day.toISOString().slice(0, 10)
}
export const percentText = figures => figures.replies_due ? `${Math.round(100 * figures.replies_on_time / figures.replies_due)}%` : '—'
export const durationText = hours => hours < 1 ? 'under 1 hour' : hours < 48 ? `${hours} hours` : `${Math.round(hours / 2.4) / 10} days`

export const balanceText = (figures, partial) => [
  `${figures.opening} open at the start`, `+ ${figures.received} received`, figures.reopened && `+ ${figures.reopened} reopened`,
  `− ${figures.handled} handled${figures.passed ? ` (${figures.resolved} resolved, ${figures.passed} passed on)` : ''}`, `= ${figures.closing} open ${partial ? 'now' : 'at the end'}`].filter(Boolean).join(' ')

/** Whole-number axis with at most five ticks. */
export function chartScale(values) {
  const highest = Math.max(1, ...values)
  const unit = 10 ** Math.floor(Math.log10(highest / 4 || 1))
  const step = Math.max(1, [1, 2, 5, 10].map(factor => factor * unit).find(size => highest / size <= 4) || highest)
  const top = Math.ceil(highest / step) * step
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step) }
}
