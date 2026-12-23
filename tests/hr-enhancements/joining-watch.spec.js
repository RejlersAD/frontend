import { test, expect } from '@playwright/test'

const plan = { joining_date: '2027-01-05', resignation_confirmed: false, backup: 9, search_days: 60, backup_days: 30 }
const make = (id, name, extra = {}) => ({ id, reference: `CAN-000${id}`, name, position: 'Process Engineer', status: 'Offer Accepted', joining_date: '2027-01-05', days_to_join: 13, date_from_employee: false, level: 'high', reasons: ['Did not reply to the last check-in', 'Resignation from current employer not confirmed'], check_in_due: true, arrival_due: false, last_check_in: '2026-12-12T08:00:00Z', last_answer: 'No reply', plan, backup: { id: 9, name: 'Backup Example', status: 'Shortlisted' }, backup_lost: false, forecast: { deadline: '2027-01-05', with_backup: 17, new_search: 47 }, suggestions: [{ id: 9, name: 'Backup Example', position: 'Process Engineer', status: 'Shortlisted', same_position: true }, { id: 8, name: 'Other Example', position: 'Piping Engineer', status: 'Applied', same_position: false }], ...extra })

async function setup(page, { rows, actions = ['read', 'create', 'update'], refuse } = {}) {
  const state = { calls: [], errors: [], rows: rows || [make(1, 'Amira Example'), make(2, 'Omar Example', { status: 'Hired', level: 'high', days_to_join: 0, arrival_due: true, check_in_due: false, date_from_employee: true, backup: null, reasons: ['Joining day is today: confirm they arrived'] }), make(3, 'Lina Example', { status: 'Joined', level: 'joined', reasons: [], check_in_due: false, date_from_employee: true })], why: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'x', roles: [], module_actions: { hr_management: actions } } }))
  await page.route('**/hr/recruitment-candidates/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/joining-watch/')) return route.fulfill({ json: { rows: state.rows, withdrawal_reasons: state.why, choices: { reasons: [{ value: 'personal', label: 'Personal or family' }, { value: 'better_offer', label: 'Better offer' }] } } })
    if (route.request().method() === 'POST') {
      const [, id, action] = path.match(/candidates\/(\d+)\/(.+?)\/$/), body = route.request().postDataJSON()
      state.calls.push([Number(id), action, body])
      if (refuse) return route.fulfill({ status: 400, json: { detail: [refuse] } })
      const row = state.rows.find(item => item.id === Number(id))
      if (action === 'check-in') Object.assign(row, { level: 'medium', check_in_due: false })
      if (action === 'status') Object.assign(row, { level: 'joined', status: 'Joined', arrival_due: false })
      if (action === 'withdrawal') { Object.assign(row, { level: 'closed', status: 'Withdrew', outcome: { reason: 'Personal or family', date: '2026-12-23T08:00:00Z', position_result: 'The position was reopened', onboarding_stopped: false, account_closed: false, account_open: false, can_undo: true } }); state.why = [{ reason: 'Personal or family', count: 1 }] }
      if (action === 'withdrawal/undo') Object.assign(row, { level: 'high', status: 'Offer Accepted' })
      return route.fulfill({ json: { saved: true, name: row.name } })
    }
    return route.fulfill({ json: { count: 1, next: null, results: [{ id: 9, name: 'Backup Example', email: 'b@example.test', reference: 'CAN-0009', position: 'Process Engineer', department: 'Engineering', status: 'Shortlisted', created_at: '2026-12-01T08:00:00Z', timeline: [] }] } })
  })
  await page.goto('/tests/hr-enhancements/talent.html?view=joining')
  await expect(page.getByRole('button', { name: 'Joining watch' })).toHaveAttribute('aria-pressed', 'true')
  return state
}
const details = page => page.getByRole('region', { name: /Joining details/ })

test('risk, reasons, check-in and joining plan', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 885 })
  const state = await setup(page)
  await expect(page.getByRole('region', { name: 'Joining summary' })).toContainText('Waiting to join 2')
  await expect(details(page)).toContainText('Did not reply to the last check-in')
  await expect(details(page)).toContainText('With backup: about 17 days late')
  await page.screenshot({ path: testInfo.outputPath('watch.png') })
  await details(page).getByRole('button', { name: 'Confirmed' }).click()
  await expect(page.getByRole('status')).toContainText('Check-in saved for Amira Example: Confirmed.')
  await expect(page.getByRole('button', { name: 'Amira Example, Medium risk' })).toBeVisible()
  await details(page).getByRole('button', { name: 'Edit joining plan' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Backup candidate').selectOption('8')
  await dialog.getByRole('checkbox').check()
  await page.screenshot({ path: testInfo.outputPath('plan.png') })
  await dialog.getByRole('button', { name: 'Save plan' }).click()
  await expect(dialog).toHaveCount(0)
  expect(state.calls[0]).toEqual([1, 'check-in', { answer: 'confirmed' }])
  expect(state.calls[1]).toEqual([1, 'joining-plan', { ...plan, backup: '8', resignation_confirmed: true }])
  expect(state.errors).toEqual([])
})

test('a withdrawal shows what was done, the backup, and can be undone', async ({ page }, testInfo) => {
  const state = await setup(page)
  await details(page).getByRole('button', { name: 'Withdrew or did not join' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  expect(state.calls).toEqual([])
  await dialog.getByLabel('Reason *').selectOption('personal')
  await dialog.getByRole('button', { name: 'Confirm' }).click()
  await expect(details(page)).toContainText('The position was reopened')
  await expect(details(page)).toContainText('Contact the backup: Backup Example')
  await expect(page.getByText('Personal or family (1)')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('closed.png') })
  expect(state.calls).toEqual([[1, 'withdrawal', { outcome: 'withdrew', reason: 'personal', close_account: false }]])
  await details(page).getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('status')).toContainText('Amira Example is back on the list.')
  await details(page).getByRole('button', { name: 'Backup Example' }).click()
  await expect(page.getByRole('complementary')).toHaveAccessibleName('Candidate details: Backup Example')
})

test('arrival day: confirm arrival, or record a no-show and close the account only when ticked', async ({ page }) => {
  const state = await setup(page)
  await page.getByRole('button', { name: 'Omar Example, High risk' }).click()
  await details(page).getByRole('button', { name: 'Withdrew or did not join' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('What happened?')).toHaveValue('did_not_join')
  await expect(dialog.getByRole('checkbox')).not.toBeChecked()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await details(page).getByRole('button', { name: 'Yes, they arrived' }).click()
  await expect(page.getByRole('status')).toContainText('Omar Example has joined.')
  expect(state.calls).toEqual([[2, 'status', { status: 'Joined', from: 'Hired' }]])
  await page.getByRole('button', { name: 'Lina Example, Joined' }).click()
  await expect(details(page).getByRole('button', { name: 'Left soon after joining' })).toBeVisible()
})

test('refusals, empty list and view-only access', async ({ page }) => {
  await setup(page, { refuse: 'This candidate is at Rejected.' })
  await details(page).getByRole('button', { name: 'No reply' }).click()
  await expect(page.getByRole('alert')).toContainText('This candidate is at Rejected.')
  await setup(page, { rows: [] })
  await expect(page.getByText('Nobody is waiting to join.')).toBeVisible()
  await setup(page, { actions: ['read'] })
  await expect(details(page)).toBeVisible()
  await expect(details(page).getByRole('button', { name: 'Confirmed' })).toHaveCount(0)
  await expect(details(page).getByRole('button', { name: 'Edit joining plan' })).toHaveCount(0)
})

test('phone layout stays within the screen', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  await expect(details(page)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('phone.png'), fullPage: true })
})
