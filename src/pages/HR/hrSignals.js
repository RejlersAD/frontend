// Date wording and the "most are waiting at" rule for Hiring to joining on the HR Dashboard.
const DAY = 86400000
const list = value => (Array.isArray(value) ? value : [])
const dayOf = value => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''))
  return match ? Date.UTC(+match[1], +match[2] - 1, +match[3]) / DAY : null
}
const todayOf = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY
export const daysUntil = (value, now = new Date()) => {
  const day = dayOf(value)
  return day == null ? null : day - todayOf(now)
}
export const relativeDay = days => (days == null ? '' : days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === -1 ? 'yesterday'
  : days > 0 ? `in ${days} days` : `${-days} days ago`)

/** The stage where most people are waiting for HR. */
export function hiringBottleneck(rows) {
  const stages = {}
  list(rows).filter(row => row.stage !== 'joined' && row.attention).forEach(row => { stages[row.stage] = (stages[row.stage] || 0) + 1 })
  const [top, second] = Object.entries(stages).sort((a, b) => b[1] - a[1])
  return top && top[1] > (second?.[1] || 0) ? { stage: top[0], count: top[1] } : null
}
