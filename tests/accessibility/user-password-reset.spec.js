import { test, expect } from '@playwright/test'

test.setTimeout(90000)

const PERSON = '738ff538-0000-4000-8000-000000000001'

async function openPerson(page, reset) {
  const actor = { id: 41, username: 'made-up', first_name: 'Made', last_name: 'Up', email: 'made.up@example.test', is_active: true, is_superuser: true, roles: [{ id: 'r', code: 'super_admin', name: 'Super Administrator' }], modules: [], module_actions: {} }
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  const person = { id: PERSON, user: { id: 77, email: 'person@example.test', first_name: 'Test', last_name: 'Person', is_active: true }, status: 'active', roles: [], modules: [] }
  const calls = []
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/reset-password/')) { calls.push(route.request().method()); return route.fulfill(reset) }
    if (path.endsWith('/rbac/users/me/')) return route.fulfill({ json: actor })
    if (path.endsWith(`/rbac/users/${PERSON}/`)) return route.fulfill({ json: person })
    if (path.endsWith('/rbac/audit-logs/')) return route.fulfill({ json: { count: 1, results: [{ id: 'log-1', action: 'reset_password', resource_name: 'person@example.test', timestamp: '2026-12-24T08:29:14Z', success: true }] } })
    if (path.endsWith('/users/check-first-login/')) return route.fulfill({ json: { must_reset_password: false } })
    if (path.includes('check-password-expiry')) return route.fulfill({ json: { is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 } })
    if (path.endsWith('/profile-completeness/')) return route.fulfill({ json: { is_complete: true, percentage: 100, missing_fields: [] } })
    return route.fulfill({ json: { success: true, count: 0, results: [] } })
  })
  await page.goto(`/admin/users/${PERSON}`, { waitUntil: 'commit' })
  await page.getByRole('button', { name: 'Reset Password' }).click({ timeout: 60000 })
  return calls
}

test('the reset explains that no email is sent and shows the password that was set', async ({ page }) => {
  const calls = await openPerson(page, { json: { status: 'password reset successfully', default_password: 'Made-Up-1' } })
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('No email is sent')
  expect(calls).toEqual([])
  await page.screenshot({ path: test.info().outputPath('confirm.png') })
  await dialog.getByRole('button', { name: 'Reset password' }).click()
  await expect(dialog).toContainText('Password reset to Made-Up-1. No email was sent.')
  expect(calls).toEqual(['POST'])
  await page.screenshot({ path: test.info().outputPath('done.png') })
})

test('cancelling changes nothing', async ({ page }) => {
  const calls = await openPerson(page, { json: {} })
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(calls).toEqual([])
})

test('a refused reset is reported as a failure', async ({ page }) => {
  await openPerson(page, { status: 403, json: { detail: 'No' } })
  await page.getByRole('dialog').getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('dialog')).toContainText('The password could not be reset')
})

test('a past reset is listed in the activity log', async ({ page }) => {
  await openPerson(page, { json: {} })
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('tab', { name: 'Activity Log' }).click()
  await expect(page.locator('.ud-activity')).toContainText('reset password')
})

test('the account audit names the person, not an internal id', async ({ page }) => {
  await openPerson(page, { json: {} })
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Back to Users' }).click()
  await page.getByRole('tab', { name: 'Audit' }).click()
  await expect(page.getByRole('row', { name: /reset password/ })).toContainText('person@example.test')
})
