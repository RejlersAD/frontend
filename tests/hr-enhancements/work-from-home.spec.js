import { test, expect } from '@playwright/test'

// Same fields as services/work_from_home.py overview(); every person is made up.
const people = [
  { employee_id: 'a1', employee_no: 'E1', employee_name: 'Sample One', basic: '10000.00', allowances: '5000.00' },
  { employee_id: 'a2', employee_no: 'E2', employee_name: 'Sample Two', basic: '8000.00', allowances: '0' },
]
const period = { id: 1, employee_id: 'a1', state: 'active', employee_no: 'E1', employee_name: 'Sample One', start_date: '2026-12-01', end_date: null, basic: '10000.00', allowances: '5000.00', note: 'Approved by HR', created_by: 'Sample HR', on_payroll: true }

async function open(page, { can_edit = true, periods = [], refuse = '' } = {}) {
  const state = { posts: [], view: { currency: 'AED', can_edit, periods, people, drafts_to_rebuild: [] } }
  await page.route('**/api/v1/**', (route) => {
    const request = route.request(), path = new URL(request.url()).pathname
    const json = (body, status = 200) => route.fulfill({ status, json: body })
    if (path.endsWith('/payroll-engine/catalog/')) return json({ uae_pay_options: [{ key: 'part-month', title: 'Joiners & leavers' }, { key: 'work-from-home', title: 'Work From Home' }] })
    if (path.includes('/pay-options/work-from-home/')) {
      if (request.method() === 'POST') {
        const body = request.postDataJSON()
        state.posts.push({ path, ...body })
        if (refuse) return json({ detail: refuse }, 400)
        state.view = body.action === 'remove' ? { ...state.view, periods: [] }
          : { ...state.view, periods: [{ ...period, end_date: body.end_date || null }], drafts_to_rebuild: [{ run_id: 7, month: 'Dec 2026' }] }
      }
      return json(state.view)
    }
    if (path.includes('/pay-options/')) return json({ explanation: '', inputs: [], lines: [], can_send: true, blocked_reason: '' })
    return json({ count: 0, next: null, results: [] })
  })
  await page.goto('/tests/hr-enhancements/work-from-home.html')
  await page.getByRole('button', { name: 'UAE pay' }).click()
  await page.getByRole('button', { name: 'Work From Home' }).click()
  return state
}

test('HR adds a person, ends it and removes a mistake', async ({ page }, info) => {
  const state = await open(page)
  await expect(page.getByText('Nobody is on Work From Home yet.')).toBeVisible()
  await expect(page.getByLabel('Month', { exact: true })).toHaveCount(0)
  await page.getByRole('combobox', { name: /^Employee/ }).selectOption('a2')
  await expect(page.getByText('their pay stays the same')).toBeVisible()
  await page.getByRole('combobox', { name: /^Employee/ }).selectOption('a1')
  await expect(page.getByText('in allowances is not paid')).toContainText('10,000.00')
  await page.getByLabel('Start date').fill('2026-12-01')
  await page.getByLabel('Note (optional)').fill('Approved by HR')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Sample One is on Work From Home from 1 Dec 2026' })).toBeVisible()
  await expect(page.getByText('The Dec 2026 draft payroll does not match this list yet')).toBeVisible()
  await expect(page.getByText('Until further notice')).toBeVisible()
  expect(state.posts[0]).toMatchObject({ employee_id: 'a1', start_date: '2026-12-01', end_date: '', note: 'Approved by HR' })
  expect(state.posts[0].reference).toMatch(/^[0-9a-f]{32}$/)
  await page.screenshot({ path: info.outputPath('work-from-home.png'), fullPage: true })

  await page.getByRole('button', { name: 'Set last day' }).click()
  await page.getByLabel('Last day for Sample One').fill('2027-01-31')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('cell', { name: '31 Jan 2027' })).toBeVisible()
  expect(state.posts[1]).toMatchObject({ action: 'end', end_date: '2027-01-31' })

  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await page.getByRole('dialog').getByRole('button').last().click()
  await expect(page.getByText('Nobody is on Work From Home yet.')).toBeVisible()
  expect(state.posts[2]).toMatchObject({ action: 'remove' })
})

test('a refusal is shown and nothing typed is lost', async ({ page }) => {
  await open(page, { refuse: 'The Nov 2026 payroll is already approved, so its pay cannot change.' })
  await page.getByRole('combobox', { name: /^Employee/ }).selectOption('a1')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'already approved' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: /^Employee/ })).toHaveValue('a1')
})

test('payroll and finance staff only read the list', async ({ page }) => {
  await open(page, { can_edit: false, periods: [period] })
  await expect(page.getByText('only HR can change it')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0)
})
