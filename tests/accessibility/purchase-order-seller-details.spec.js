import { test, expect } from '@playwright/test'
import { orderFormHarness, orderFormRecommendation } from '../fixtures/purchase-order-form.fixture'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', viewport: { width: 1910, height: 945 } })
const workspace = page => page.locator('.purchase-order-form-workspace')
const field = (page, name) => workspace(page).locator(`[name="${name}"]`)
const lastSnapshot = state => state.requests.filter(request => request.path.endsWith('/preview-document/') && request.body.format === 'pdf').at(-1)?.body.snapshot
const secondRecommendation = { ...orderFormRecommendation, id: '00000000-0000-4000-8000-000000009003', pr_number: 'RAD-PRJ-PR-9003_2026', vendor: 99, vendor_name: 'Second seller' }

const open = async page => {
  const state = await orderFormHarness(page, {
    prepare: value => {
      value.vendors = [
        { ...value.vendors.find(vendor => String(vendor.id) === '21'), trade_license_number: 'CN-FIRST', email: 'first@example.test', phone: '+971500000001', address: 'First address' },
        { ...value.vendors[0], id: 99, name: 'Second seller', vendor_code: 'V-99', trade_license_number: '', email: 'second@example.test', phone: '+971500000002', address: '' },
      ]
    },
    handleRequest: async (route, value, url) => {
      if (url.pathname !== '/api/v1/procurement/orders/available-requisitions/') return false
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ count: 2, next: null, results: [value.recommendation, secondRecommendation] }) })
      return true
    },
  })
  await expect(page.locator('#po-pr-search')).toBeEnabled({ timeout: 90000 })
  return state
}
const selectPR = async (page, number) => {
  await page.locator('#po-pr-search').fill(number.slice(-9))
  await page.getByRole('option', { name: new RegExp(number) }).click()
}

test('a purchase recommendation brings the recorded seller details into the form and preview', async ({ page }) => {
  const state = await open(page)
  await selectPR(page, orderFormRecommendation.pr_number)
  await expect(field(page, 'seller_license_no')).toHaveValue('CN-FIRST')
  await expect(field(page, 'seller_email')).toHaveValue('first@example.test')
  await expect(field(page, 'seller_phone')).toHaveValue('+971500000001')
  await expect(field(page, 'seller_address')).toHaveValue('First address')
  // These have no vendor source and must never be guessed.
  await expect(field(page, 'seller_reference')).toHaveValue('')
  await expect(field(page, 'quote_ref')).toHaveValue('')
  await field(page, 'seller_reference').fill('Attn: Typed Person')
  await field(page, 'quote_ref').fill('Typed quote 7')
  await field(page, 'seller_phone').fill('+971 typed')
  await expect.poll(() => lastSnapshot(state)).toMatchObject({
    seller_reference: 'Attn: Typed Person', quote_ref: 'Typed quote 7', seller_license_no: 'CN-FIRST', seller_phone: '+971 typed',
  })

  await selectPR(page, secondRecommendation.pr_number)
  await expect(field(page, 'vendor')).toHaveValue('99')
  await expect(field(page, 'seller_email')).toHaveValue('second@example.test')
  // The first seller's licence and address must not stay on this order.
  await expect(field(page, 'seller_license_no')).toHaveValue('')
  await expect(field(page, 'seller_address')).toHaveValue('')
  await expect(field(page, 'seller_phone')).toHaveValue('+971 typed')
  await expect(field(page, 'quote_ref')).toHaveValue('Typed quote 7')
  expect(state.pageErrors).toEqual([])
})

test('a seller detail cleared by the user stays cleared', async ({ page }) => {
  const state = await open(page)
  await selectPR(page, orderFormRecommendation.pr_number)
  await expect(field(page, 'seller_license_no')).toHaveValue('CN-FIRST')
  await field(page, 'seller_license_no').fill('')
  await field(page, 'title').fill('Changed title')
  await expect.poll(() => lastSnapshot(state)?.title).toBe('Changed title')
  await expect(field(page, 'seller_license_no')).toHaveValue('')
})

for (const width of [1910, 1440, 1100, 820, 480]) {
  test(`order, seller and commercial fields line up at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await open(page)
    await selectPR(page, orderFormRecommendation.pr_number)
    await expect(field(page, 'seller_license_no')).toHaveValue('CN-FIRST')
    const rows = await workspace(page).evaluate(root => [...root.querySelectorAll('.pof-order-card .pof-field-row, .pof-buyer-card .pof-field-row, .pof-buyer-card .pof-buyer-reference')].map(row => {
      const box = row.querySelector('input, select').getBoundingClientRect(), label = row.querySelector('label, span').getBoundingClientRect()
      return { name: row.querySelector('label, span').textContent.trim(), grid: [...root.querySelectorAll('.pof-field-grid')].indexOf(row.parentElement), rowTop: Math.round(row.getBoundingClientRect().top), x: box.left, right: box.right, top: box.top, height: box.height, labelOffset: box.top - label.top, labelSize: getComputedStyle(row.querySelector('label, span')).fontSize }
    }))
    await workspace(page).screenshot({ path: testInfo.outputPath(`po-form-${width}.png`) })
    expect(rows.length).toBeGreaterThanOrEqual(20)
    for (const row of rows) {
      expect(row.height, row.name).toBeCloseTo(32, 0)
      expect(row.labelOffset, row.name).toBeCloseTo(rows[0].labelOffset, 0)
      expect(row.labelSize, row.name).toBe(rows[0].labelSize)
      const neighbour = rows.find(other => other !== row && row.grid >= 0 && other.grid === row.grid && other.rowTop === row.rowTop)
      if (neighbour) expect(neighbour.top, `${row.name} / ${neighbour.name}`).toBeCloseTo(row.top, 0)
    }
  })
}
