// Synthetic enquiries only: every API call is answered here, nothing reaches a server.
import { test, expect } from '@playwright/test'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', viewport: { width: 1600, height: 900 } })

const make = (id, values) => ({
  id, reference: `ENQ-0000${id}`, name: 'Asha Example', email: 'asha@example.test', phone: '', subject: 'Printer not working',
  message: 'Please help.', inquiry_type: 'it_request', inquiry_type_label: 'IT Request', department: 'IT Support', status: 'new',
  urgency: 'normal', assigned_to: null, due_at: null, is_overdue: false, created_at: '2026-12-20T07:00:00Z', messages: [], attachments: [], activities: [], ...values,
})

async function open(page, { actions = ['read', 'update', 'delete'], path = '/admin/enquiries', reply } = {}) {
  const actor = { id: 41, username: 'made-up', first_name: 'Made', last_name: 'Up', email: 'made.up@example.test', is_active: true,
    roles: [{ id: 'r', code: 'admin', name: 'Administrator' }], modules: [{ code: 'enquiry_management' }], module_actions: { enquiry_management: actions } }
  const state = { deleted: [], rows: [make(41, { subject: 'Cheap watches', name: 'Unknown Sender' }), make(42)] }
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  await page.route('**/api/v1/**', route => {
    const url = new URL(route.request().url()).pathname
    const record = url.match(/\/enquiry\/(\d+)\/$/)
    if (record && route.request().method() === 'DELETE') {
      state.deleted.push(Number(record[1]))
      if (reply) return route.fulfill(reply(state))
      state.rows = state.rows.filter(row => row.id !== Number(record[1]))
      return route.fulfill({ json: { success: true } })
    }
    if (record) {
      const enquiry = state.rows.find(row => row.id === Number(record[1]))
      return route.fulfill(enquiry ? { json: { success: true, enquiry } } : { status: 404, json: { detail: 'Not found.' } })
    }
    if (url.endsWith('/enquiry/stats/')) return route.fulfill({ json: { total: state.rows.length, open_count: state.rows.length, active_unassigned: state.rows.length, overdue: 0, assigned_to_me: 0 } })
    if (url.endsWith('/enquiry/')) return route.fulfill({ json: { count: state.rows.length, results: state.rows } })
    if (url.endsWith('/rbac/users/me/')) return route.fulfill({ json: actor })
    if (url.endsWith('/users/check-first-login/')) return route.fulfill({ json: { must_reset_password: false } })
    if (url.includes('check-password-expiry')) return route.fulfill({ json: { is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 } })
    if (url.endsWith('/profile-completeness/')) return route.fulfill({ json: { is_complete: true, percentage: 100, missing_fields: [] } })
    return route.fulfill({ json: { success: true, count: 0, results: [] } })
  })
  await page.goto(path, { waitUntil: 'commit' })
  return state
}

const rowOf = (page, id) => page.locator(`tr[data-enquiry-id="${id}"]`)
const total = page => page.getByRole('button', { name: /^All enquiries/ }).locator('span')

test('an unwanted enquiry is deleted after a confirmation that names it', async ({ page }) => {
  const state = await open(page)
  await page.getByRole('button', { name: 'Delete ENQ-000041' }).click({ timeout: 60000 })
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Delete ENQ-000041 "Cheap watches" from Unknown Sender?')
  await expect(dialog).toContainText('It cannot be undone')
  await expect(dialog.getByRole('button', { name: 'Keep enquiry' })).toBeFocused()
  expect(state.deleted).toEqual([])
  await page.screenshot({ path: test.info().outputPath('confirm.png') })
  await dialog.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'ENQ-000041 was deleted.' })).toBeVisible()
  await expect(rowOf(page, 41)).toHaveCount(0)
  await expect(rowOf(page, 42)).toBeVisible()
  await expect(total(page)).toHaveText('1')
  await expect(page.getByTestId('enquiry-triage-summary')).toContainText('ENQ-000042')
  expect(state.deleted).toEqual([41])
  await page.screenshot({ path: test.info().outputPath('done.png') })
})

test('keeping the enquiry sends nothing, and the summary panel can delete too', async ({ page }) => {
  const state = await open(page)
  const remove = page.getByTestId('enquiry-triage-summary').getByRole('button', { name: 'Delete' })
  await remove.click({ timeout: 60000 })
  await page.getByRole('dialog').getByRole('button', { name: 'Keep enquiry' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(state.deleted).toEqual([])
  await remove.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
  await expect(rowOf(page, 41)).toHaveCount(0)
  expect(state.deleted).toEqual([41])
})

for (const [name, status, message] of [
  ['refused', 403, 'You do not have permission to delete enquiries. ENQ-000041 was not deleted.'],
  ['failed', 500, 'ENQ-000041 could not be deleted. Please try again.'],
]) {
  test(`a ${name} deletion is explained and the enquiry stays`, async ({ page }) => {
    await open(page, { reply: () => ({ status, json: { detail: 'No' } }) })
    await page.getByRole('button', { name: 'Delete ENQ-000041' }).click({ timeout: 60000 })
    await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
    await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible()
    await expect(rowOf(page, 41)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete ENQ-000041' })).toBeEnabled()
  })
}

test('an enquiry somebody else already removed leaves the list', async ({ page }) => {
  await open(page, { reply: state => { state.rows = state.rows.filter(row => row.id !== 41); return { status: 404, json: { detail: 'Not found.' } } } })
  await page.getByRole('button', { name: 'Delete ENQ-000041' }).click({ timeout: 60000 })
  await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByText('It was already deleted or moved.')).toBeVisible()
  await expect(rowOf(page, 41)).toHaveCount(0)
})

test('people without delete permission do not see the action', async ({ page }) => {
  await open(page, { actions: ['read', 'update'] })
  await expect(rowOf(page, 41)).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('button', { name: 'Assign', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: /Delete/ })).toHaveCount(0)
})

test('the full enquiry page explains a failure, then returns to the list once deleted', async ({ page }) => {
  let failing = true
  await open(page, { path: '/admin/enquiries/41', reply: state => {
    if (failing) return { status: 500, json: {} }
    state.rows = state.rows.filter(row => row.id !== 41)
    return { json: { success: true } }
  } })
  const remove = page.getByRole('button', { name: 'Delete enquiry' })
  await remove.click({ timeout: 60000 })
  await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByRole('dialog')).toContainText('ENQ-000041 could not be deleted')
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click()
  failing = false
  await remove.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page).toHaveURL(/\/admin\/enquiries$/)
  await expect(rowOf(page, 42)).toBeVisible()
  await expect(rowOf(page, 41)).toHaveCount(0)
})
