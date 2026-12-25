import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Create Project → Start from opportunity (decision 2026-12-24). Invented records only.
const candidate = {
  id: '6f0c7d1e-0000-4000-8000-000000000001', code: 'Q-SYN-1', label: 'Synthetic tank farm study',
  stage: 'proposal', stage_label: 'Proposal',
  client: { id: '6f0c7d1e-0000-4000-8000-0000000000c1', label: 'Invented Energy Co' },
  prefill: { name: 'Synthetic tank farm study', client_name: 'Invented Energy Co', location: 'Invented City',
    scope_type: '', description: 'Invented scope text.', start_date: '2027-01-01', end_date: '2027-06-30',
    contract_value: '950000.00', currency: 'USD' },
}

async function prepare(page, { nextCode = '5901227' } = {}) {
  const unexpected = [], requests = [], errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => { localStorage.setItem('radai_access_token', 'synthetic-session') })
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.pathname.endsWith('/sales/deals/project-candidates/')) {
      requests.push(`${url.pathname}?${url.searchParams}`)
      const search = (url.searchParams.get('search') || '').toLowerCase()
      const results = !search || candidate.label.toLowerCase().includes(search) ? [candidate] : []
      await route.fulfill({ status: 200, json: { results, has_more: false } }); return
    }
    if (url.pathname.endsWith('/projects/next-code/')) {
      requests.push(url.pathname)
      await route.fulfill(nextCode ? { status: 200, json: { code: nextCode } } : { status: 403, json: { detail: 'No access.' } }); return
    }
    if (url.pathname.endsWith('/projects/shared-record-targets/')) {
      await route.fulfill({ status: 200, json: { results: [], has_more: false } }); return
    }
    if (url.pathname.includes('/api/') || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      unexpected.push(`${request.method()} ${url.pathname}`); await route.abort(); return
    }
    await route.continue()
  })
  await page.goto('/tests/fixtures/project-from-opportunity.html')
  await expect(page.getByText('Opportunities from the proposal stage onward without a project.')).toBeVisible()
  return { unexpected, requests, errors }
}

const dialog = page => page.getByRole('dialog')
const field = (page, label) => dialog(page).getByLabel(label, { exact: true })
const choose = page => dialog(page).getByLabel('Opportunity', { exact: true }).selectOption(candidate.id)

test('choosing an opportunity fills the empty fields, keeps typed ones and locks the client', async ({ page }) => {
  const state = await prepare(page)
  await field(page, 'Project Name').fill('Name typed by hand')
  await choose(page)
  await expect(dialog(page).getByRole('status').first()).toContainText('Linked to Q-SYN-1 · Proposal (pre-award)')
  await expect(field(page, 'Project Name')).toHaveValue('Name typed by hand')
  await expect(field(page, 'Project Code')).toHaveValue('5901227')   // the opportunity does not set the code
  await expect(field(page, 'Start Date')).toHaveValue('2027-01-01')
  await expect(field(page, 'End Date')).toHaveValue('2027-06-30')
  await expect(field(page, 'Contract Value')).toHaveValue('950000.00')
  await expect(field(page, 'Contract Currency')).toHaveValue('USD')
  await expect(field(page, 'Location')).toHaveValue('Invented City')
  await expect(field(page, 'Client Name')).toHaveValue('Invented Energy Co')
  await expect(field(page, 'Client Name')).toBeDisabled()
  await expect(dialog(page).getByLabel('Selected client', { exact: true })).toBeDisabled()

  await field(page, 'Project Code').fill('SYN-PRJ-1')
  await dialog(page).getByRole('button', { name: /save/i }).click()
  await expect.poll(() => page.evaluate(() => window.submitted.length)).toBe(1)
  const payload = (await page.evaluate(() => window.submitted))[0]
  expect(payload.source_opportunity_id).toBe(candidate.id)
  expect(payload).not.toHaveProperty('client_id')
  expect(payload.code).toBe('SYN-PRJ-1')
  expect(state.unexpected).toEqual([])
  expect(state.errors).toEqual([])
})

test('clearing the opportunity unlocks the client and sends no link', async ({ page }) => {
  await prepare(page)
  await choose(page)
  await dialog(page).getByLabel('Opportunity', { exact: true }).selectOption('')
  await expect(dialog(page).getByLabel('Selected client', { exact: true })).toBeEnabled()
  await field(page, 'Project Code').fill('SYN-PRJ-2')
  await dialog(page).getByRole('button', { name: /save/i }).click()
  await expect.poll(() => page.evaluate(() => window.submitted.length)).toBe(1)
  expect((await page.evaluate(() => window.submitted))[0]).not.toHaveProperty('source_opportunity_id')
})

test('Project Code starts with the next number; kept, the server assigns it; typed, it is sent', async ({ page }) => {
  await prepare(page)
  await expect(field(page, 'Project Code')).toHaveValue('5901227')
  await expect(dialog(page).getByText('Next free number. You can change it.')).toBeVisible()
  await field(page, 'Project Name').fill('Invented project')
  await dialog(page).getByRole('button', { name: /save/i }).click()
  await expect.poll(() => page.evaluate(() => window.submitted.length)).toBe(1)
  expect((await page.evaluate(() => window.submitted))[0]).not.toHaveProperty('code')
  await field(page, 'Project Code').fill('FIN-RESERVED-7')
  await dialog(page).getByRole('button', { name: /save/i }).click()
  await expect.poll(() => page.evaluate(() => window.submitted.length)).toBe(2)
  expect((await page.evaluate(() => window.submitted))[1].code).toBe('FIN-RESERVED-7')
})

test('without a suggested number the code stays empty and required', async ({ page }) => {
  await prepare(page, { nextCode: null })
  await expect(field(page, 'Project Code')).toHaveValue('')
  await expect(dialog(page).getByText('Unique short code')).toBeVisible()
  await field(page, 'Project Name').fill('Invented project')
  await dialog(page).getByRole('button', { name: /save/i }).click()
  await expect(dialog(page).getByText('Project Code is required')).toBeVisible()
  expect(await page.evaluate(() => window.submitted.length)).toBe(0)
})

test('search narrows the list; the row fits without page overflow and passes axe', async ({ page }) => {
  const state = await prepare(page)
  await dialog(page).getByLabel('Search opportunities', { exact: true }).fill('nothing like it')
  await expect(dialog(page).getByText('No open opportunity without a project.')).toBeVisible()
  expect(state.requests.at(-1)).toContain('search=nothing+like+it')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
  const result = await new AxeBuilder({ page }).include('fieldset.shared-target').analyze()
  expect(result.violations).toEqual([])
})
