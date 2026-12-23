import { test, expect } from '@playwright/test'

const make = (id, name, extra) => ({ id, reference: `CAN-000${id}`, name, position: 'Process Engineer', status: 'Selected', stage: 'ready', joining_date: null, next_step: 'Create the employee record', next_action: 'create', attention: true, in_forms: false, employee: null, onboarding: null, ...extra })
const rows = [make(1, 'Amira Example'),
  make(2, 'Omar Example', { status: 'Hired', stage: 'onboarding', joining_date: '2027-01-05', next_step: 'Finish the onboarding tasks', next_action: 'onboarding', employee: { user_id: 22, number: 'RAD-0022' }, onboarding: { id: 5, status: 'initiated', tasks: 25, done: 4, overdue: 2 } }),
  make(3, 'Lina Example', { status: 'Offer Sent', stage: 'offer', next_step: 'Record the answer to the offer', next_action: 'candidate', attention: false }),
  make(4, 'Form Example', { status: 'Pending docs', stage: 'offer', next_step: 'Review the pre-onboarding form', next_action: 'form', in_forms: true }),
  make(5, 'Joined Example', { status: 'Joined', stage: 'joined', next_step: 'Joined', next_action: 'onboarding', attention: false, employee: { user_id: 25, number: 'RAD-0025' } })]
const record = (id, name, status) => ({ id, user: 20 + id, employee_name: name, position: 'Engineer', department: 'Process', branch: 'RAD', status, joining_date: `2026-10-0${id}`, created_at: '2026-10-01T08:00:00Z' })

async function setup(page, file, { status = 200, data = rows } = {}) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'x', roles: [], module_actions: { hr_onboarding: ['read', 'create'], hr_management: ['read', 'create', 'update'] } } }))
  await page.route('**/onboarding/onboarding/**', route => route.fulfill({ json: { next: null, results: [record(1, 'Active Person', 'initiated'), record(2, 'Finished One', 'completed'), record(3, 'Finished Two', 'completed'), record(4, 'Cancelled Person', 'cancelled')] } }))
  await page.route('**/hr/recruitment-candidates/hiring-progress/', route => route.fulfill({ status, json: status === 200 ? { rows: data, counts: { review: 7, offer: 2, ready: 1, onboarding: 1, joined: 1, dropped: 3 }, alerts: { high: 1, check_in: 2, arrival: 0 } } : { detail: 'x' } }))
  await page.route('**/hr/recruitment-candidates/1/employee-prefill/', route => route.fulfill({ json: { candidate: { id: 1, reference: 'CAN-0001', name: 'Amira Example' }, employee: { first_name: 'Amira', surname: 'Example' } } }))
  await page.goto(`/tests/hr-enhancements/${file}.html`)
  return errors
}
const hires = page => page.getByRole('region', { name: 'New hires from Talent Acquisition' })

test('Onboarding shows chosen people and opens the employee form', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 900 })
  const errors = await setup(page, 'lifecycle')
  await expect(hires(page).getByRole('heading')).toHaveText('New hires from Talent Acquisition (4)')
  await expect(hires(page)).toContainText('4 of 25 tasks done, 2 overdue')
  await expect(hires(page)).not.toContainText('Form Example')
  await page.screenshot({ path: testInfo.outputPath('onboarding.png'), fullPage: true })
  await page.getByRole('tab', { name: /^Onboarding/ }).click()
  await expect(hires(page)).toBeVisible()
  await page.getByRole('tab', { name: /^Offboarding/ }).click()
  await expect(hires(page)).toHaveCount(0)
  await page.getByRole('tab', { name: 'Overview' }).click()
  await hires(page).getByRole('button', { name: 'Create employee: Amira Example' }).click()
  await expect(page.getByLabel(/^First name/i).first()).toHaveValue('Amira')
  expect(errors).toEqual([])
})

test('completed cases stay findable', async ({ page }, testInfo) => {
  await setup(page, 'lifecycle')
  const panel = page.getByRole('region', { name: 'Employee workflows' })
  await expect(panel).toContainText('Active Person')
  await panel.getByRole('button', { name: 'Completed (2)' }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Finished Two')
  await expect(panel).toContainText('Finished One')
  await expect(panel).not.toContainText('Active Person')
  await expect(panel).not.toContainText('Cancelled Person')
  await expect(page.getByText('This workflow is complete. Nothing left to do.')).toBeVisible()
  await panel.screenshot({ path: testInfo.outputPath('completed.png') })
  await panel.getByRole('button', { name: 'All (1)' }).click()
  await expect(panel).toContainText('Active Person')
})

test('the HR Dashboard tracks every stage and links to the next step', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 900 })
  const errors = await setup(page, 'command-center')
  const stages = page.getByRole('region', { name: 'Hiring to joining' }), people = page.getByRole('region', { name: 'New hires to follow up' })
  await expect(stages.getByRole('button', { name: 'In review 7' })).toBeVisible()
  await expect(stages.getByRole('button', { name: 'Check-ins due 2' })).toBeVisible()
  await expect(people).toContainText('4 on the way in · 3 need HR now')
  await expect(people).not.toContainText('Joined Example')
  await stages.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true })
  for (const name of ['Create employee: Amira', 'Open: Omar', 'Open candidate: Lina', 'Review form: Form']) await people.getByRole('button', { name }).click()
  await stages.getByRole('button', { name: /^Joined/ }).click()
  expect(await page.evaluate(() => window.visited)).toEqual(['/hr/onboarding?tab=create&candidate=1', '/hr/onboarding?tab=onboarding&user_id=22', '/hr/talent-acquisition?candidate=3', '/hr/onboarding?form=4', '/hr/talent-acquisition?view=joining'])
  expect(errors).toEqual([])
})

test('hidden without HR access, clear when empty or failing, and fits a phone', async ({ page }, testInfo) => {
  await setup(page, 'command-center', { status: 403 })
  await expect(page.getByRole('region', { name: 'Attendance pattern' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Hiring to joining' })).toHaveCount(0)
  await setup(page, 'command-center', { status: 500 })
  await expect(page.getByRole('alert')).toContainText('Hiring progress could not be loaded.')
  await setup(page, 'lifecycle', { data: [] })
  await expect(hires(page)).toContainText('Nobody is on the way in.')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const file of ['lifecycle', 'command-center']) {
    await setup(page, file)
    await expect(page.getByText('Amira Example').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), file).toBe(true)
    await page.getByRole('region', { name: file === 'lifecycle' ? 'New hires from Talent Acquisition' : 'Hiring to joining' }).screenshot({ path: testInfo.outputPath(`${file}-phone.png`) })
  }
})
