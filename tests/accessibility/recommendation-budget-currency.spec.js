import { test, expect } from '@playwright/test'
import { recommendationFormHarness } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(240000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 1040 } })

const item = { description: 'Engineering Services', quantity: '1', unit: 'EA', unit_price: '65000.00', total: '65000.00', vendor_id: '21' }
const usd = { attachments: [], currency: 'USD', total_price: '65000.00', net_total_excl_vat: '65000.00', estimated_budget: null, items: [item], price_remarks_data: {} }
const check = page => page.locator('.prf-sp-budget')

async function open(page, record) {
  const state = await recommendationFormHarness(page, { edit: true, record })
  const paper = page.getByRole('complementary', { name: 'Live purchase recommendation preview', exact: true }).locator('article')
  await expect(paper).toBeVisible({ timeout: 150000 })
  await page.getByRole('navigation', { name: 'Recommendation steps' }).getByRole('button', { name: /Supplier & pricing/ }).click()
  if (await page.getByRole('button', { name: 'Show advanced pricing details' }).count()) await page.getByRole('button', { name: 'Show advanced pricing details' }).click()
  return { state, paper }
}

const writes = state => state.requests.filter(({ method, path }) => ['PATCH', 'PUT'].includes(method) && /requisitions\/[^/]+\/$/.test(path))
const lineBudget = (page, line = 1) => page.getByRole('spinbutton', { name: `Line item ${line} budget`, exact: true })
async function save(page, state) {
  await page.getByRole('button', { name: 'Save', exact: true }).first().click()
  await expect.poll(() => writes(state).length).toBeGreaterThan(0)
  return writes(state).at(-1).body
}

test('a budget is entered, compared, printed and saved in AED for every PR currency', async ({ page }) => {
  const { state, paper } = await open(page, usd)
  await expect(page.getByText('Line 1 budget (AED)')).toBeVisible()
  await lineBudget(page).fill('250000')
  await expect(paper.getByText('Budget → AED 250,000.00', { exact: true })).toBeVisible()
  await expect(check(page)).toContainText('65,000.00 USD')
  await expect(check(page)).toContainText('238,712.50 AED')
  await expect(check(page)).toContainText('11,287.50 AED')
  for (const currency of ['EUR', 'GBP', 'SAR', 'INR', 'AED', 'USD']) {
    await page.locator('select[name="currency"]').selectOption(currency)
    await expect(paper.getByText('Budget → AED 250,000.00', { exact: true })).toBeVisible()
    await expect(paper.getByText(`${currency} 65,000.00`, { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Line 1 budget (AED)')).toBeVisible()
  }
  const body = await save(page, state)
  expect(body.currency).toBe('USD')
  expect(Number(body.estimated_budget)).toBe(250000)
  expect(Number(body.price_remarks_data.budget_in_aed)).toBe(250000)
})

test('an AED budget saved before the rule stays AED when the PR currency changes', async ({ page }) => {
  const { state, paper } = await open(page, { ...usd, currency: 'AED', estimated_budget: '100000.00', items: [{ ...item, budget: '100000.00' }] })
  await page.locator('select[name="currency"]').selectOption('USD')
  await expect(paper.getByText('Budget → AED 100,000.00', { exact: true })).toBeVisible()
  await expect(lineBudget(page)).toHaveValue('100000.00')
  expect(Number((await save(page, state)).price_remarks_data.budget_in_aed)).toBe(100000)
})

test('an older USD budget is neither relabelled nor added to an AED one', async ({ page }) => {
  const { state, paper } = await open(page, { ...usd, total_price: '130000.00', net_total_excl_vat: '130000.00', estimated_budget: '140000.00',
    items: [{ ...item, budget: '70000' }, { ...item, description: 'Second service', budget: '70000' }] })
  await expect(paper.getByText('Budget → USD 140,000.00', { exact: true })).toBeVisible()
  await expect(lineBudget(page)).toHaveValue('')
  await expect(lineBudget(page)).toHaveAttribute('placeholder', 'Recorded: USD 70,000.00')
  await expect(check(page)).toContainText('Not available')
  await expect(page.getByText(/This budget was recorded in USD/)).toBeVisible()
  await page.locator('select[name="currency"]').selectOption('AED')
  await expect(paper.getByText('Budget → USD 140,000.00', { exact: true })).toBeVisible()
  await lineBudget(page).fill('300000')
  await expect(paper.getByText('Budget → AED 300,000.00', { exact: true })).toBeVisible()
  await expect(lineBudget(page, 2)).toHaveValue('')
  const body = await save(page, state)
  expect(Number(body.estimated_budget)).toBe(300000)
  expect(Number(body.price_remarks_data.budget_in_aed)).toBe(300000)
  expect(body.price_remarks_data.budget_recorded_currency).toBeUndefined()
})

test('removing a line updates the AED budget', async ({ page }) => {
  const { paper } = await open(page, { ...usd, total_price: '130000.00', net_total_excl_vat: '130000.00', estimated_budget: '500000.00',
    items: [{ ...item, budget: '200000' }, { ...item, description: 'Second service', budget: '300000' }], price_remarks_data: { budget_in_aed: '500000.00' } })
  await page.getByRole('button', { name: 'Remove line item 2', exact: true }).click()
  await expect(paper.getByText('Budget → AED 200,000.00', { exact: true })).toBeVisible()
})

test('a budget without line items is AED and survives retyping', async ({ page }) => {
  const { paper } = await open(page, { ...usd, estimated_budget: '250000.00', items: [], price_remarks_data: { budget_in_aed: '250000.00' } })
  const field = page.getByLabel('Estimated budget (AED)')
  await field.fill('')
  await expect(field).toBeVisible()
  await expect(check(page)).toContainText('Not provided')
  await field.fill('300000')
  await expect(paper.getByText('Budget → AED 300,000.00', { exact: true })).toBeVisible()
})
