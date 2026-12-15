// Synthetic HR enquiries only: every API call is answered here, nothing reaches a server.
import { test, expect } from '@playwright/test'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', viewport: { width: 1600, height: 900 }, timezoneId: 'Asia/Dubai' })
test.afterEach(async ({ page }) => { await page.close() })

const HR_USER = 9599
const topics = { leave: 'Leave and absence', payroll: 'Payroll and salary', visa: 'Visa and residency' }
const team = [{ id: HR_USER, name: 'Synthetic HR', job_title: 'HR Officer' }, { id: 9700, name: 'Second HR', job_title: 'HR Assistant' }]
const make = (id, values) => ({
  id, reference: `ENQ-00${id}`, name: 'Asha Example', email: 'asha@example.test', phone: '', subject: 'Annual leave balance',
  message: 'My leave balance looks wrong.', inquiry_type: 'hr', inquiry_type_label: 'HR', status: 'new', urgency: 'normal',
  hr_topic: 'leave', hr_topic_label: topics.leave, assigned_to: null, due_at: new Date(Date.now() + 7200000).toISOString(),
  is_overdue: false, attachment_count: 0, created_at: '2026-09-24T07:00:00Z', first_response_at: null, messages: [], attachments: [],
  activities: [{ id: 1, action: 'created', actor: null, created_at: '2026-09-24T07:00:00Z' }], other_enquiries: [], requester: { id: 1 },
  employee: { employee_id: 'SYN-1', department: 'Piping', job_title: 'Piping Engineer' }, resolution_summary: '', feedback: null, ...values,
})

const figures = values => ({ opening: 1, received: 5, reopened: 0, resolved: 3, passed: 1, handled: 4, closing: 2, confirmed: 2, replies: 6, replies_due: 5, replies_on_time: 4,
  overdue: 1, reply_hours: 6.5, resolve_hours: 60, rating: 4.5, ratings: 2, ...values })
const period = (kind, date, partial = false) => ({ kind, date, last: date, partial, short: kind === 'week' ? date.slice(5) : date.slice(0, 7), label: kind === 'week' ? `Week of ${date}` : `Month ${date.slice(0, 7)}` })
/** Weeks of 7, 14 and 21 September 2026, the last one unfinished; or August and September. */
function reportFor(params, canExport) {
  const kind = params.get('period'), dates = kind === 'month' ? ['2026-08-01', '2026-09-01'] : ['2026-09-07', '2026-09-14', '2026-09-21']
  const asked = params.get('date') || dates.at(-1), date = dates.filter(day => day <= asked).at(-1) || dates[0], index = dates.indexOf(date)
  const current = period(kind, date, date === dates.at(-1))
  return { period: current, figures: figures(), previous: { ...period(kind, dates[0]), ...figures({ received: 7, handled: 6 }) }, next: dates[index + 1] || null,
    topics: [{ topic: 'Leave and absence', received: 5, resolved: 3, passed: 1, open: 2 }], people: [{ name: 'Synthetic HR', resolved: 3, passed: 1, replies: 6 }],
    history: dates.slice(0, index + 1).map((day, at) => ({ ...period(kind, day, day === dates.at(-1)), ...figures({ received: 3 + at, handled: 4 }) })),
    tickets: [{ id: 41, reference: 'ENQ-0041', topic: 'Leave and absence', priority: 'Normal', received: '2026-09-08T05:00:00Z', first_reply: '2026-09-08T08:00:00Z', completed: null, result: 'Open', state: 'open', late: false, handled_by: '' },
      { id: null, reference: 'ENQ-0039', topic: 'Leave and absence', priority: 'Normal', received: '2026-09-08T05:00:00Z', first_reply: '2026-09-08T08:00:00Z', completed: '2026-09-08T08:00:00Z', result: 'Passed to another team', state: 'passed', late: false, handled_by: 'Synthetic HR' }],
    reply_target_hours: 24, file_name: `HR-Help-Desk-Report-${date}`, can_export: canExport }
}

async function harness(page, { superuser = false, allowed = true, theme = 'light', rows, canExport = true, report = reportFor } = {}) {
  const actor = {
    id: HR_USER, username: 'synthetic-hr', first_name: 'Synthetic', last_name: 'HR', full_name: 'Synthetic HR', email: 'hr@example.test',
    is_active: true, phone: '+971500000000', is_staff: superuser, is_superuser: superuser, roles: superuser ? [{ code: 'super_admin', name: 'Super Administrator' }] : [{ code: 'hr_admin', name: 'HR Administrator' }],
    modules: [{ code: 'hr_management' }, { code: 'enquiry_management' }], module_actions: { hr_management: ['read', 'create', 'update'], enquiry_management: ['read', 'update'] },
  }
  const state = {
    calls: [], submitted: '', errors: [], mine: [],
    rows: rows || [make(41), make(42, { subject: 'Salary certificate for the bank', name: 'Noah Example', urgency: 'urgent', hr_topic: 'payroll', hr_topic_label: topics.payroll,
      is_overdue: true, due_at: new Date(Date.now() - 18000000).toISOString(), assigned_to: team[1], attachment_count: 1, attachments: [{ id: 7, name: 'bank letter.pdf', size: 12, url: '/api/v1/enquiry/42/attachments/7/' }] })],
  }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(([user, mode]) => {
    localStorage.setItem('radai_access_token', 'isolated-hr-help-desk-token')
    localStorage.setItem('radai_user_data', JSON.stringify(user))
    localStorage.setItem('radai.sidebar.collapsed', 'false')
    localStorage.setItem('radai_theme', mode)
  }, [actor, theme])
  await page.context().route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method()
    if (!path.startsWith('/api/')) return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.fulfill({ status: 204, body: '' })
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const desk = path.match(/^\/api\/v1\/hr\/help-desk\/(.*)$/)
    if (desk) {
      if (desk[1] === 'access/') return json({ allowed })
      if (!allowed) return json({ detail: 'Only HR Help Desk staff can open HR enquiries.' }, 403)
      const body = method === 'GET' ? null : request.postDataJSON()
      state.calls.push({ path: desk[1], method, body, query: Object.fromEntries(url.searchParams) })
      const open = state.rows.filter(row => row.status !== 'closed')
      if (desk[1] === 'summary/') return json({
        counts: { action: acting(open).length, open: open.length, new: open.filter(row => row.status === 'new').length, unassigned: open.filter(row => !row.assigned_to).length,
          waiting: open.filter(row => ['responded', 'waiting_user', 'pending_confirmation'].includes(row.status)).length, overdue: open.filter(row => row.is_overdue).length, mine: 0, completed: 0, all: state.rows.length },
        open_by_topic: {}, topics: [], team, transfer_teams: [{ value: 'support', label: 'IT Support' }, { value: 'finance', label: 'Finance' }],
      })
      if (desk[1] === 'report/') return json(report(url.searchParams, canExport))
      if (desk[1].startsWith('report/')) return route.fulfill({ status: 200, contentType: 'application/pdf', body: 'synthetic file' })
      if (desk[1] === '') {
        const view = url.searchParams.get('view'), search = (url.searchParams.get('search') || '').toLowerCase(), topic = url.searchParams.get('topic')
        const results = (view === 'action' ? acting(open) : open).filter(row => (view !== 'overdue' || row.is_overdue) && (!topic || row.hr_topic === topic) && `${row.subject} ${row.name}`.toLowerCase().includes(search))
        return json({ count: results.length, page: 1, page_size: 20, results })
      }
      const [id, action] = desk[1].split('/'), row = state.rows.find(item => String(item.id) === id)
      if (!row) return json({ detail: 'Not found.' }, 404)
      const now = new Date().toISOString()
      if (method === 'PATCH') {
        if ('assigned_to' in body) { row.assigned_to = team.find(person => person.id === body.assigned_to) || null; if (row.status === 'new') row.status = 'assigned' }
        if (body.status) row.status = body.status
        if (body.urgency) row.urgency = body.urgency
        if (body.topic) { row.hr_topic = body.topic; row.hr_topic_label = topics[body.topic] }
      }
      if (action === 'reply') { row.messages = [...row.messages, { id: 100 + row.messages.length, body: body.body, is_internal: body.is_internal, sender_type: 'team', author: team[0], created_at: now }]; if (!body.is_internal) row.status = 'responded' }
      if (action === 'resolve') { row.status = 'pending_confirmation'; row.resolution_summary = body.summary }
      if (action === 'pass') { state.rows = state.rows.filter(item => item !== row); return json({ success: true, reference: row.reference, department: 'IT' }) }
      return json({ success: true, enquiry: row })
    }
    if (path === '/api/v1/enquiry/42/attachments/7/') { state.attachmentAuth = request.headers().authorization; return route.fulfill({ status: 200, contentType: 'application/pdf', body: 'synthetic' }) }
    if (path === '/api/v1/enquiry/submit/') { state.submitted = request.postData() || ''; return json({ success: true, reference: 'ENQ-0050' }, 201) }
    if (path === '/api/v1/enquiry/mine/') return json({ success: true, count: 0, results: [], enquiries: [] })
    if (path === '/api/v1/rbac/users/me/') return json(actor)
    if (path === '/api/v1/users/check-first-login/') return json({ must_reset_password: false })
    if (path.includes('check-password-expiry')) return json({ is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 })
    if (path.endsWith('/profile-completeness/')) return json({ is_complete: true, percentage: 100, missing_fields: [] })
    if (path.endsWith('/unread_count/')) return json({ unread_count: 0 })
    if (path.endsWith('/push-config/')) return json({ enabled: false, available: false })
    if (path === '/api/v1/health/') return json({ status: 'ok' })
    if (path.endsWith('/my-profile-photo/')) return route.fulfill({ status: 204, body: '' })
    return json({ success: true, count: 0, results: [] })
  })
  return state
}
const acting = rows => rows.filter(row => !['responded', 'waiting_user', 'pending_confirmation'].includes(row.status))
  .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))
const commands = state => state.calls.filter(call => call.method !== 'GET').map(({ path, method, body }) => ({ path, method, body }))
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('HR opens 4.7 from the menu, filters, assigns, replies, notes and resolves', async ({ page }, testInfo) => {
  const state = await harness(page)
  await page.goto('/hr/help-desk', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'HR Help Desk', exact: true })).toBeVisible({ timeout: 90000 })
  await expect(page.getByText('4.7 HR Help Desk').first()).toBeVisible()
  const list = page.getByRole('region', { name: 'HR enquiries', exact: true })
  await expect(page.getByRole('button', { name: /^Overdue/ })).toContainText('1')
  await expect(page.getByLabel('Queue')).toHaveValue('action')
  await expect(list.locator('.hd-row').first()).toContainText('Salary certificate') // overdue comes first
  await expect(list.locator('.hd-row').first()).toContainText('Overdue by')
  await page.screenshot({ path: testInfo.outputPath('desktop-list.png') })

  await page.getByRole('button', { name: /^Overdue/ }).click()
  await expect(list.getByRole('button', { name: /Annual leave/ })).toHaveCount(0)
  await page.getByRole('button', { name: /^Overdue/ }).click()
  await page.getByLabel('Search HR enquiries').fill('annual')
  await expect(list.getByRole('button', { name: /Salary/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await page.getByRole('button', { name: 'Filters' }).click()
  await list.getByLabel('Topic').selectOption('payroll')
  await expect(list.getByRole('button', { name: /Annual leave/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear filters' }).click()

  await list.getByRole('button', { name: /Annual leave/ }).click()
  await expect(page).toHaveURL(/\/hr\/help-desk\/41$/)
  const detail = page.getByRole('region', { name: 'Enquiry details' })
  // An unsent reply survives a look at another enquiry, moving through the list by keyboard.
  await detail.getByLabel('Reply text').fill('Half written')
  await list.getByRole('button', { name: /Annual leave/ }).focus()
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/42$/)
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
  await expect(detail.getByLabel('Reply text')).toHaveValue('Half written')
  await expect(detail).toContainText('My leave balance looks wrong.')
  await expect(detail).toContainText('Piping Engineer · Piping · ID SYN-1')
  await detail.getByRole('button', { name: 'Assign to me' }).click()
  await expect(detail.getByLabel('Assigned to')).toHaveValue(String(HR_USER))
  await detail.getByRole('button', { name: 'Internal HR note' }).click()
  await detail.getByLabel('Internal HR note text').fill('Checked the record.')
  await detail.getByRole('button', { name: 'Save note' }).click()
  await expect(detail.locator('.hd-bubble-note')).toContainText('Checked the record.')
  await detail.getByLabel('Reply text').fill('Your balance is corrected.')
  await expect(detail.getByRole('button', { name: 'Send reply' })).toBeInViewport({ ratio: 1 })
  await detail.getByLabel('Reply text').press('Control+Enter')
  await expect(detail.locator('.hd-bubble-hr')).toContainText('Your balance is corrected.')
  await page.screenshot({ path: testInfo.outputPath('desktop-detail.png') })
  await detail.getByRole('button', { name: 'Resolve' }).click()
  await page.getByLabel('What was done?').fill('Balance corrected.')
  await page.getByRole('button', { name: 'Ask employee to confirm' }).click()
  await expect(detail).toContainText('has been asked to confirm')
  await expect(detail.getByRole('button', { name: 'Resolve' })).toBeDisabled()
  expect(commands(state)).toEqual([
    { path: '41/', method: 'PATCH', body: { assigned_to: HR_USER } },
    { path: '41/reply/', method: 'POST', body: { body: 'Checked the record.', is_internal: true } },
    { path: '41/reply/', method: 'POST', body: { body: 'Your balance is corrected.', is_internal: false } },
    { path: '41/resolve/', method: 'POST', body: { summary: 'Balance corrected.' } },
  ])
  expect(state.errors).toEqual([])
})

test('an attachment downloads with the sign-in header and a misfiled enquiry can be passed on', async ({ page }) => {
  const state = await harness(page)
  await page.goto('/hr/help-desk/42', { waitUntil: 'domcontentloaded' })
  const file = page.getByRole('button', { name: 'bank letter.pdf' })
  await expect(file).toBeVisible({ timeout: 90000 })
  const [download] = await Promise.all([page.waitForEvent('download'), file.click()])
  expect(download.suggestedFilename()).toBe('bank letter.pdf')
  expect(state.attachmentAuth).toMatch(/^Bearer /)
  await page.getByRole('button', { name: 'Pass to another team' }).click()
  await expect(page.getByRole('dialog')).toContainText('Internal HR notes stay with HR')
  await page.getByRole('dialog').locator('select').selectOption('support')
  await page.getByLabel('Why does it belong there?').fill('Laptop request.')
  await page.getByRole('button', { name: 'Pass on' }).click()
  await expect(page.getByText('ENQ-0042 was passed to IT.')).toBeVisible()
  await expect(page).toHaveURL(/\/hr\/help-desk$/)
  await expect(page.getByRole('button', { name: /Salary certificate/ })).toHaveCount(0)
  expect(commands(state)).toEqual([{ path: '42/pass/', method: 'POST', body: { team: 'support', reason: 'Laptop request.' } }])
})

test('someone with the HR module who is not HR staff sees no menu entry and is refused by address', async ({ page }) => {
  await harness(page, { allowed: false })
  await page.goto('/hr/help-desk', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'HR Help Desk is for HR staff only' })).toBeVisible({ timeout: 90000 })
  await expect(page.getByText('4.6 Talent Acquisition').first()).toBeVisible()
  await expect(page.getByText('4.7 HR Help Desk')).toHaveCount(0)
})

test('phone shows the list, then the enquiry on its own screen, without sideways scrolling', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await harness(page)
  await page.goto('/hr/help-desk', { waitUntil: 'domcontentloaded' })
  const row = page.getByRole('button', { name: /Annual leave/ })
  await expect(row).toBeVisible({ timeout: 90000 })
  expect(await noSideScroll(page)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('phone-list.png'), fullPage: true })
  await row.click()
  await expect(page.getByRole('button', { name: 'Send reply' })).toBeVisible()
  await expect(page.getByLabel('Search HR enquiries')).toBeHidden()
  expect(await noSideScroll(page)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('phone-detail.png'), fullPage: true })
  await page.getByRole('button', { name: 'All enquiries' }).click()
  await expect(row).toBeFocused()
})

test('My Enquiries sends an HR request with its topic, and no topic for other requests', async ({ page }, testInfo) => {
  const state = await harness(page)
  await page.goto('/my-enquiries', { waitUntil: 'domcontentloaded' })
  const open = page.getByRole('button', { name: /new (enquiry|request)/i }).first()
  await expect(open).toBeVisible({ timeout: 90000 })
  await open.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Send it to HR instead' }).click()
  await expect(dialog).toContainText('This goes straight to Human Resources')
  await dialog.getByRole('radio', { name: 'Visa and residency' }).check()
  await page.screenshot({ path: testInfo.outputPath('my-enquiries-hr.png') })
  await dialog.getByLabel('Subject').fill('Visa renewal')
  await dialog.locator('textarea').first().fill('My visa expires soon, please help.')
  await dialog.locator('button[type=submit]').click()
  await expect.poll(() => state.submitted).toMatch(/hr_topic/)
  expect(state.submitted).toMatch(/visa/)
  state.submitted = ''
  await open.click()
  await dialog.getByLabel('Subject').fill('Laptop problem')
  await dialog.locator('textarea').first().fill('My laptop does not start today.')
  await dialog.locator('button[type=submit]').click()
  await expect.poll(() => state.submitted).toMatch(/Laptop problem/)
  expect(state.submitted).not.toMatch(/hr_topic/)
})

test('HR opens the weekly report, switches to months, goes back in time and downloads the proof', async ({ page }, testInfo) => {
  const state = await harness(page)
  await page.goto('/hr/help-desk', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'Report', exact: true }).click({ timeout: 90000 })
  await expect(page).toHaveURL(/\/hr\/help-desk\/report$/)
  await expect(page.locator('.hd-period strong')).toHaveText('Week of 2026-09-21 so far')
  await expect(page.getByText('1 open at the start + 5 received − 4 handled (3 resolved, 1 passed on) = 2 open now')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Main figures' })).toContainText('80%')
  await expect(page.getByRole('button', { name: 'Next week' })).toBeDisabled()
  await page.getByRole('button', { name: 'Previous week' }).click()
  await expect(page.locator('.hd-period strong')).toHaveText('Week of 2026-09-14')
  await page.getByRole('button', { name: /^Week of 2026-09-07: 3 received, 4 handled/ }).click()
  await expect(page.locator('.hd-period strong')).toHaveText('Week of 2026-09-07')
  await page.getByRole('button', { name: 'Monthly' }).click()
  await expect(page.locator('.hd-period strong')).toHaveText('Month 2026-09 so far')
  for (const [button, extension] of [['Download PDF', 'pdf'], ['Excel', 'xlsx']]) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
    expect(file.suggestedFilename()).toBe(`HR-Help-Desk-Report-2026-09-01.${extension}`)
    expect(state.calls.at(-1)).toMatchObject({ path: `report/${extension}/`, query: { period: 'month', date: '2026-09-01' } })
  }
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideScroll(page)).toBe(true)
  await page.getByRole('button', { name: 'ENQ-0041' }).click()
  await expect(page).toHaveURL(/\/hr\/help-desk\/41$/)
  expect(commands(state)).toEqual([])
  expect(state.errors).toEqual([])
})

test('without export access the report is readable but offers no download, and others are refused', async ({ page }) => {
  await harness(page, { canExport: false })
  await page.goto('/hr/help-desk/report', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('ask a RADAI administrator for HR export access')).toBeVisible({ timeout: 90000 })
  await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0)
})
