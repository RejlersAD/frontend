// Synthetic people only; no request leaves the browser.
export const people = [
  ['E1', 'Alpha Person', 22, 2, 0, 20], ['E2', 'Beta Person', 22, 22, 0, 0], ['E3', 'Gamma Person', 22, 17, 0, 5],
  ['E4', 'Delta Person', 22, 24, 0, -2], ['E5', 'Epsilon Person', 22, 32, 0, -10], ['E6', 'Same Name', 22, 4, 0, 18], ['E7', 'Same Name', 22, 12, 0, 10],
].map(([employee_code, employee_name, total_earned, total_taken, total_encashed, leave_balance]) => ({
  id: `rec-${employee_code}`, employee_code, employee_name, department: 'Engineering', job_title: 'Engineer', branch: 'RAD', joining_date: '2020-01-01',
  total_earned, total_taken, total_encashed, leave_balance, carryforward: 0, annual_entitlement: 22,
  taken_by_month: [0, 0, 0, 0, 0, 0, 0, 2, 0, total_taken - 2, 0, 0], monthly_breakdown: [],
}))
export const leaveTypes = [
  { id: 1, code: 'AL', name: 'Annual Leave', category: 'annual', requires_document: false },
  { id: 2, code: 'SL', name: 'Sick Leave', category: 'sick', requires_document: true },
]
export const request = (id, employee_code, status, extra = {}) => ({
  id, employee: 'user-1', employee_code, employee_name: people.find(p => p.employee_code === employee_code).employee_name, department: 'Engineering',
  leave_type: 1, leave_type_detail: leaveTypes[0], start_date: '2026-12-21', end_date: '2026-12-23', days_requested: '3.00', status,
  status_display: { PENDING: 'Pending', RM_APPROVED: 'Manager Approved', APPROVED: 'Approved', CANCELLED: 'Cancelled' }[status], created_at: '2026-12-10T08:00:00Z',
  reason: 'Family holiday', approval_steps: [], review_stage: status === 'RM_APPROVED' ? 'hr_review' : 'manager_review', can_review: status === 'RM_APPROVED', can_refer: false, line_manager_name: 'Line Manager', ...extra,
})
export const preview = [{ employee_code: 'E1', employee_name: 'Alpha Person', days_encashed: 1.83, daily_rate: 500, encashment_pay: 915 }]

/** Serve a small leave API from memory. `state` may be changed by the test. */
export async function mockLeave(page, overrides = {}) {
  const state = { records: structuredClone(people), requests: [request('r1', 'E1', 'RM_APPROVED'), request('r2', 'E2', 'APPROVED', { start_date: '2026-12-14', end_date: '2026-12-14', days_requested: '1.00' })], encashment: { status: 'not_run' }, posts: [], queries: [], fail: {}, ...overrides }
  await page.clock.setFixedTime(new Date(overrides.now || '2026-12-14T09:00:00+04:00'))
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url()); const path = url.pathname.split('/api/v1')[1]; const method = route.request().method()
    const fail = Object.entries(state.fail).find(([key]) => `${method} ${path}`.includes(key))
    if (method !== 'GET') state.posts.push({ path, body: route.request().postData() })
    else state.queries.push(path + url.search)
    if (fail) return route.fulfill({ status: fail[1].status, json: fail[1].json })
    const action = path.match(/leave-requests\/([^/]+)\/(approve|reject|cancel|rm-approve)\//)
    if (action) {
      const item = state.requests.find(r => r.id === action[1])
      const next = { approve: 'APPROVED', reject: 'REJECTED', cancel: 'CANCELLED', 'rm-approve': 'RM_APPROVED' }[action[2]]
      Object.assign(item, { status: next, status_display: next, can_review: false })
      if (next === 'APPROVED') { const r = state.records.find(x => x.employee_code === item.employee_code); r.leave_balance -= 3; r.total_taken += 3 }
      return route.fulfill({ json: item })
    }
    if (path.includes('leave-encashment/run')) { state.encashment = { status: 'success', records_processed: 1, total_days_encashed: 1.83, total_pay: 915 }; state.records[0].leave_balance -= 1.83; return route.fulfill({ status: 201, json: { records_processed: 1, preview } }) }
    if (path.includes('leave-encashment/preview')) return route.fulfill({ json: { preview } })
    if (path.includes('leave-encashment')) return route.fulfill({ json: state.encashment })
    if (path.includes('/leave-types')) return route.fulfill({ json: leaveTypes })
    if (path.includes('manager-options')) return route.fulfill({ json: { results: [], default: null } })
    if (path.includes('/leave-records/rec-')) return route.fulfill({ json: state.records.find(r => path.includes(r.id)) })
    if (path.includes('/leave-records')) return route.fulfill({ json: { results: url.searchParams.get('mine') ? state.records.slice(0, 1) : state.records } })
    if (path.includes('/leave-requests')) {
      if (method === 'POST') { const created = request('new', 'E1', 'PENDING'); state.requests.unshift(created); return route.fulfill({ status: 201, json: created }) }
      const year = url.searchParams.get('year')
      return route.fulfill({ json: { results: state.requests.filter(r => !year || r.start_date.startsWith(year) || r.end_date.startsWith(year)) } })
    }
    if (path.includes('/users/me') || path.includes('/profile')) return route.fulfill({ json: { employee_id: 'E1', user: { id: 'user-1', first_name: 'Test', last_name: 'Employee' } } })
    return route.fulfill({ json: { results: [], count: 0 } })
  })
  return state
}
