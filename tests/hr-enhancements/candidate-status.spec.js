import { test, expect } from '@playwright/test'

const ALL = ['Invited', 'Applied', 'Shortlisted', 'Interview', 'Selected', 'Management Approval', 'Offer Sent', 'Offer Accepted', 'Offer Declined', 'Pending docs', 'Hired', 'Onboarding', 'Joined', 'Rejected']
const NEXT = { Applied: ['Shortlisted', 'Rejected'], Selected: ['Management Approval'], 'Management Approval': ['Selected', 'Offer Sent'], 'Offer Sent': ['Offer Accepted', 'Offer Declined'] }
const options = status => ALL.map(value => {
  const allowed = value === status || (NEXT[status] || []).includes(value)
  const note = value === 'Offer Sent' ? { label: 'Approved by (name)', required: true } : ['Offer Declined', 'Rejected'].includes(value) ? { label: 'Reason', required: false } : null
  return { value, allowed, hint: allowed ? '' : value === 'Joined' ? 'use Convert to Employee' : 'after an earlier step', note }
})

async function setup(page, { actions = ['read', 'create', 'update'], refuse = false } = {}) {
  const state = { calls: [], patches: [], errors: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  const people = ALL.map((status, index) => ({ id: index + 1, name: `Person ${status}`, email: `p${index}@example.test`, reference: `CAN-00${index}`, position: 'Engineer', department: 'Engineering', status, interview_outcome: '', created_at: '2026-12-01T08:00:00Z', timeline: [], conversion: { allowed: status === 'Offer Accepted', reason: `This candidate is at ${status}. Set Offer Accepted before converting to an employee.` }, status_options: options(status) }))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'x', roles: [], module_actions: { hr_management: actions } } }))
  await page.route('**/hr/recruitment-candidates/**', route => {
    const url = new URL(route.request().url()), id = Number(url.pathname.split('/').filter(Boolean)[4])
    const person = people.find(item => item.id === id)
    if (url.pathname.endsWith('/status/')) {
      const body = route.request().postDataJSON(); state.calls.push(body)
      if (refuse) return route.fulfill({ status: 400, json: { detail: ['This candidate was moved to Interview in the meantime. Refresh and try again.'] } })
      Object.assign(person, { status: body.status, status_options: options(body.status) })
      return route.fulfill({ json: person })
    }
    if (route.request().method() === 'PATCH') { state.patches.push(route.request().postDataJSON()); return route.fulfill({ json: person }) }
    return route.fulfill({ json: { count: people.length, next: null, results: people } })
  })
  await page.goto('/tests/hr-enhancements/talent.html')
  await expect(page.getByRole('button', { name: 'View Person Applied' })).toBeVisible()
  return state
}
const row = (page, name) => page.getByRole('row').filter({ hasText: name })
const summary = page => page.getByRole('region', { name: 'Recruitment summary' })

test('the status list moves a candidate and explains what is not possible yet', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1428, height: 885 })
  const state = await setup(page)
  const list = row(page, 'Person Applied').getByRole('combobox', { name: 'Status of Person Applied' })
  await expect(list.locator('option')).toHaveCount(14)
  await expect(list.locator('option[value="Joined"]')).toHaveText('Joined (use Convert to Employee)')
  await expect(list.locator('option[value="Joined"]')).toBeDisabled()
  await page.screenshot({ path: testInfo.outputPath('talent.png') })
  await list.selectOption('Shortlisted')
  await expect(page.getByRole('status').filter({ hasText: 'Person Applied moved from Applied to Shortlisted.' })).toBeVisible()
  await expect(summary(page).getByRole('button', { name: 'Shortlisted 2', exact: true })).toBeVisible()
  expect(state.calls).toEqual([{ status: 'Shortlisted', from: 'Applied', note: '' }])
  expect(state.errors).toEqual([])
})

test('sending an offer asks who approved it', async ({ page }, testInfo) => {
  const state = await setup(page)
  await row(page, 'Person Management Approval').getByRole('combobox').selectOption('Offer Sent')
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Move to Offer Sent' })
  await expect(confirm).toBeDisabled()
  expect(state.calls).toEqual([])
  await dialog.getByLabel('Approved by (name) *').fill('Example Director')
  await page.screenshot({ path: testInfo.outputPath('offer.png') })
  await confirm.click()
  await expect(dialog).toHaveCount(0)
  expect(state.calls).toEqual([{ status: 'Offer Sent', from: 'Management Approval', note: 'Example Director' }])
})

test('cancelling leaves the status unchanged and a refusal is shown', async ({ page }) => {
  const state = await setup(page, { refuse: true })
  const list = row(page, 'Person Applied').getByRole('combobox')
  await list.selectOption('Rejected')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(list).toHaveValue('Applied')
  expect(state.calls).toEqual([])
  await list.selectOption('Shortlisted')
  await expect(page.getByRole('alert')).toContainText('moved to Interview in the meantime')
  await expect(list).toHaveValue('Applied')
})

test('tiles show every step in order and filter the list', async ({ page }) => {
  await setup(page)
  await expect(summary(page).getByRole('button')).toHaveCount(15)
  const tile = summary(page).getByRole('button', { name: 'Offer Declined 1', exact: true })
  await tile.click()
  await expect(page.getByText('1 – 1 of 1 candidates')).toBeVisible()
  await tile.click()
  await expect(page.getByText('1 – 7 of 14 candidates')).toBeVisible()
})

test('an open offer cannot be converted, and editing does not touch the status', async ({ page }) => {
  const state = await setup(page)
  await page.getByRole('button', { name: 'View Person Offer Sent' }).click()
  await page.getByRole('complementary').getByRole('button', { name: 'Convert to Employee' }).click()
  await expect(page.getByRole('dialog')).toContainText('Set Offer Accepted before converting')
  await expect(page.getByRole('button', { name: 'Mark as Selected and continue' })).toBeDisabled()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('complementary').getByRole('button', { name: 'Edit candidate' }).click()
  await page.getByRole('button', { name: 'Save candidate' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(state.patches).toHaveLength(1)
  expect('status' in state.patches[0]).toBe(false)
})

test('people who may only view see a plain status', async ({ page }) => {
  await setup(page, { actions: ['read'] })
  await expect(row(page, 'Person Applied').getByText('Applied', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: /Status of/ })).toHaveCount(0)
})

test('phone layout stays within the screen', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('phone.png') })
})
