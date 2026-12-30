import { test, expect } from '@playwright/test'

const make = (id, name, extra) => ({ id, reference: `CAN-000${id}`, name, position: 'Process Engineer', status: 'Selected', stage: 'ready', joining_date: null, next_step: 'Create the employee record', next_action: 'create', attention: true, in_forms: false, employee: null, onboarding: null, ...extra })
const rows = [make(1, 'Amira Example'),
  make(2, 'Omar Example', { status: 'Hired', stage: 'onboarding', joining_date: '2027-01-05', next_step: 'Finish the onboarding tasks', next_action: 'onboarding', employee: { user_id: 22, number: 'RAD-0022' }, onboarding: { id: 5, status: 'initiated', tasks: 25, done: 4, overdue: 2 } }),
  make(3, 'Lina Example', { status: 'Offer Sent', stage: 'offer', next_step: 'Record the answer to the offer', next_action: 'candidate', attention: false }),
  make(4, 'Form Example', { status: 'Pending docs', stage: 'offer', next_step: 'Review the pre-onboarding form', next_action: 'form', in_forms: true }),
  make(5, 'Joined Example', { status: 'Joined', stage: 'joined', next_step: 'Joined', next_action: 'onboarding', attention: false, employee: { user_id: 25, number: 'RAD-0025' } })]
const record = (id, name, status) => ({ id, user: 20 + id, employee_name: name, position: 'Engineer', department: 'Process', branch: 'RAD', status, joining_date: `2026-10-0${id}`, created_at: '2026-10-01T08:00:00Z' })

const submitted = { invitation: 40, state: 'submitted', submitted_at: '2026-12-22T08:00:00Z', candidate: 4, reference: 'CAN-0004', name: 'Form Example', email: 'form@example.test', position: 'Process Engineer', department: 'Process', can_convert: false, also_registered: [] }

async function setup(page, file, { status = 200, data = rows, forms = [submitted], cases = [record(5, 'Omar Example', 'initiated')] } = {}) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'x', roles: [], module_actions: { hr_onboarding: ['read', 'create'], hr_management: ['read', 'create', 'update'] } } }))
  await page.route('**/onboarding/onboarding/**', route => route.fulfill({ json: { next: null, results: [record(1, 'Active Person', 'initiated'), record(2, 'Finished One', 'completed'), record(3, 'Finished Two', 'completed'), record(4, 'Cancelled Person', 'cancelled'), ...cases] } }))
  await page.route('**/hr/recruitment-forms/pre-onboarding/', route => route.fulfill({ status, json: status === 200 ? { forms, started: 0 } : { detail: 'x' } }))
  await page.route('**/hr/recruitment-candidates/hiring-progress/', route => route.fulfill({ status, json: status === 200 ? { rows: data, counts: { review: 7, offer: 2, ready: 1, onboarding: 1, joined: 1, dropped: 3 }, alerts: { high: 1, check_in: 2, arrival: 0 } } : { detail: 'x' } }))
  await page.route('**/hr/recruitment-candidates/1/employee-prefill/', route => route.fulfill({ json: { candidate: { id: 1, reference: 'CAN-0001', name: 'Amira Example' }, employee: { first_name: 'Amira', surname: 'Example' } } }))
  await page.goto(`/tests/hr-enhancements/${file}.html`)
  return errors
}
const panel = page => page.getByRole('region', { name: 'Employee workflows' })
const stage = (page, name) => panel(page).getByRole('button', { name, exact: true })
const names = page => panel(page).locator('tbody .lw-person strong').allTextContents()

test('Employee workflows holds everyone once, by stage', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const errors = await setup(page, 'lifecycle')
  await expect(stage(page, 'All (5)')).toBeVisible()
  await expect(page.getByRole('region', { name: /New hires from|Completed pre-onboarding/ })).toHaveCount(0)
  expect((await names(page)).sort()).toEqual(['Active Person', 'Amira Example', 'Form Example', 'Lina Example', 'Omar Example'])
  await page.screenshot({ path: testInfo.outputPath('all.png'), fullPage: true })
  for (const [name, people] of [['New hires (2)', ['Amira Example', 'Lina Example']], ['Pre-onboarding forms (1)', ['Form Example']], ['Onboarding (2)', ['Active Person', 'Omar Example']],
    ['Needs attention (3)', ['Amira Example', 'Form Example', 'Omar Example']], ['Completed (3)', ['Finished One', 'Finished Two', 'Joined Example']]]) {
    await stage(page, name).click()
    await expect(stage(page, name)).toHaveAttribute('aria-pressed', 'true')
    expect((await names(page)).sort(), name).toEqual(people)
  }
  await stage(page, 'Offboarding (0)').click()
  await expect(panel(page)).toContainText('Nobody is being offboarded.')
  await stage(page, 'New hires (2)').click()
  await page.getByRole('tab', { name: /^Offboarding/ }).click()
  await expect(panel(page).getByRole('button', { name: /^(New hires|Pre-onboarding forms)/ })).toHaveCount(0)
  await expect(stage(page, 'All (0)')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('tab', { name: 'Overview' }).click()
  await stage(page, 'New hires (2)').click()
  await panel(page).getByRole('button', { name: 'Create employee: Amira Example' }).click()
  await expect(page.getByLabel(/^First name/i).first()).toHaveValue('Amira')
  expect(errors).toEqual([])
})

test('search, entity filter and arrival step work across stages', async ({ page }) => {
  const arriving = make(2, 'Omar Example', { status: 'Hired', stage: 'onboarding', joining_date: '2026-10-05', next_step: 'Confirm they arrived', next_action: 'joining', employee: { user_id: 22, number: 'RAD-0022' }, onboarding: { id: 5, status: 'completed', tasks: 25, done: 25, overdue: 0 } })
  await setup(page, 'lifecycle', { data: [rows[0], arriving], cases: [record(5, 'Omar Example', 'completed')] })
  await stage(page, 'Needs attention (3)').click()
  await expect(panel(page)).toContainText('Confirm they arrived')
  await expect(panel(page).getByRole('button', { name: 'Confirm arrival: Omar Example' })).toBeVisible()
  await expect(panel(page).getByRole('button', { name: 'Review', exact: true })).toBeVisible()
  await stage(page, 'All (4)').click()
  await page.getByLabel('Search employee').fill('can-0004')
  await expect(stage(page, 'All (1)')).toBeVisible()
  expect(await names(page)).toEqual(['Form Example'])
  await page.getByLabel('Search employee').fill('')
  await page.getByLabel('Entity').selectOption('RAD')
  await expect(panel(page)).toContainText('2 people at an earlier stage not shown')
  await panel(page).getByRole('button', { name: 'Show everyone' }).click()
  await expect(stage(page, 'All (4)')).toBeVisible()
})

test('returning to the window refreshes without hiding the list', async ({ page }) => {
  await setup(page, 'lifecycle')
  await expect(stage(page, 'All (5)')).toBeVisible()
  let release
  const held = new Promise(resolve => { release = resolve })
  await page.route('**/onboarding/onboarding/**', async route => { await held; await route.fulfill({ json: { next: null, results: [] } }) })
  const requested = page.waitForRequest('**/onboarding/onboarding/**')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await requested
  await stage(page, 'New hires (2)').click()
  await expect(panel(page)).toContainText('Amira Example')
  release()
  await expect(stage(page, 'Onboarding (0)')).toBeVisible()
})

test('completed cases stay findable', async ({ page }, testInfo) => {
  await setup(page, 'lifecycle', { data: [], forms: [], cases: [] })
  await expect(panel(page)).toContainText('Active Person')
  await panel(page).getByRole('button', { name: 'Completed (2)' }).click()
  await expect(panel(page).getByRole('row').nth(1)).toContainText('Finished Two')
  await expect(panel(page)).toContainText('Finished One')
  await expect(panel(page)).not.toContainText('Active Person')
  await expect(panel(page)).not.toContainText('Cancelled Person')
  await expect(page.getByText('This workflow is complete. Nothing left to do.')).toBeVisible()
  await panel(page).screenshot({ path: testInfo.outputPath('completed.png') })
  await panel(page).getByRole('button', { name: 'All (1)' }).click()
  await expect(panel(page)).toContainText('Active Person')
})

test('the HR Dashboard tracks every stage and links to the next step', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 900 })
  const errors = await setup(page, 'command-center')
  const hiring = page.getByRole('region', { name: 'Hiring to joining' }), signals = page.getByRole('region', { name: 'Needs attention' })
  const stageButton = name => hiring.locator('.hr-wi-path').getByRole('button', { name })
  await expect(stageButton(/^In review 7/)).toBeVisible()
  await expect(stageButton(/^Ready to create 1.*1 needs HR now/)).toBeVisible()
  await expect(hiring).toContainText('4 on the way in · 3 need HR now')
  await expect(hiring.locator('tbody')).not.toContainText('Joined Example')
  await page.screenshot({ path: testInfo.outputPath('dashboard.png'), fullPage: true })
  for (const name of ['Create employee: Amira', 'Open: Omar', 'Open candidate: Lina', 'Review form: Form']) await hiring.getByRole('button', { name }).click()
  // A stage lists its own people; a second press goes back to everyone.
  await stageButton(/^Joined/).click()
  await expect(hiring.locator('tbody tr')).toHaveCount(1)
  await expect(hiring.locator('tbody')).toContainText('Joined Example')
  await stageButton(/^Onboarding/).click()
  await expect(hiring.locator('tbody')).toContainText('4 of 25 tasks done, 2 overdue')
  await stageButton(/^Onboarding/).click()
  await expect(hiring.locator('tbody tr')).toHaveCount(4)
  await stageButton(/^In review/).click()
  await expect(hiring).toContainText('listed in Talent Acquisition')
  await hiring.getByRole('button', { name: 'Check-ins due 2' }).click()
  await signals.getByRole('button', { name: 'Review: Review 1 pre-onboarding form' }).click()
  expect(await page.evaluate(() => window.visited)).toEqual(['/hr/onboarding?tab=create&candidate=1', '/hr/onboarding?tab=onboarding&user_id=22', '/hr/talent-acquisition?candidate=3', '/hr/onboarding?form=4', '/hr/talent-acquisition?view=joining', '/hr/onboarding?form=4'])
  expect(errors).toEqual([])
})

test('hidden without HR access, clear when empty or failing, and fits a phone', async ({ page }, testInfo) => {
  await setup(page, 'command-center', { status: 403 })
  await expect(page.getByRole('region', { name: 'Attendance pattern' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Hiring to joining' })).toHaveCount(0)
  await setup(page, 'command-center', { status: 500 })
  await expect(page.getByRole('alert')).toContainText('Hiring progress could not be loaded.')
  await setup(page, 'lifecycle', { data: [], forms: [], cases: [] })
  await stage(page, 'New hires (0)').click()
  await expect(panel(page)).toContainText('Nobody is on the way in.')
  await stage(page, 'Pre-onboarding forms (0)').click()
  await expect(panel(page)).toContainText('No forms are waiting.')
  await setup(page, 'lifecycle', { status: 500 })
  await expect(panel(page).getByRole('alert')).toHaveCount(2)
  await expect(panel(page)).toContainText('Active Person')
  await setup(page, 'lifecycle', { status: 403 })
  await expect(stage(page, 'Onboarding (2)')).toBeVisible()
  await expect(panel(page).getByRole('button', { name: /^(New hires|Pre-onboarding forms)/ })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const file of ['lifecycle', 'command-center']) {
    await setup(page, file)
    await expect(page.getByText('Amira Example').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), file).toBe(true)
    await page.getByRole('region', { name: file === 'lifecycle' ? 'Employee workflows' : 'Hiring to joining' }).screenshot({ path: testInfo.outputPath(`${file}-phone.png`) })
  }
})

for (const width of [1440, 1024, 768, 375]) for (const theme of ['light', 'dark']) test(`Employee workflows fits ${width}px in ${theme} mode`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: 900 })
  await setup(page, 'lifecycle', { forms: [submitted, { ...submitted, candidate: 6, reference: 'CAN-0006', name: 'Verified Example', state: 'verified', can_convert: true, also_registered: ['CAN-0001'] }] })
  await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), theme === 'dark')
  await expect(panel(page)).toContainText('Same email as CAN-0001 (Amira Example)')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const create = panel(page).getByRole('button', { name: 'Create employee: Verified Example' }).first()
  await create.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath(`${width}-${theme}.png`), fullPage: true })
  const table = await panel(page).locator('.lw-table-scroll').evaluate(node => node.scrollWidth - node.clientWidth)
  expect(table, 'the table needs no sideways scrolling').toBeLessThanOrEqual(0)
})
