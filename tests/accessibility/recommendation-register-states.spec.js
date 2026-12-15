import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { recommendationHarness } from '../fixtures/purchase-recommendations.fixture'
import { REGISTER_STATES, registerStateRecords } from '../fixtures/recommendation-register-states'

test.setTimeout(180000)
const LABELS = { edit: 'Continue draft', submit: 'Open to submit', approvers: 'Add approvers', revise: 'Revise', correct: 'Correct details', open: 'Open record', assign: 'Assign approver', convert: 'Create PO', check_convert: 'Check and create PO', link: 'Link PO' }
const index = name => REGISTER_STATES.findIndex(([state]) => state === name)
const register = page => page.getByRole('region', { name: 'Recommendation register table' })
const row = (page, name) => register(page).getByRole('row').filter({ hasText: `Test: ${name}` }).filter({ has: page.getByRole('button', { name: `Select ${registerStateRecords()[index(name)].pr_number}`, exact: true }) })

const open = async (page, prepare) => {
  const state = await recommendationHarness(page, { realApp: true, prepare: value => {
    value.props.requisitions = registerStateRecords()
    value.details = Object.fromEntries(value.props.requisitions.map(record => [record.id, record]))
    prepare?.(value)
  } })
  await expect(page.getByRole('heading', { name: 'Purchase Recommendations', exact: true })).toBeVisible({ timeout: 120000 })
  await expect(register(page).getByRole('row')).toHaveCount(REGISTER_STATES.length + 1)
  return state
}
const clean = state => {
  // The side menu asks for this; the shared fixture does not answer it and it is not part of this page.
  expect(state.unknown.filter(({ path }) => path !== '/api/v1/ai-workspaces/access/')).toEqual([]); expect(state.pageErrors).toEqual([])
  expect(state.requests.filter(({ path, method }) => method !== 'GET' && !path.includes('/ai-champion/'))).toEqual([])
}
const check = async (page, readOnly = false) => {
  for (const [name, , label, showAge, owner, next, detail, action] of REGISTER_STATES) {
    const cells = row(page, name).getByRole('cell')
    await expect(cells.nth(0), name).toHaveText(showAge ? `${label}14d` : label)
    await expect(cells.nth(7), name).toHaveText(owner)
    await expect(cells.nth(8).locator('.prr-next-text'), name).toHaveText(next)
    await expect(cells.nth(8), name).toContainText(detail)
    const shown = LABELS[action] && (!readOnly || action === 'open')
    await expect(cells.nth(8).getByRole('button'), name).toHaveCount(shown ? 1 : 0)
    if (shown) await expect(cells.nth(8).getByRole('button')).toHaveText(LABELS[action])
  }
  await expect(register(page)).not.toContainText('Converted to')
}

for (const [size, viewport] of [['desktop', { width: 1672, height: 941 }], ['phone', { width: 390, height: 844 }]]) {
  test(`every PR state reads correctly on ${size}`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    const state = await open(page)
    await check(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    // No text in the three columns may spill out of its cell.
    const spills = await register(page).locator('tbody tr').evaluateAll(rows => rows.flatMap(line => [0, 7, 8].filter(cell => [line.cells[cell], ...line.cells[cell].querySelectorAll('*')].some(item => item.clientWidth && item.scrollWidth > item.clientWidth + 1)).map(cell => `${line.cells[1].innerText} ${cell}`)))
    expect(spills).toEqual([])
    const axe = await new AxeBuilder({ page }).include('.purchase-recommendations-workspace').analyze()
    expect(axe.violations.filter(item => ['critical', 'serious'].includes(item.impact))).toEqual([])
    const region = register(page)
    await region.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath(`${size}-first.png`) })
    await region.evaluate(element => { element.scrollLeft = element.scrollWidth })
    await page.screenshot({ path: info.outputPath(`${size}-columns.png`) })
    if (size === 'desktop') {
      // One tall picture of every state for visual review.
      await page.setViewportSize({ width: 2400, height: 2800 })
      await region.evaluate(element => { element.style.maxHeight = 'none' })
      await region.screenshot({ path: info.outputPath('all-states.png') })
    }
    clean(state)
  })
}

test('a read-only person sees the wording but no actions or order links they cannot use', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const state = await open(page, value => {
    value.props.requisitions.forEach(record => { record.can_reopen = false; record.can_reassign_approvers = false })
    Object.assign(value.actor, { is_superuser: false, modules: [{ code: 'procurement_requisitions' }], module_actions: { procurement_requisitions: ['read'] } })
  })
  await check(page, true)
  await expect(row(page, 'converted').getByRole('cell').nth(8).getByRole('link')).toHaveCount(0)
  clean(state)
})

test('actions open the right place and the assigned approver alone can review', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const state = await open(page, value => {
    Object.assign(value.props.requisitions[index('first approval')], { can_approve: true })
  })
  await expect(row(page, 'converted').getByRole('link', { name: 'Continue with purchase order RAD-PRJ-PUR-0101_2026' })).toHaveAttribute('href', '/procurement/orders/101')
  await expect(register(page).getByRole('button', { name: /^Review now for/ })).toHaveCount(1)
  // Filters and sorting keep working on the stored status.
  const status = page.getByRole('combobox', { name: 'Status', exact: true })
  for (const value of ['converted', 'approved']) {
    await status.selectOption(value)
    await expect(register(page).getByRole('row')).toHaveCount(REGISTER_STATES.filter(([, values]) => values.status === value).length + 1)
  }
  await register(page).getByRole('button', { name: 'PR number', exact: true }).click()
  await expect(register(page).getByRole('row').nth(1)).toContainText('RAD-PRJ-PR-0311_2026')
  await row(page, 'approved, PO number typed but not linked').getByRole('button', { name: /^Link PO for/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Link purchase order' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Close purchase order linking' }).click()
  // Creating an order still asks first; nothing is sent when the person cancels.
  await row(page, 'approved and ready').getByRole('button', { name: /^Create PO for/ }).click()
  await page.getByRole('dialog', { name: 'Confirm action' }).getByRole('button', { name: 'Cancel', exact: true }).click()
  clean(state)
  await status.selectOption('all')
  await row(page, 'first approval').getByRole('button', { name: /^Review now for/ }).click()
  await expect(page).toHaveURL(new RegExp(`/procurement/requisitions/${registerStateRecords()[index('first approval')].id}$`))
})
