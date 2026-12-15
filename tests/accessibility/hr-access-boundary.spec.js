// Made-up people only: every API call is answered here, nothing reaches a server.
import { test, expect } from '@playwright/test'

test.setTimeout(420000) // the first page waits for a cold dev server
test.use({ timezoneId: 'Asia/Dubai' })

const HR_ROLE = { id: 'role-hr', code: 'hr_admin', name: 'HR & Payroll Administrator', description: 'For HR staff only.', level: 2, is_system_role: true, is_active: true, user_count: 2, modules: [] }
const overtime = { id: '71', approval_queue_id: 'overtime:71', kind: 'overtime', kind_label: 'Overtime', reference: 'Overtime', title: 'Shutdown support', requester_name: 'Asha Example', department: 'Piping',
  approval_stage: 'Manager review', submitted_at: '2026-09-20T08:00:00Z', priority: '', details: [{ label: 'Hours requested', value: '2 hours' }, { label: 'Reason', value: 'Shutdown support' }], can_decide: true,
  decisions: { approve: { url: '/hr/overtime-requests/71/approve/', payload: {} }, reject: { url: '/hr/overtime-requests/71/reject/', payload: {} } } }
const goal = { ...overtime, id: '9', approval_queue_id: 'goal:9', kind: 'goal', kind_label: 'Performance goal', reference: 'Performance goal', title: 'Finish training', details: [],
  decisions: { approve: { url: '/hr/goals/9/approve/', payload: {} }, reject: null } }
const exit = { ...overtime, id: '5', approval_queue_id: 'exit:5', kind: 'exit', kind_label: 'Staff exit', reference: 'Staff exit', title: 'Project release for Noah Example', details: [],
  decisions: { approve: { url: '/onboarding/offboarding/5/project-manager-decision/', payload: { decision: 'approved' } }, reject: { url: '/onboarding/offboarding/5/project-manager-decision/', payload: { decision: 'rejected' } } } }
const person = (id, first, title, department) => ({ id, user: { id: 10 + id, first_name: first, last_name: 'Example', email: `${first.toLowerCase()}@example.test` }, job_title: title, department, roles: [HR_ROLE], primary_role: HR_ROLE })

async function harness(page, { superAdmin = false, modules = ['hr_self_service'] } = {}) {
  const actor = { id: 800, username: 'made-up', first_name: 'Made', last_name: 'Up', full_name: 'Made Up', email: 'made.up@example.test', phone: '+971500000000', is_active: true, is_staff: superAdmin, is_superuser: superAdmin,
    roles: superAdmin ? [{ id: 'role-sa', code: 'super_admin', name: 'Super Administrator' }] : [{ id: 'role-d', code: 'default', name: 'Default' }],
    modules: modules.map(code => ({ code })), module_actions: Object.fromEntries(modules.map(code => [code, ['read', 'create', 'update', 'approve', 'delete']])) }
  const state = { posts: [], queue: [overtime, goal, exit], errors: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)); localStorage.setItem('radai.sidebar.collapsed', 'false') }, actor)
  await page.context().route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname
    if (!path.startsWith('/api/')) return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.fulfill({ status: 204, body: '' })
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (request.method() === 'POST' && !path.includes('/telemetry') && !path.includes('/activity')) {
      const body = request.postDataJSON()
      state.posts.push({ path, body })
      if (path.endsWith('/assign_role/')) return body.confirm_sensitive ? json({ message: 'ok' }) : json({ code: 'confirm_sensitive_role', error: 'Omar Example is not recorded as HR staff. This role opens all employee records.' }, 409)
      const decided = state.queue.find(row => [row.decisions.approve.url, row.decisions.reject?.url].includes(path.replace('/api/v1', '')))
      if (decided) { state.queue = state.queue.filter(row => row !== decided); return json({ status: 'ok' }) }
    }
    if (path === '/api/v1/hr/assigned-approvals/') return json({ count: state.queue.length, results: state.queue })
    if (path === '/api/v1/rbac/users/me/') return json(actor)
    if (path === '/api/v1/rbac/roles/role-hr/holder-review/') return json({ results: [
      { profile_id: '1', category: 'not_hr', category_label: 'Not HR staff', reason: 'The employee record does not name HR.', probation_drafts: 1 },
      { profile_id: '2', category: 'hr', category_label: 'HR staff', reason: '', probation_drafts: 0 }] })
    if (path === '/api/v1/rbac/roles/') return json({ count: 1, results: [HR_ROLE] })
    if (path === '/api/v1/rbac/users/') { const results = url.searchParams.get('role') ? [person(1, 'Lina', 'Project Manager', 'Projects'), person(2, 'Hana', 'HR Officer', 'Human Resources')] : [person(3, 'Omar', 'Lead Engineer', 'Piping')]; return json({ count: results.length, results }) }
    if (path === '/api/v1/users/check-first-login/') return json({ must_reset_password: false })
    if (path.includes('check-password-expiry')) return json({ is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 })
    if (path.endsWith('/profile-completeness/')) return json({ is_complete: true, percentage: 100, missing_fields: [] })
    if (path.endsWith('/unread_count/')) return json({ unread_count: 0 })
    if (path.endsWith('/push-config/')) return json({ enabled: false, available: false })
    if (path.endsWith('/my-profile-photo/')) return route.fulfill({ status: 204, body: '' })
    return json({ success: true, count: 0, results: [] })
  })
  return state
}
const row = (page, name) => page.getByRole('region', { name: 'Approval requests', exact: true }).getByRole('row').filter({ hasText: name })

test('someone outside HR is refused on every HR page by direct address', async ({ page }, testInfo) => {
  await harness(page)
  for (const path of ['/hr', '/hr/employees', '/hr/payroll', '/hr/leave', '/hr/attendance', '/hr/onboarding', '/hr/talent-acquisition']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Access Denied' }), path).toBeVisible({ timeout: 240000 })
  }
  await expect(page.getByRole('link', { name: 'Approvals page' })).toBeVisible()
  await expect(page.getByText('HR Employees')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('denied.png') })
})

test('HR staff still open HR pages', async ({ page }) => {
  await harness(page, { modules: ['hr_self_service', 'hr_management', 'payroll', 'hr_onboarding'] })
  for (const path of ['/hr/employees', '/hr/payroll', '/hr/onboarding']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('navigation').first()).toBeVisible({ timeout: 240000 })
    await page.waitForTimeout(1500)
    await expect(page.getByRole('heading', { name: 'Access Denied' }), path).toHaveCount(0)
  }
})

test('an approver outside HR decides assigned requests from Approvals', async ({ page }, testInfo) => {
  const state = await harness(page)
  await page.goto('/approvals', { waitUntil: 'domcontentloaded' })
  await expect(row(page, 'Shutdown support')).toBeVisible({ timeout: 240000 })
  await page.screenshot({ path: testInfo.outputPath('queue.png') })
  await row(page, 'Shutdown support').getByRole('button', { name: /^Review/ }).click()
  await page.getByRole('button', { name: 'Review & decide' }).click()
  const dialog = page.getByRole('dialog', { name: 'Shutdown support' })
  await expect(dialog).toContainText('2 hours')
  await dialog.getByRole('button', { name: 'Reject', exact: true }).click()
  await dialog.getByRole('button', { name: 'Reject request' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Enter a reason')
  expect(state.posts.filter(post => post.path.includes('/hr/'))).toEqual([])
  await dialog.getByLabel('Reason for rejecting').fill('Not needed this week')
  await page.screenshot({ path: testInfo.outputPath('review.png') })
  await dialog.getByRole('button', { name: 'Reject request' }).click()
  await expect(row(page, 'Shutdown support')).toHaveCount(0)
  expect(state.posts.find(post => post.path.endsWith('/71/reject/')).body).toEqual({ note: 'Not needed this week' })

  await row(page, 'Finish training').getByRole('button', { name: /^Review/ }).click()
  await expect(page.getByRole('button', { name: 'Reject', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Review & decide' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(row(page, 'Finish training')).toHaveCount(0)
  expect(state.errors).toEqual([])
})

test('a notification link opens the request, or says it is no longer waiting', async ({ page }) => {
  const state = await harness(page)
  await page.goto('/approvals?item=exit:5', { waitUntil: 'domcontentloaded' })
  const dialog = page.getByRole('dialog', { name: 'Project release for Noah Example' })
  await expect(dialog).toBeVisible({ timeout: 240000 })
  await page.waitForTimeout(1500)
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(state.posts.find(post => post.path.endsWith('/project-manager-decision/')).body).toEqual({ decision: 'approved', note: '' })
  await page.goto('/approvals?item=exit:5', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('no longer waiting for your decision')).toBeVisible({ timeout: 240000 })
})

test('the Roles page explains the HR role, marks holders and confirms before giving it', async ({ page }, testInfo) => {
  const state = await harness(page, { superAdmin: true, modules: ['role_access_mgmt', 'user_mgmt'] })
  await page.goto('/admin/roles', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /HR & Payroll Administrat/ }).first().click({ timeout: 90000 })
  await expect(page.getByRole('heading', { name: 'This role is for HR staff only' })).toBeVisible()
  await expect(page.getByText('1 person with this role is not recorded as HR staff')).toBeVisible()
  await expect(page.getByText('Not HR staff · has an open probation review')).toHaveCount(1)
  await page.screenshot({ path: testInfo.outputPath('roles.png'), fullPage: true })
  const assign = async () => {
    await page.getByRole('button', { name: /^(Add|Assign) user/i }).first().click()
    await page.getByPlaceholder('Type a name or email to search…').fill('omar')
    await page.getByRole('button', { name: /Omar Example/ }).click()
  }
  await assign()
  const dialog = page.getByRole('dialog', { name: 'Confirm action' })
  await expect(dialog).toContainText('not recorded as HR staff')
  await page.screenshot({ path: testInfo.outputPath('confirm.png') })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(state.posts.filter(post => post.path.endsWith('/assign_role/'))).toHaveLength(1)
  await assign()
  await dialog.getByRole('button', { name: 'Give HR access' }).click()
  await expect.poll(() => state.posts.filter(post => post.body?.confirm_sensitive === true).length).toBe(1)
  expect(state.errors).toEqual([])
})
