import { test, expect } from '@playwright/test'
import { recommendationFormHarness } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(240000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 1040 } })

const description = page => page.getByRole('textbox', { name: 'Purchase description', exact: true })
const recommendation = page => page.getByRole('textbox', { name: 'Purchase recommendation', exact: true })
const tools = page => page.getByRole('toolbar', { name: 'Purchase description formatting', exact: true })
const tool = (page, name) => tools(page).getByRole('button', { name, exact: true })
const paper = page => page.getByRole('complementary', { name: 'Live purchase recommendation preview', exact: true }).locator('article')

async function open(page, record) {
  const state = await recommendationFormHarness(page, { edit: true, record: { attachments: [], ...record } })
  await expect(paper(page)).toBeVisible({ timeout: 150000 })
  await page.getByRole('navigation', { name: 'Recommendation steps' }).getByRole('button', { name: /Business justification/ }).click()
  await expect(description(page)).toBeVisible()
  return state
}
const writes = state => state.requests.filter(({ method, path }) => ['POST', 'PATCH', 'PUT'].includes(method) && /^\/api\/v1\/procurement\/requisitions\/(?:[^/]+\/)?$/.test(path))
const saveDraft = async (page, state) => {
  const before = writes(state).length
  await page.getByRole('button', { name: 'Save', exact: true }).first().click()
  await expect.poll(() => writes(state).length).toBeGreaterThan(before)
  return writes(state).at(-1).body
}
const rows = locator => locator.locator('tr').evaluateAll(items => items.map(row => [...row.cells].map(cell => cell.textContent.trim())))
const paste = (locator, html, text = 'fallback') => locator.evaluate((node, data) => {
  node.focus()
  const clipboardData = new DataTransfer()
  clipboardData.setData('text/html', data.html)
  clipboardData.setData('text/plain', data.text)
  node.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
}, { html, text })

test('existing plain text opens, edits and saves as the same plain text', async ({ page }) => {
  const source = 'A.1\tHAZOP\t2,500.00\n\nValve <DN50> a < b'
  const state = await open(page, { description_reason: source })
  expect(await description(page).innerText()).toContain('Valve <DN50> a < b')
  await expect(paper(page)).toContainText('Valve <DN50> a < b')
  await description(page).press('Control+End')
  await page.keyboard.type(' more')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Last line')
  const body = await saveDraft(page, state)
  // Multipart form saves always send CRLF line endings.
  expect(body.description_reason.replace(/\r\n/g, '\n')).toBe(`${source} more\nLast line`)
})

test('a formatted table is editable, previews live and saves', async ({ page }) => {
  const state = await open(page)
  await description(page).fill('')
  await description(page).click()
  await tool(page, 'Bold').click()
  await page.keyboard.type('Scope')
  await tool(page, 'Bold').click()
  await page.keyboard.press('Enter')
  await tool(page, 'Insert table').click()
  const dialog = page.getByRole('dialog', { name: 'Insert table', exact: true })
  await dialog.getByRole('spinbutton', { name: 'Table rows' }).fill('2')
  await dialog.getByRole('spinbutton', { name: 'Table columns' }).fill('2')
  await dialog.getByRole('button', { name: 'Insert table', exact: true }).click()
  const cell = text => description(page).locator('td, th').filter({ hasText: text }).first()
  for (const [from, to] of [['Heading 1', 'Item'], ['Heading 2', 'Price (USD)'], ['Cell', 'HAZOP'], ['Cell', '2,500.00']]) {
    await cell(from).click({ clickCount: 3 })
    await page.keyboard.type(to)
  }
  await expect.poll(() => rows(description(page))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00']])
  await cell('HAZOP').click()
  await tool(page, 'Add table row below').click()
  await page.keyboard.type('SIL')
  await expect.poll(() => rows(description(page))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00'], ['SIL', '']])
  await tool(page, 'Add table column to the right').click()
  await page.keyboard.type('Day')
  await expect.poll(() => rows(description(page))).toEqual([['Item', '', 'Price (USD)'], ['HAZOP', '', '2,500.00'], ['SIL', 'Day', '']])
  await tool(page, 'Delete table column').click()
  await expect.poll(() => rows(description(page))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00'], ['SIL', '']])
  await cell('SIL').click()
  await tool(page, 'Delete table row').click()
  await expect.poll(() => rows(description(page))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00']])
  await tool(page, 'Undo').click()
  await expect.poll(() => rows(description(page))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00'], ['SIL', '']])
  await expect.poll(() => rows(paper(page).locator('.pr-rich-text table'))).toEqual([['Item', 'Price (USD)'], ['HAZOP', '2,500.00'], ['SIL', '']])
  await recommendation(page).fill('Award to the recommended supplier')
  const body = await saveDraft(page, state)
  expect(body.description_reason).toMatch(/<(b|strong)>Scope/)
  expect(body.description_reason).toContain('HAZOP')
  expect(body.purchase_recommendation).toBe('Award to the recommended supplier')
})

test('a pasted Excel table keeps cells but not unsafe or oversized content', async ({ page }) => {
  const state = await open(page, { description_reason: '' })
  await paste(description(page), '<style>td{font-size:40pt}</style><table width="900"><tr><td style="font-size:40pt;font-weight:700" onclick="x()">SI</td><td>Al Ain</td></tr><tr><td>A.1</td><td>2,500.00</td></tr></table><img src="x" onerror="window.hacked=1"><a href="javascript:alert(1)">link</a>')
  await expect.poll(() => rows(description(page))).toEqual([['SI', 'Al Ain'], ['A.1', '2,500.00']])
  const body = await saveDraft(page, state)
  expect(body.description_reason).not.toMatch(/onclick|onerror|javascript|<img|font-size|width/i)
  expect(await page.evaluate(() => window.hacked)).toBeUndefined()
})

test('a table tool outside a table explains itself, and keeps merged tables unchanged', async ({ page }) => {
  await open(page, { description_reason: 'Plain', purchase_recommendation: '' })
  await description(page).click()
  await tool(page, 'Add table row below').click()
  await expect(page.getByText('Click inside a table cell first.')).toBeVisible()
  await paste(description(page), '<table><tr><td colspan="2">Merged</td></tr><tr><td>A</td><td>B</td></tr></table>')
  await description(page).locator('td').filter({ hasText: 'Merged' }).click()
  await tool(page, 'Add table row below').click()
  await expect(page.getByText(/merged cells/)).toBeVisible()
  await expect(description(page).locator('tr')).toHaveCount(2)
})
