import { Buffer } from 'node:buffer'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { mockLeave, people, request } from './dashboard.fixture'

test.use({ timezoneId: 'Asia/Dubai', locale: 'en-GB' })

async function openHr(page, tab, overrides, search = '') {
  const state = await mockLeave(page, overrides)
  await page.goto(`/tests/leave/dashboard.html${search}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Employee leave balances' })).toBeVisible({ timeout: 60000 })
  if (tab) await page.getByRole('tab', { name: tab, exact: true }).click()
  return state
}
async function openEss(page, overrides) {
  const state = await mockLeave(page, overrides)
  await page.goto('/tests/leave/dashboard.html?screen=ess', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'My leave requests' })).toBeVisible({ timeout: 60000 })
  return state
}
const details = page => page.locator('.leave-request-details')

test('overview labels boundary balances correctly and charts leave taken', async ({ page }) => {
  await openHr(page)
  const row = name => page.getByRole('row').filter({ hasText: name })
  await expect(row('Beta Person')).toContainText('Low (0 to under 5)') // exactly 0
  await expect(row('Gamma Person')).toContainText('Surplus (5 or more)') // exactly 5
  await expect(row('Delta Person')).toContainText('Negative')
  await expect(row('Alpha Person')).toContainText('E1 · Engineer')
  await expect(page.getByText('1–7 of 7 employees')).toBeVisible()
  await expect(page.locator('.leave-trend-chart .recharts-bar-rectangle path').first()).toBeAttached()
  await expect(page.locator('.leave-dashboard-space')).not.toContainText(/\w \? \w/)
})

test('today is the UAE day just after midnight, not the previous UTC day', async ({ page }) => {
  await openHr(page, null, { now: '2026-12-14T01:00:00+04:00' })
  await expect(page.locator('.leave-kpi').filter({ hasText: 'On leave today' })).toContainText('1')
})

test('employees sort by balance with negative numbers first', async ({ page }) => {
  await openHr(page, 'Employees')
  await page.getByRole('button', { name: 'Balance', exact: true }).click()
  const balances = await page.locator('.leave-list-table tbody tr td:nth-child(9)').allInnerTexts()
  expect(balances.map(parseFloat)).toEqual([-10, -2, 0, 5, 10, 18, 20])
})

test('approval updates the request and balance, and the projection is not deducted twice', async ({ page }) => {
  await openHr(page, 'Requests')
  await expect(details(page)).toContainText('20.00 days')
  await expect(details(page)).toContainText('17.00 days*')
  await details(page).getByRole('button', { name: 'Approve' }).click()
  await expect(details(page).getByRole('status')).toHaveText('Alpha Person: request approved.')
  await page.getByRole('tab', { name: 'Approved', exact: true }).click()
  await page.getByRole('button', { name: 'Select Alpha Person' }).click()
  await expect(details(page)).toContainText('17.00 days')
  await expect(details(page)).not.toContainText('After approval')
})

test('a refused approval shows the server reason', async ({ page }) => {
  await openHr(page, 'Requests', { fail: { '/approve/': { status: 400, json: { days_requested: ['Only 2.00 days are available.'] } } } })
  await details(page).getByRole('button', { name: 'Approve' }).click()
  await expect(details(page).getByRole('alert')).toHaveText('Only 2.00 days are available.')
})

test('a review note never follows to another request', async ({ page }) => {
  await openHr(page, 'Requests', { requests: [request('r1', 'E1', 'RM_APPROVED'), request('r3', 'E3', 'RM_APPROVED')] })
  await page.getByLabel('Review note').fill('Only for Alpha')
  await page.getByRole('button', { name: 'Select Gamma Person' }).click()
  await expect(page.getByLabel('Review note')).toHaveValue('')
})

test('HR can cancel an open request after confirming', async ({ page }) => {
  const state = await openHr(page, 'Requests')
  await details(page).getByRole('button', { name: 'Cancel request' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Keep request' }).click()
  expect(state.posts).toHaveLength(0)
  await details(page).getByRole('button', { name: 'Cancel request' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel request' }).click()
  await expect(details(page).getByRole('status')).toHaveText('Alpha Person: request cancelled.')
  expect(state.posts.map(post => post.path)).toEqual(['/payroll/leave-requests/r1/cancel/'])
})

test('the new request form never sends leave for the wrong person', async ({ page }) => {
  const state = await openHr(page, 'Requests')
  await page.getByRole('button', { name: 'New request', exact: true }).click()
  const name = page.getByLabel(/^Employee Name/), code = page.getByLabel(/^Employee Code/)
  await name.fill('Alpha Person'); await expect(code).toHaveValue('E1')
  await name.fill('Somebody Else'); await expect(code).toHaveValue('') // previously kept E1
  await page.getByLabel(/^Leave Type/).selectOption('1')
  await page.getByLabel(/^Start Date/).fill('2026-12-28'); await page.getByLabel(/^End Date/).fill('2026-12-28')
  await page.getByRole('button', { name: 'Submit Request' }).click()
  await expect(page.getByText('Choose an employee from the list, or enter the employee code.')).toBeVisible()
  await name.fill('Same Name'); await expect(page.getByText('2 employees have this name. Enter the employee code.')).toBeVisible()
  expect(state.posts).toHaveLength(0)
  await code.fill('E7'); await page.getByLabel('Half day (one working day only)').check()
  await expect(page.getByText('0.5 working days requested')).toBeVisible()
  await page.getByRole('button', { name: 'Submit Request' }).click()
  await expect(page.getByText('Leave request submitted successfully.')).toBeVisible()
  expect(JSON.parse(state.posts[0].body)).toMatchObject({ employee_code: 'E7', employee_name: 'Same Name', half_day: true })
})

test('HR can attach the document a leave type requires, and sees why a request is refused', async ({ page }) => {
  const state = await openHr(page, 'Requests', { fail: { 'POST /payroll/leave-requests/': { status: 400, json: { start_date: ['These dates overlap an existing pending or approved leave request.'] } } } })
  await page.getByRole('button', { name: 'New request', exact: true }).click()
  await page.getByLabel(/^Employee Name/).fill('Alpha Person'); await page.getByLabel(/^Leave Type/).selectOption('2')
  await page.getByLabel(/^Start Date/).fill('2026-12-28'); await page.getByLabel(/^End Date/).fill('2026-12-29')
  await page.getByRole('button', { name: 'Submit Request' }).click()
  await expect(page.getByText('Sick Leave needs a supporting document.')).toBeVisible()
  await page.locator('#leave-form-attachment').setInputFiles({ name: 'note.pdf', mimeType: 'application/pdf', buffer: Buffer.from('synthetic') })
  await page.getByRole('button', { name: 'Submit Request' }).click()
  await expect(page.getByText('These dates overlap an existing pending or approved leave request.')).toBeVisible()
  expect(state.posts).toHaveLength(1)
})

test('Detail, Encashment and Team calendar are not offered, and an employee record still opens', async ({ page }) => {
  await openHr(page)
  await expect(page.getByRole('tablist', { name: 'Leave management sections' }).getByRole('tab')).toHaveText(['Overview', 'Employees', 'Requests', 'Overtime'])
  await expect(page.locator('.leave-quick-access-card strong')).toHaveText(['Leave balances', 'Leave requests'])
  await page.getByRole('row').filter({ hasText: 'Alpha Person' }).getByRole('button', { name: 'View', exact: true }).click()
  await expect(page.locator('.leave-detail-view')).toContainText('Annual Entitlement')
  await expect(page.getByRole('tab', { name: 'Employees', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Back to list' }).click()
  await expect(page.locator('.leave-list-table')).toBeVisible()
})

test('overtime links still open the overtime requests while encashment is hidden', async ({ page }) => {
  const state = await mockLeave(page)
  await page.goto('/tests/leave/dashboard.html?view=encashment', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'All OT requests' })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('tab', { name: 'Overtime', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('Run encashment')).toHaveCount(0)
  expect(state.queries.some(query => query.includes('leave-encashment'))).toBe(false)
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Employee leave balances' })).toBeVisible()
  await page.getByRole('tab', { name: 'Overtime', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'All OT requests' })).toBeVisible()
})

test('encashment reloads the balance and stops projecting after the run', async ({ page }) => {
  await openHr(page, 'Encashment', {}, '?encashment=1')
  const panel = page.locator('.leave-encashment-details')
  await expect(panel).toContainText('18.17 days')
  await panel.getByRole('button', { name: /Run encashment/ }).click()
  await page.getByRole('button', { name: 'Yes, run encashment' }).click()
  await expect(panel).toContainText('Run complete')
  await expect(panel).toContainText('18.17 days')
  await expect(panel).not.toContainText('Projected remaining balance')
})

test('a refused carry forward explains the limit', async ({ page }) => {
  await openHr(page, 'Employees', { fail: { 'PATCH /payroll/leave-records/': { status: 400, json: { carryforward: ['Carry forward into 2027 cannot exceed 10 days.'] } } } })
  await page.getByRole('row').filter({ hasText: 'Alpha Person' }).getByRole('button', { name: 'Detail' }).click()
  await page.getByTitle('Edit carry forward').click()
  await page.locator('.leave-detail-view input[type=number]').fill('12')
  await page.locator('.leave-detail-view input[type=number] + button').click()
  await expect(page.getByText('Carry forward into 2027 cannot exceed 10 days.')).toBeVisible()
})

test('export on the Requests tab contains the requests shown', async ({ page }) => {
  await openHr(page, 'Requests')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).click()])
  expect(download.suggestedFilename()).toBe('leave-requests.csv')
  expect(await readFile(await download.path(), 'utf8')).toContain('"Alpha Person","E1","Engineering","Annual Leave","2026-12-21","2026-12-23","3.00"')
})

test('failed and empty loads say so and can be retried', async ({ page }) => {
  const state = await openHr(page, null, { records: [], requests: [], fail: { 'GET /payroll/leave-records/': { status: 500, json: {} } } })
  await expect(page.getByRole('alert')).toContainText('Leave records could not be loaded.')
  state.fail = {}
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByText('No employee leave records are available.')).toBeVisible()
  state.records = structuredClone(people)
})

test('phone layout does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openHr(page)
  for (const tab of ['Overview', 'Employees', 'Requests']) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(390)
  }
})

test('employee sees next year leave, counts only this year, and can cancel', async ({ page }) => {
  const state = await openEss(page, { requests: [
    request('a', 'E1', 'APPROVED', { start_date: '2026-12-30', end_date: '2027-01-04', days_requested: '4.00' }),
    request('b', 'E1', 'PENDING', { start_date: '2027-02-01', end_date: '2027-02-02', days_requested: '2.00' }),
  ] })
  await expect(page.getByText('1 Feb 2027 to 2 Feb 2027')).toBeVisible()
  await expect(page.getByText('All leave types in 2026')).toBeVisible()
  await expect(page.getByText('2 days', { exact: true }).first()).toBeVisible() // 30 and 31 December only
  state.fail = { '/cancel/': { status: 400, json: ['Only pending leave requests can be cancelled.'] } }
  await page.getByText('1 Feb 2027 to 2 Feb 2027').click()
  const cancel = async () => { await page.getByRole('button', { name: 'Cancel request' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Cancel request' }).click() }
  await cancel()
  await expect(page.getByText('Only pending leave requests can be cancelled.')).toBeVisible()
  state.fail = {}
  await cancel()
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible()
})

test('employee form reserves pending days and asks for a required document', async ({ page }) => {
  const records = structuredClone(people); records[0].leave_balance = 4.9996
  await openEss(page, { records, requests: [request('a', 'E1', 'PENDING')] }) // 3 days pending, 2 left
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Submit Request' }) })
  await form.locator('select').first().selectOption('1')
  const dates = form.locator('input[type=date]')
  await dates.nth(0).fill('2026-12-28'); await dates.nth(1).fill('2026-12-29')
  await expect(form).toContainText('0.00 days (3 days already requested)')
  await expect(form.getByRole('button', { name: 'Submit Request' })).toBeEnabled()
  await dates.nth(1).fill('2026-12-30')
  await expect(form).toContainText('Insufficient annual leave balance')
  await expect(form.getByRole('button', { name: 'Submit Request' })).toBeDisabled()
  await form.locator('select').first().selectOption('2')
  await expect(form.locator('input[type=file]')).toHaveAttribute('required', '')
})
