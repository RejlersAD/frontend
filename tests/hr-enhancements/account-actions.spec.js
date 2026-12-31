// Made-up people only: every API call is answered here, nothing reaches a server.
import { test, expect } from '@playwright/test'

test.setTimeout(240000)

const account = (id, first, status) => ({ id, email: `${first.toLowerCase()}@example.test`, full_name: `${first} Example`, status, employment_status: status === 'active' ? 'active' : 'suspended', is_mfa_enabled: true, organization_name: 'Example', department: 'Piping', roles: [],
  user: { id: 100 + id, first_name: first, last_name: 'Example', email: `${first.toLowerCase()}@example.test`, is_active: status === 'active' } })

async function open(page, { superAdmin = true, email = 'made.up@example.test', refuse = null } = {}) {
  const role = superAdmin ? { id: 'r1', code: 'super_admin', name: 'Super Administrator' } : { id: 'r2', code: 'admin', name: 'Administrator' }
  const actor = { id: 800, username: 'made-up', first_name: 'Made', last_name: 'Up', full_name: 'Made Up', email, is_active: true, is_staff: superAdmin, is_superuser: superAdmin,
    roles: [role], modules: [{ code: 'user_mgmt' }], module_actions: { user_mgmt: ['read', 'create', 'update', 'approve', 'delete'] } }
  const state = { calls: [], errors: [], users: [account(1, 'Asha', 'active'), account(2, 'Noah', 'inactive')] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  await page.context().route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method()
    if (!path.startsWith('/api/')) return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.fulfill({ status: 204, body: '' })
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const change = path.match(/\/rbac\/users\/(\d+)\/(activate|deactivate|soft_delete)\/$/)
    if (change && method !== 'OPTIONS') {
      state.calls.push(`${method} ${change[2]} ${change[1]}`)
      if (refuse) return json(refuse.body, refuse.status)
      const id = Number(change[1])
      state.users = change[2] === 'soft_delete' ? state.users.filter(u => u.id !== id)
        : state.users.map(u => u.id === id ? account(id, u.user.first_name, change[2] === 'activate' ? 'active' : 'inactive') : u)
      return json({ status: 'ok' })
    }
    if (path === '/api/v1/rbac/users/me/') return json(actor)
    if (path === '/api/v1/rbac/users/') return json({ count: state.users.length, results: state.users })
    if (/\/rbac\/users\/\d+\/$/.test(path)) return json(state.users.find(u => path.endsWith(`/${u.id}/`)) || {}, 200)
    if (path === '/api/v1/users/check-first-login/') return json({ must_reset_password: false })
    if (path.includes('check-password-expiry')) return json({ is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 })
    if (path.endsWith('/profile-completeness/')) return json({ is_complete: true, percentage: 100, missing_fields: [] })
    if (path.endsWith('/unread_count/')) return json({ unread_count: 0 })
    if (path.endsWith('/push-config/')) return json({ enabled: false, available: false })
    if (path.endsWith('/my-profile-photo/')) return route.fulfill({ status: 204, body: '' })
    return json({ success: true, count: 0, results: [] })
  })
  await page.goto('/admin/users', { waitUntil: 'domcontentloaded' })
  await expect(person(page, 'Noah')).toBeVisible({ timeout: 180000 })
  return state
}
const person = (page, name) => page.getByRole('region', { name: 'User directory' }).getByRole('row').filter({ hasText: `${name} Example` })
async function choose(page, name, item) {
  await person(page, name).getByRole('button', { name: /actions/i }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

test('a Super Administrator enables an account', async ({ page }, info) => {
  const state = await open(page)
  await choose(page, 'Noah', /Enable account/)
  await page.screenshot({ path: info.outputPath('enable.png') })
  await page.getByRole('dialog').getByRole('button', { name: /Confirm|Enable/ }).click()
  await expect(person(page, 'Noah')).toContainText('Enabled')
  await page.screenshot({ path: info.outputPath('enabled.png') })
  expect(state.calls).toEqual(['POST activate 2'])
  expect(state.errors).toEqual([])
})

test('a Super Administrator deletes an account', async ({ page }, info) => {
  const state = await open(page)
  await choose(page, 'Noah', /Delete account/)
  await page.screenshot({ path: info.outputPath('delete.png') })
  await page.getByRole('dialog').getByRole('button', { name: /Confirm|Delete/ }).click()
  await expect(person(page, 'Noah')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('deleted.png') })
  expect(state.calls).toEqual(['DELETE soft_delete 2'])
  expect(state.errors).toEqual([])
})

test('a refused action says why', async ({ page }, info) => {
  const state = await open(page, { superAdmin: false, email: 'radai@rejlers.ae', refuse: { status: 403, body: { detail: 'You must be a super admin to perform this action.' } } })
  await choose(page, 'Noah', /Enable account/)
  await page.getByRole('dialog').getByRole('button', { name: /Confirm|Enable/ }).click()
  await expect(page.getByText('Failed to activate user: You must be a super admin to perform this action.')).toBeVisible()
  await page.screenshot({ path: info.outputPath('refused.png') })
  expect(state.calls).toEqual(['POST activate 2'])
})
