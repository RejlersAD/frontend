// "Needs attention" on the HR Dashboard. Fixed, readable rules over records the dashboard has already loaded:
// nothing is estimated or predicted, and every line links to the page where the work is done.
const LEVELS = { now: 0, soon: 1, watch: 2 }
export const SIGNAL_LEVELS = { now: 'Do now', soon: 'This week', watch: 'Keep an eye on' }

const DAY = 86400000
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
const verb = (count, one, many) => (count === 1 ? one : many)
const number = value => (Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0)
const list = value => (Array.isArray(value) ? value : [])
const personOf = row => row?.employee_name || row?.name || 'one person'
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
const soonest = (rows, key, now) => rows.map(row => ({ row, days: daysUntil(row[key], now) })).filter(item => item.days != null).sort((a, b) => a.days - b.days)

function hiringSignals({ rows, alerts }, now) {
  const people = list(rows), out = []
  const arrivals = number(alerts?.arrival), checkIns = number(alerts?.check_in), risk = number(alerts?.high)
  if (arrivals) out.push({ id: 'arrivals', level: 'now', count: arrivals, title: `Confirm ${plural(arrivals, 'arrival')}`, reason: 'Their joining day is today or has passed.', action: 'Confirm', route: '/hr/talent-acquisition?view=joining' })
  const ready = people.filter(row => row.next_action === 'create'), nextJoin = soonest(ready, 'joining_date', now)[0]
  if (ready.length) out.push({
    id: 'ready', count: ready.length, level: nextJoin && nextJoin.days <= 7 ? 'now' : 'soon',
    title: `Create ${plural(ready.length, 'employee record')}`,
    reason: nextJoin ? `${personOf(nextJoin.row)} ${nextJoin.days < 0 ? 'was due to join' : 'joins'} ${relativeDay(nextJoin.days)}.` : 'Chosen and cleared, but onboarding cannot start without the record.',
    action: 'Create', route: ready.length === 1 ? `/hr/onboarding?tab=create&candidate=${ready[0].id}` : '/hr/onboarding',
  })
  const forms = people.filter(row => row.next_action === 'form')
  if (forms.length) out.push({ id: 'forms', level: 'soon', count: forms.length, title: `Review ${plural(forms.length, 'pre-onboarding form')}`, reason: `${forms.length === 1 ? personOf(forms[0]) : 'These candidates'} cannot move on until HR checks the form.`, action: 'Review', route: forms.length === 1 ? `/hr/onboarding?form=${forms[0].id}` : '/hr/onboarding' })
  const late = people.filter(row => row.stage === 'onboarding' && row.next_action === 'onboarding' && number(row.onboarding?.overdue) > 0 && row.onboarding.status !== 'completed')
  if (late.length) {
    const tasks = late.reduce((sum, row) => sum + number(row.onboarding.overdue), 0)
    out.push({ id: 'tasks', level: 'soon', count: late.length, title: `${plural(tasks, 'onboarding task')} overdue`, reason: `For ${late.length === 1 ? personOf(late[0]) : `${late.length} new hires`}.`, action: 'Open', route: late.length === 1 && late[0].employee ? `/hr/onboarding?tab=onboarding&user_id=${late[0].employee.user_id}` : '/hr/onboarding' })
  }
  if (risk) out.push({ id: 'risk', level: 'soon', count: risk, title: `${plural(risk, 'new hire')} at high risk of dropping out`, reason: 'Joining watch shows why, and who could step in.', action: 'Open', route: '/hr/talent-acquisition?view=joining' })
  if (checkIns) out.push({ id: 'check-ins', level: 'soon', count: checkIns, title: `Call ${plural(checkIns, 'new hire')}`, reason: 'Their check-in before joining is due.', action: 'Open', route: '/hr/talent-acquisition?view=joining' })
  return out
}

function lifecycleSignals(requests, now) {
  const of = type => list(requests).filter(row => String(row.request_type).toLowerCase() === type)
  const out = [], leaving = of('offboarding'), last = soonest(leaving, 'effective_date', now)[0]
  if (leaving.length) out.push({
    id: 'offboarding', count: leaving.length, level: !last || last.days > 7 ? 'watch' : last.days <= 0 ? 'now' : 'soon',
    title: `${plural(leaving.length, 'offboarding case')} open`,
    reason: last ? `${personOf(last.row)}'s last day ${last.days < 0 ? 'was' : 'is'} ${relativeDay(last.days)}.` : 'No last working day is recorded yet.',
    action: 'Open', route: leaving.length === 1 ? `/hr/onboarding?tab=offboarding&record_id=${leaving[0].request_id}` : '/hr/onboarding?tab=offboarding',
  })
  const joining = of('onboarding'), past = joining.filter(row => daysUntil(row.effective_date, now) < 0)
  if (joining.length) out.push({
    id: 'onboarding', count: joining.length, level: past.length ? 'soon' : 'watch', title: `${plural(joining.length, 'onboarding case')} open`,
    reason: past.length ? `${past.length} still open after the joining date.` : 'None is past a recorded joining date.', action: 'Open', route: '/hr/onboarding',
  })
  return out
}

function requestSignals(pending, now) {
  const out = [], leave = number(pending?.pendingLeaveCount), overtime = number(pending?.pendingOvertimeCount)
  if (leave) {
    const rows = list(pending.pendingLeave), next = soonest(rows, 'start_date', now)[0]
    out.push({
      id: 'leave', count: leave, level: next && next.days <= 3 ? 'now' : 'soon', title: `${plural(leave, 'leave request')} waiting`,
      reason: next ? `${personOf(next.row)}'s leave ${next.days < 0 ? 'started' : 'starts'} ${relativeDay(next.days)}.` : 'Waiting for a decision.',
      action: 'Review', route: leave === 1 && rows[0]?.id ? `/hr/leave-requests/${encodeURIComponent(rows[0].id)}` : '/hr/leave-requests',
    })
  }
  if (overtime) {
    const oldest = soonest(list(pending.pendingOvertime), 'work_date', now)[0]
    out.push({
      id: 'overtime', count: overtime, level: 'soon', title: `${plural(overtime, 'overtime request')} waiting`,
      reason: oldest && oldest.days < 0 ? `Includes overtime worked ${relativeDay(oldest.days)}.` : 'Waiting for approval.',
      action: 'Review', route: '/hr/leave?view=encashment&ot_status=pending',
    })
  }
  const alerts = number(pending?.pendingAlertsCount), salary = number(pending?.pendingSalaryCount), slips = number(pending?.pendingSlipsCount)
  if (salary + slips) out.push({ id: 'salary', count: salary + slips, level: 'soon', title: `${plural(salary + slips, 'salary approval')} waiting`, reason: [salary && plural(salary, 'salary structure'), slips && plural(slips, 'salary slip')].filter(Boolean).join(' and ') + '.', action: 'Review', route: '/hr/payroll?tab=salary' })
  if (alerts) out.push({ id: 'payroll-alerts', count: alerts, level: 'watch', title: `${plural(alerts, 'payroll check')} flagged`, reason: 'Payroll found records that look unusual.', action: 'Open', route: '/hr/payroll' })
  return out
}

function attendanceSignals({ dailyRows, late, notCheckedIn, pattern }, now) {
  const out = [], route = '/hr/employees?tab=timesheet', weekday = now.getDay() >= 1 && now.getDay() <= 5
  if (number(late)) {
    const groups = new Map()
    list(dailyRows).filter(row => row.is_late).forEach(row => { const name = String(row.radai_department || row.department || '').trim(); if (name) groups.set(name, (groups.get(name) || 0) + 1) })
    const [top, second] = [...groups].sort((a, b) => b[1] - a[1])
    out.push({ id: 'late', count: late, level: 'watch', title: `${plural(late, 'late arrival')} today`, reason: top && top[1] > 1 && top[1] > (second?.[1] || 0) ? `${top[0]} has the most (${top[1]}).` : 'No single department stands out.', action: 'Review', route })
  }
  // Mornings and weekends are always low, so only speak up from noon on a working day.
  if (weekday && now.getHours() >= 12) {
    const days = list(pattern), today = days.at(-1)?.present
    const usual = days.slice(0, -1).filter(day => day.present != null && ![0, 6].includes(new Date(`${day.date}T12:00:00`).getDay())).map(day => day.present).sort((a, b) => a - b)
    const middle = usual[Math.floor(usual.length / 2)]
    if (today != null && usual.length >= 3 && today < middle * 0.8) out.push({ id: 'low', count: middle - today, level: 'watch', title: 'Attendance is lower than usual', reason: `${today} checked in, against about ${middle} on a recent working day.`, action: 'Review', route })
  }
  if (weekday && now.getHours() >= 10 && number(notCheckedIn)) out.push({ id: 'missing', count: notCheckedIn, level: 'watch', title: `${notCheckedIn} active ${verb(notCheckedIn, 'employee has', 'employees have')} no check-in today`, reason: 'This can include approved leave and site work.', action: 'Review', route })
  return out
}

/** Ranked by urgency. Within one level, approvals come first: overtime has no other entry point in HR. */
export function buildSignals({ hiring, lifecycleRequests, pending, attendance = {}, now = new Date() }) {
  return [...requestSignals(pending, now), ...hiringSignals(hiring || {}, now), ...lifecycleSignals(lifecycleRequests, now), ...attendanceSignals(attendance, now)]
    .map((signal, index) => ({ ...signal, index }))
    .sort((a, b) => LEVELS[a.level] - LEVELS[b.level] || a.index - b.index)
}

/** One sentence HR can act on without reading the list. */
export function signalSummary(signals) {
  if (!signals.length) return ''
  const now = signals.filter(signal => signal.level === 'now').length, first = signals[0]
  return `${now ? `${plural(now, 'item')} to do now` : 'Nothing urgent'}. Start with: ${first.title.charAt(0).toLowerCase()}${first.title.slice(1)}.`
}

/** The stage where most people are waiting for HR. */
export function hiringBottleneck(rows) {
  const stages = {}
  list(rows).filter(row => row.stage !== 'joined' && row.attention).forEach(row => { stages[row.stage] = (stages[row.stage] || 0) + 1 })
  const [top, second] = Object.entries(stages).sort((a, b) => b[1] - a[1])
  return top && top[1] > (second?.[1] || 0) ? { stage: top[0], count: top[1] } : null
}
