import { test, expect } from '@playwright/test'

const progress = extra => ({ needed: 2, filled: 0, remaining: 2, stages: { new: 1, shortlisted: 0, interview: 0, offer: 0, hired: 0 }, out: 0, days_open: 12, days_left: 10, health: 'risk', reason: '10 days left and 2 places without anyone at offer stage', next_step: 'Review Amira Example', next_action: 'candidate', next_candidate: 1, same_title: false, ...extra })
const option = (value, note) => ({ value, allowed: true, hint: '', note })
const person = (id, name, extra) => ({ id, name, email: `p${id}@example.test`, reference: `CAN-000${id}`, position: 'Process Engineer', department: 'Process', status: 'Applied', skills: '', created_at: '2026-12-01T08:00:00Z', timeline: [], status_options: [option('Applied'), option('Shortlisted')], conversion: { allowed: false }, ...extra })
const job = (id, title, extra) => ({ id, title, department: 'Process', is_open: true, positions: 2, source: 'manual', hiring_manager: 'Lead Example', location: 'Abu Dhabi', target_join_date: '2027-01-02', created_at: '2026-12-11T08:00:00Z', candidates: [], requisition: null, progress: progress(), ...extra })

async function setup(page, { actions = ['read', 'create', 'update'], search = '', jobs, refuse } = {}) {
  const state = { calls: [], errors: [] }
  const people = [person(1, 'Amira Example'), person(2, 'Omar Example', { status: 'Offer Accepted', conversion: { allowed: true }, position: 'Project Manager' }), person(3, 'Lina Example', { position: 'Safety Engineer' }), person(4, 'Far Example', { position: 'Accountant', department: 'Finance' })]
  const rows = jobs || [
    job(1, 'Process Engineer', { candidates: [{ id: 1, name: 'Amira Example', status: 'Applied' }] }),
    job(2, 'Project Manager', { candidates: [{ id: 2, name: 'Omar Example', status: 'Offer Accepted' }], requisition: 5, source: 'requisition', requisition_reference: 'REQ-5', request_details: { id: 5, reference: 'REQ-5', requested_by: 'Requester', approvals: [{ label: 'Manager', approver: 'Boss', status: 'approved' }] }, progress: progress({ health: 'on_track', reason: '', days_left: 90, next_step: 'Convert Omar Example to an employee when the offer is agreed', next_candidate: 2 }) }),
    job(3, 'Drafter', { positions: 1, progress: progress({ needed: 1, filled: 1, remaining: 0, health: 'filled', reason: '', next_step: 'All places are filled. Close the position', next_action: 'close', next_candidate: null }) }),
    job(4, 'Old Role', { is_open: false, progress: progress({ health: 'closed', next_step: '', next_action: '' }) }),
    job(5, 'Website Role', { source: 'rejlers_careers' })]
  page.on('pageerror', error => state.errors.push(error.message))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'x', roles: [], module_actions: { hr_management: actions } } }))
  await page.route('**/hr/recruitment-application-links/', route => { state.calls.push(route.request().postDataJSON()); return route.fulfill({ status: 201, json: { id: 1, link: 'https://example.test/apply' } }) })
  await page.route('**/hr/recruitment-candidates/**', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { count: people.length, next: null, results: people } })
    const target = people.find(item => item.id === Number(route.request().url().match(/candidates\/(\d+)/)[1])), body = route.request().postDataJSON()
    state.calls.push([target.id, body]); Object.assign(target, 'from' in body ? { status: body.status } : body)
    return route.fulfill({ json: target })
  })
  await page.route('**/hr/recruitment-openings/**', route => {
    const method = route.request().method(), body = method === 'GET' ? null : route.request().postDataJSON()
    if (route.request().url().includes('set-approver')) {
      if (method === 'GET') return route.fulfill({ json: [{ id: 7, name: 'New Manager', title: 'Head of Piping', department: 'Piping', suggested: true }, { id: 8, name: 'Other Person', title: 'Lead', department: 'Process' }] })
      state.calls.push(body)
      if (refuse) return route.fulfill({ status: 400, json: { detail: refuse } })
      state.more = []; return route.fulfill({ json: { approver: 'Other Person' } })
    }
    if (route.request().url().includes('pending-requests')) return route.fulfill({ json: [{ id: 9, reference: 'REQ-9', title: 'Piping Designer', department: 'Piping', positions: 1, requested_by: 'Requester', step: 1, steps: 3, waiting_on: 'Department head', approver: '' }, ...(state.more || [])] })
    if (method === 'GET') {
      rows.forEach(row => { row.candidates = people.filter(item => item.position === row.title).map(({ id, name, status }) => ({ id, name, status })) })
      return route.fulfill({ json: { count: rows.length, next: null, results: rows } })
    }
    state.calls.push(body)
    if (refuse) return route.fulfill({ status: 400, json: { detail: [refuse] } })
    if (method === 'POST') { const made = job(50, body.title, { ...body, progress: progress({ health: 'on_track', next_step: 'No active candidates. Send an application link', next_action: 'link', next_candidate: null }) }); rows.push(made); return route.fulfill({ status: 201, json: made }) }
    const row = rows.find(item => item.id === Number(route.request().url().match(/openings\/(\d+)/)[1]))
    Object.assign(row, body); if ('is_open' in body) row.progress = { ...row.progress, health: body.is_open ? 'on_track' : 'closed' }
    return route.fulfill({ json: row })
  })
  await page.goto(`/tests/hr-enhancements/talent.html${search}`)
  await expect(page.getByRole('heading', { name: 'Talent Acquisition', exact: true })).toBeVisible()
  return state
}
const list = page => page.getByRole('region', { name: 'Positions', exact: true })
const card = page => page.getByRole('region', { name: /^Position: / })

test('positions are ranked by urgency with progress and a next step', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 900 })
  const state = await setup(page)
  await page.getByRole('button', { name: 'Open Jobs 3', exact: true }).click()
  await expect(list(page).getByRole('button')).toHaveCount(3)
  await expect(list(page).getByRole('button').first()).toHaveAccessibleName('Process Engineer, At risk')
  await expect(page.getByRole('region', { name: 'Positions summary' })).toContainText('People still needed 4')
  await expect(card(page)).toContainText('10 days left and 2 places without anyone at offer stage')
  await expect(page.getByRole('region', { name: 'Waiting for approval' })).toContainText('Step 1 of 3: waiting for Department head, no approver assigned yet')
  await page.screenshot({ path: testInfo.outputPath('positions.png') })
  await card(page).getByLabel('Status of Amira Example').selectOption('Shortlisted')
  await expect(page.getByRole('status')).toContainText('Amira Example moved from Applied to Shortlisted.')
  await page.getByRole('button', { name: 'Needs attention (2)' }).click()
  await expect(list(page).getByRole('button')).toHaveCount(2)
  await page.getByRole('button', { name: 'Open (3)' }).click()
  await page.getByRole('searchbox', { name: 'Search positions' }).fill('REQ-5')
  await expect(card(page)).toHaveAccessibleName('Position: Project Manager')
  await card(page).getByText('Man power request REQ-5').click()
  await expect(card(page)).toContainText('Boss · Approved')
  await expect(card(page).getByRole('button', { name: 'Convert Omar Example' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Open candidate' }).click()
  await expect(page.getByRole('complementary')).toHaveAccessibleName('Candidate details: Omar Example')
  expect(state.errors).toEqual([])
})

test('waiting for approval shows people, waiting time, a stuck step and refreshes after an approval', async ({ page }, testInfo) => {
  const state = await setup(page, { search: '?view=positions' })
  const waiting = page.getByRole('region', { name: 'Waiting for approval' }), summary = page.getByRole('region', { name: 'Positions summary' })
  await expect(summary).toContainText('Waiting for approval 1')
  state.more = [
    { id: 10, reference: 'REQ-10', title: 'Planner', department: 'AI', positions: '10', requested_by: 'Requester', step: 2, steps: 2, waiting_on: 'HR Approval', approver: 'HR Person', waiting_days: 29, can_approve: true },
    { id: 11, reference: 'REQ-11', title: 'Welder', department: 'Piping', positions: '1', requested_by: 'Requester', step: 1, steps: 2, waiting_on: 'Reporting Manager', approver: 'Gone Person', approver_left: true, waiting_days: 1 }]
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(summary).toContainText('Waiting for approval 3')
  const planner = waiting.getByRole('link', { name: /^Planner/ })
  await expect(planner).toContainText('10 places')
  await expect(planner).toContainText('Step 2 of 2: waiting for HR Approval (HR Person) for 29 days')
  await expect(planner).toContainText('You can approve this')
  await expect(planner).toHaveAttribute('href', '/requisition-approvals/10')
  await expect(waiting.getByRole('link', { name: /^Welder/ })).toContainText('Gone Person no longer has an active account')
  await expect(waiting.getByText('You can approve this')).toHaveCount(1)
  await page.screenshot({ path: testInfo.outputPath('waiting.png'), fullPage: true })
  state.more = []
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(planner).toHaveCount(0)
})

test('HR gives a stuck approval to someone else', async ({ page }, testInfo) => {
  const stuck = { id: 11, reference: 'REQ-11', title: 'Welder', department: 'Piping', positions: '1', requested_by: 'Requester', step: 1, steps: 2, waiting_on: 'Reporting Manager', approver: 'Gone Person', approver_left: true, waiting_days: 1 }
  const open = page.getByRole('button', { name: 'Choose a new approver for Welder' }), dialog = page.getByRole('dialog')
  const focus = () => page.evaluate(() => window.dispatchEvent(new Event('focus')))
  let state = await setup(page, { search: '?view=positions', refuse: 'This step can no longer be given to someone else.' })
  state.more = [stuck]; await focus()
  await expect(page.getByText('Gone Person no longer has an active account')).toBeVisible()
  await expect(open).toHaveCount(0)
  state.more = [{ ...stuck, can_change_approver: true }]; await focus()
  await open.click()
  await expect(dialog.getByRole('radio', { name: /New Manager/ })).toBeChecked()
  await page.screenshot({ path: testInfo.outputPath('approver.png') })
  await dialog.getByRole('button', { name: 'Give to New Manager' }).click()
  await expect(dialog.getByRole('alert')).toContainText('can no longer be given')
  state = await setup(page, { search: '?view=positions' })
  state.more = [{ ...stuck, can_change_approver: true }]; await focus()
  await open.click()
  await dialog.getByLabel('Find a person').fill('other')
  await dialog.getByRole('radio', { name: /Other Person/ }).check()
  await dialog.getByRole('button', { name: 'Give to Other Person' }).click()
  await expect(page.getByRole('status')).toContainText('Welder (REQ-11) is now with Other Person for approval.')
  await expect(open).toHaveCount(0)
  expect(state.calls).toEqual([{ approver: 8, reason: 'Gone Person no longer works here' }])
  expect(state.errors).toEqual([])
})

test('someone from another position can be moved here and back', async ({ page }) => {
  const state = await setup(page, { search: '?opening=1' })
  await expect(card(page)).toContainText('Could also fit')
  await expect(card(page)).not.toContainText('Far Example')
  await card(page).getByRole('button', { name: 'Move Lina Example to this position' }).click()
  await expect(card(page)).toContainText('Candidates (2)')
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(card(page)).toContainText('Candidates (1)')
  expect(state.calls).toEqual([[3, { position: 'Process Engineer', department: 'Process' }], [3, { position: 'Safety Engineer', department: 'Process' }]])
})

test('add, edit, share a link, close and reopen', async ({ page }, testInfo) => {
  const state = await setup(page, { search: '?view=positions' })
  await page.getByRole('button', { name: 'Add position' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Job title *').fill('HSE Officer')
  await dialog.getByLabel('Department *').fill('HSE')
  await dialog.getByLabel('Number of people').fill('3')
  await page.screenshot({ path: testInfo.outputPath('add.png') })
  await dialog.getByRole('button', { name: 'Add position' }).click()
  await expect(card(page)).toHaveAccessibleName('Position: HSE Officer')
  await card(page).getByRole('button', { name: 'Create application link' }).click()
  await dialog.getByRole('button', { name: 'Create link' }).click()
  await expect(dialog.getByLabel('Link', { exact: true })).toHaveValue('https://example.test/apply')
  await page.screenshot({ path: testInfo.outputPath('link.png') })
  await dialog.getByRole('button', { name: 'Close dialog' }).click()
  await list(page).getByRole('button', { name: /^Project Manager/ }).click()
  await card(page).getByRole('button', { name: 'Edit details' }).click()
  await expect(dialog.getByLabel('Number of people')).toBeDisabled()
  await dialog.getByLabel('Target join date').fill('2027-03-01')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await list(page).getByRole('button', { name: /^Drafter/ }).click()
  await card(page).getByRole('button', { name: 'Close position' }).click()
  await expect(page.getByRole('status')).toContainText('Drafter was closed.')
  await expect(card(page).getByRole('button', { name: 'Reopen position' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Reopen position' }).click()
  await expect(page.getByRole('status')).toContainText('Drafter was reopened.')
  expect(state.calls[0]).toEqual({ department: 'HSE', hiring_manager: '', location: '', target_join_date: null, positions: 3, title: 'HSE Officer', is_open: true })
  expect(state.calls[1]).toEqual({ kind: 'cv', opening: 50 })
  expect(state.calls[2]).toEqual({ department: 'Process', hiring_manager: 'Lead Example', location: 'Abu Dhabi', target_join_date: '2027-03-01' })
  await card(page).getByRole('button', { name: 'Add candidate' }).click()
  await expect(dialog.getByLabel('Position applied *')).toHaveValue('Drafter')
})

test('refusal, view-only access, empty list and phone layout', async ({ page }, testInfo) => {
  await setup(page, { search: '?opening=3', refuse: 'This cannot be changed.' })
  await card(page).getByRole('button', { name: 'Close position' }).click()
  await expect(page.getByRole('alert')).toContainText('This cannot be changed.')
  await setup(page, { search: '?opening=3', actions: ['read'] })
  await expect(card(page)).toBeVisible()
  for (const name of ['Close position', 'Edit details', 'Add candidate', 'Application link']) await expect(card(page).getByRole('button', { name })).toHaveCount(0)
  await setup(page, { search: '?view=positions', jobs: [] })
  await expect(list(page)).toContainText('No open positions.')
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page, { search: '?view=positions' })
  await expect(card(page)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('phone.png'), fullPage: true })
})
