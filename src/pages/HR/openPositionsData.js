export const HEALTH = { overdue: 'Late', risk: 'At risk', filled: 'Ready to close', on_track: 'On track', closed: 'Closed' }
export const REASONS = { new_position: 'New position', replacement: 'Replacement for a departing employee', temporary: 'Temporary position', other: 'Other' }
export const STAGE_GROUPS = [['new', 'New'], ['shortlisted', 'Shortlisted'], ['interview', 'Interview'], ['offer', 'Offer'], ['hired', 'Hired']]
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
export const longDate = value => value
  ? new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'
export const dayText = ({ days_left: days }) => days === null ? 'no target date' : days < 0 ? `${plural(-days, 'day')} late` : days === 0 ? 'due today' : `${plural(days, 'day')} left`

const NONE = { needed: 1, filled: 0, remaining: 1, stages: { new: 0, shortlisted: 0, interview: 0, offer: 0, hired: 0 }, out: 0, days_open: 0, days_left: null, reason: '', next_step: '', next_action: '', next_candidate: null, same_title: false }
export const positionProgress = job => ({ ...NONE, health: job.is_open ? 'on_track' : 'closed', ...job.progress })

const ORDER = ['overdue', 'risk', 'filled', 'on_track', 'closed']
/** Most urgent first, then the nearest target date. */
export const sortPositions = jobs => [...jobs].sort((a, b) => ORDER.indexOf(a.progress.health) - ORDER.indexOf(b.progress.health)
  || (a.progress.days_left ?? 9999) - (b.progress.days_left ?? 9999) || a.title.localeCompare(b.title))

const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
const COMMON = new Set(['senior', 'junior', 'lead', 'manager', 'engineer', 'officer', 'assistant', 'and', 'the', 'for'])
/** People still in the early steps for another position who fit by department or skills. HR decides. */
export const suggestPeople = (job, candidates) => {
  const words = job.title.toLowerCase().split(/[^a-z0-9&+]+/).filter(word => word.length > 2 && !COMMON.has(word))
  return candidates.filter(person => !same(person.position, job.title) && ['Applied', 'Shortlisted', 'Interview'].includes(person.status)
    && !person.conversion?.employee && person.interview_outcome !== 'not_proceeding')
    .map(person => {
      const known = `${person.skills || ''} ${person.position || ''}`.toLowerCase().split(/[^a-z0-9&+]+/)
      const shared = words.filter(word => known.includes(word)), department = Boolean(job.department) && same(person.department, job.department)
      return { person, score: shared.length * 2 + Number(department), why: shared.length ? `matches ${shared.join(', ')}` : 'same department' }
    })
    .filter(item => item.score).sort((a, b) => b.score - a.score || a.person.name.localeCompare(b.person.name)).slice(0, 5)
}
