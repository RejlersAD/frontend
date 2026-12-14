import { test, expect } from '@playwright/test'
import { recommendationFormHarness } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(240000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 1040 } })

const item = { description: 'Engineering Services', quantity: '1', unit: 'EA', unit_price: '65000.00', total: '65000.00', vendor_id: '21' }
const usd = { attachments: [], currency: 'USD', total_price: '65000.00', net_total_excl_vat: '65000.00', estimated_budget: '65000.00', items: [{ ...item, budget: '65000' }], price_remarks_data: {} }
const check = page => page.locator('.prf-sp-budget')

async function open(page, record) {
  const state = await recommendationFormHarness(page, { edit: true, record })
  const paper = page.getByRole('complementary', { name: 'Live purchase recommendation preview', exact: true }).locator('article')
  await expect(paper).toBeVisible({ timeout: 150000 })
  await page.getByRole('navigation', { name: 'Recommendation steps' }).getByRole('button', { name: /Supplier & pricing/ }).click()
  if (await page.getByRole('button', { name: 'Show advanced pricing details' }).count()) await page.getByRole('button', { name: 'Show advanced pricing details' }).click()
  return { state, paper }
}

test('the PR prints a budget in the currency it was entered in', async ({ page }) => {
  const { paper } = await open(page, usd)
  await expect(page.getByText('Line 1 budget (USD)')).toBeVisible()
  await expect(paper.getByText('Budget → USD 65,000.00', { exact: true })).toBeVisible()
  for (const currency of ['EUR', 'GBP', 'SAR', 'INR', 'AED']) {
    await page.locator('select[name="currency"]').selectOption(currency)
    await expect(paper.getByText(`Budget → ${currency} 65,000.00`, { exact: true })).toBeVisible()
    await expect(page.getByText(`Line 1 budget (${currency})`)).toBeVisible()
    await expect(check(page)).toContainText(`65,000.00 ${currency}`)
  }
})

test('an imported AED budget is compared in AED, then replaced by a typed line budget', async ({ page }) => {
  const { state, paper } = await open(page, { ...usd, estimated_budget: '250000.00', items: [item], price_remarks_data: { budget_in_aed: '250000.00' } })
  await expect(paper.getByText('Budget → AED 250,000.00', { exact: true })).toBeVisible()
  await expect(check(page)).toContainText('250,000.00 AED')
  await expect(check(page)).toContainText('238,712.50 AED')
  await expect(check(page)).toContainText('11,287.50 AED')
  await page.getByRole('spinbutton', { name: 'Line item 1 budget', exact: true }).fill('70000')
  await expect(paper.getByText('Budget → USD 70,000.00', { exact: true })).toBeVisible()
  await expect(check(page)).toContainText('5,000.00 USD')
  const writes = () => state.requests.filter(({ method, path }) => ['PATCH', 'PUT'].includes(method) && /requisitions\/[^/]+\/$/.test(path))
  await page.getByRole('button', { name: 'Save', exact: true }).first().click()
  await expect.poll(() => writes().length).toBeGreaterThan(0)
  expect(Number(writes().at(-1).body.estimated_budget)).toBe(70000)
  expect(writes().at(-1).body.price_remarks_data.budget_in_aed).toBeUndefined()
})

test('an imported AED budget without line items stays AED while retyped', async ({ page }) => {
  const { paper } = await open(page, { ...usd, estimated_budget: '250000.00', items: [], price_remarks_data: { budget_in_aed: '250000.00' } })
  const field = page.getByLabel('Estimated budget (AED)')
  await field.fill('')
  await expect(field).toBeVisible()
  await field.fill('300000')
  await expect(paper.getByText('Budget → AED 300,000.00', { exact: true })).toBeVisible()
})
