import { test, expect } from '@playwright/test'
import { recommendationFormHarness } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(200000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 1040 } })

const text = 'As per standard rates from 2021.'
const open = async (page, record) => {
  await recommendationFormHarness(page, { edit: true, record: { attachments: [], single_source_justification: text, ...record } })
  const paper = page.getByRole('complementary', { name: 'Live purchase recommendation preview', exact: true }).locator('article')
  await expect(paper).toBeVisible({ timeout: 120000 })
  return paper
}

test('the PR document shows the single source justification as it is typed', async ({ page }) => {
  const paper = await open(page, { selected_vendors: [{ id: 1, name: 'Only supplier' }] })
  await expect(paper.getByRole('heading', { name: 'Single source justification' })).toBeVisible()
  await expect(paper.getByText(text, { exact: true })).toBeVisible()
  await page.getByRole('navigation', { name: 'Recommendation steps' }).getByRole('button', { name: /Supplier & pricing/ }).click()
  await page.locator('[name="single_source_justification"]').fill('Sole licensed provider')
  await expect(paper.getByText('Sole licensed provider', { exact: true })).toBeVisible()
  await page.locator('[name="single_source_justification"]').fill('')
  await expect(paper.getByRole('heading', { name: 'Single source justification' })).toHaveCount(0)
})

test('an old justification is not printed once several suppliers are shortlisted', async ({ page }) => {
  const paper = await open(page, { price_remarks_data: {}, selected_vendors: [{ id: 1, name: 'First' }, { id: 2, name: 'Second' }] })
  await expect(paper.getByRole('heading', { name: 'Purchase recommendation' })).toBeVisible()
  await expect(paper.getByRole('heading', { name: 'Single source justification' })).toHaveCount(0)
})
