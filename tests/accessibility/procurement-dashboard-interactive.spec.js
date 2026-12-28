import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { recommendationHarness } from '../fixtures/purchase-recommendations.fixture'

test.setTimeout(180000)
const ALL = { requisitions: true, orders: true, receipts: true, suppliers: true, invoices: true }
const ORDERS = [
  ['o1', 'PO-JAN', 's1', 'Alpha Engineering Supplies and Services LLC', '2026-01', 'sent', 120000], ['o2', 'PO-FEB', 's1', 'Alpha Engineering Supplies and Services LLC', '2026-02', 'completed', 80000],
  ['o3', 'PO-FEB-B', 's2', 'Beta Trading', '2026-02', 'sent', 60000], ['o4', 'PO-DRAFT', 's2', 'Beta Trading', '2026-03', 'draft', 5000],
]
const LABELS = { draft: 'Draft', sent: 'Sent to Vendor', acknowledged: 'Acknowledged by Vendor', in_progress: 'In Progress', partially_received: 'Partially Received', completed: 'Completed', cancelled: 'Cancelled' }
const match = (query, without) => ORDERS.filter(([, , supplier, , month, status]) => (without === 'supplier' || !query.supplier || query.supplier === supplier) && (without === 'month' || !query.month || query.month === month) && (without === 'po_status' || !query.po_status || query.po_status === status))
const issued = rows => rows.filter(row => !['draft', 'cancelled'].includes(row[5])), sum = rows => rows.reduce((total, row) => total + row[6], 0)
const action = (type, record, severity, mine, groups, extra = {}) => ({ type, record, severity, mine, owner: mine ? 'You' : 'Another Approver', overdue: groups.includes('overdue'), groups: ['all', ...(mine ? ['mine'] : []), ...groups], title: `Work item for ${record} with a long descriptive title`, supplier: 'Alpha Engineering Supplies and Services LLC', due_date: groups.includes('overdue') ? '2026-09-10' : null, age_days: 5, href: `/procurement/orders/${record}`, ...extra })
const ACTIONS = [
  action('pr_approval', 'PR-MINE', 'warning', true, ['approvals'], { href: '/procurement/requisitions/pr-mine' }), action('overdue_delivery', 'PO-JAN', 'critical', false, ['deliveries', 'overdue']),
  action('draft_purchase_order', 'PO-DRAFT', 'critical', false, ['drafts']), ...[1, 2, 3].map(index => action('awaiting_approval', `PR-WAIT-${index}`, 'info', false, ['approvals'])),
]

const report = (query, access) => {
  const rows = match(query), months = match(query, 'month'), suppliers = issued(match(query, 'supplier')), statuses = match(query, 'po_status'), total = sum(suppliers)
  let cumulative = 0
  return {
    generated_at: '2026-09-15T08:00:00Z', as_of_date: '2026-09-15', definition_version: 'test', access, terminology: { test: 'Test definition.' },
    focus: { month: query.month || null, supplier: query.supplier || null, supplier_name: ORDERS.find(row => row[2] === query.supplier)?.[3] || null, po_status: query.po_status || null },
    metrics: { po_commitment_aed: { amount: String(sum(issued(rows))), conversion_complete: true }, counts: { pending_approvals: 2, draft_purchase_orders: rows.filter(row => row[5] === 'draft').length, purchase_orders: rows.length, supplier_watch: 1 }, cycle_time: { completed_order_population: 1, on_time_delivery_population: 1, on_time_delivery_percent: 100 } },
    actions: ACTIONS, action_counts: Object.fromEntries(['all', 'mine', 'overdue', 'approvals', 'drafts', 'deliveries', 'invoices'].map(key => [key, ACTIONS.filter(row => row.groups.includes(key)).length])),
    supplier_spend: [], supplier_spend_aed: { currency: 'AED', conversion_complete: true, missing_currencies: [], suppliers: [...new Set(suppliers.map(row => row[2]))].map(id => { const own = suppliers.filter(row => row[2] === id); return { supplier_id: id, supplier: own[0][3], amount: String(sum(own)), percent: Math.round(sum(own) / total * 100) } }) },
    spend_trend: { conversion_complete: true, months: Array.from({ length: 12 }, (_, index) => { const month = `2026-${String(index + 1).padStart(2, '0')}`, own = issued(months.filter(row => row[4] === month)); cumulative += sum(own); return { month, amount: String(sum(own)), cumulative_amount: String(cumulative), order_count: own.length } }) },
    purchase_order_status: { total: statuses.length, statuses: Object.entries(LABELS).map(([status, label]) => { const count = statuses.filter(row => row[5] === status).length; return { status, label, count, percent: statuses.length ? Math.round(count / statuses.length * 100) : null } }) },
    purchasing_flow: { requisitions: 3, approved_requisitions: 1, purchase_orders: rows.length, issued_purchase_orders: issued(rows).length, supplier_acknowledged_orders: 0, orders_with_accepted_receipts: 1, approval_percent: 33.3, acknowledgement_percent: 0, receipt_coverage_percent: 33.3 },
    supplier_readiness: { total: 2, complete: 1, complete_percent: 50, master_data_complete: 1, master_data_complete_percent: 50 }, supplier_watch: [{ id: 's2', supplier: 'Beta Trading', issue: 'Missing Phone', issue_count: 1, severity: 'medium', href: '/procurement/vendors?vendor=s2' }],
    recent_decisions: [{ record: 'PO-JAN', type: 'PO approved', title: 'Approved order', supplier: 'Alpha', owner: 'An Approver', decided_at: '2026-01-03T08:00:00Z', href: '/procurement/orders/o1' }], data_quality: { canonical_project_link_percent: 50, limitations: [] },
  }
}

const open = async (page, { access = ALL, path = '/procurement', recordsFail } = {}) => {
  const state = await recommendationHarness(page, { realApp: true, prepare: value => { value.actor.modules.push({ code: 'procurement' }, { code: 'procurement_vendors' }); Object.assign(value.actor.module_actions, { procurement: ['read'], procurement_vendors: ['read'] }) } })
  state.dashboard = []; state.records = []; state.recordsFail = recordsFail
  const reply = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/api/v1/projects/**', route => reply(route, { results: [] }))
  await page.route('**/api/v1/procurement/governance/**', route => {
    const url = new URL(route.request().url()), query = Object.fromEntries(url.searchParams)
    if (url.pathname.endsWith('/dashboard/')) { state.dashboard.push(query); return reply(route, report(query, access)) }
    state.records.push(query)
    if (state.recordsFail) { state.recordsFail = false; return reply(route, { detail: 'Test: list unavailable.' }, 400) }
    const requisitions = query.set.includes('requisitions')
    const rows = requisitions ? state.props.requisitions.slice(0, 2).map(row => [row.id, row.pr_number, '', 'Alpha', '2026-01', 'approved', 10]) : query.set === 'draft_orders' ? match(query).filter(row => row[5] === 'draft') : issued(match(query))
    return reply(route, { set: query.set, label: requisitions ? 'Approved requisitions' : 'Purchase orders in committed spend', count: rows.length, ids: rows.map(row => row[0]), truncated: false, focus: { month: query.month || null, supplier_name: null }, results: rows.map(row => ({ id: row[0], record: row[1], title: `Title ${row[1]}`, supplier: row[3], project: null, status: LABELS[row[5]] || 'Approved', date: `${row[4]}-10`, currency: 'AED', value: String(row[6]), href: `/procurement/orders/${row[0]}` })) })
  })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return state
}
const card = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}: .*Show records`) })
const ready = page => expect(card(page, 'Committed spend')).toHaveText('AED 260,000', { timeout: 90000 })
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const axe = async (page, part) => expect((await new AxeBuilder({ page }).include(part).analyze()).violations.filter(item => ['critical', 'serious'].includes(item.impact)).map(item => [item.id, item.nodes.map(node => node.html.slice(0, 160))])).toEqual([])

for (const [size, viewport] of [['desktop', { width: 1672, height: 941 }], ['phone', { width: 390, height: 844 }]]) {
  test(`numbers, charts and filters work together on ${size}`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    const state = await open(page)
    await ready(page)
    await page.screenshot({ path: info.outputPath(`${size}-dashboard.png`), fullPage: true })
    expect(await noSideways(page)).toBeTruthy()
    await axe(page, '.proc-overview-workspace')

    // Supplier, month and status narrow the figures together and live in the address.
    await page.getByRole('button', { name: /Alpha Engineering.*200,000/ }).click()
    await expect(card(page, 'Committed spend')).toHaveText('AED 200,000')
    await expect(page.getByRole('button', { name: /Beta Trading.*60,000/ })).toBeVisible()
    await page.getByLabel('Filter by month').selectOption('2026-02')
    await expect(card(page, 'Committed spend')).toHaveText('AED 80,000')
    expect(new URL(page.url()).search).toBe('?month=2026-02&supplier=s1')
    const filters = page.getByRole('group', { name: 'Dashboard filters' })
    await expect(filters).toContainText('Month: February 2026')
    await page.screenshot({ path: info.outputPath(`${size}-filtered.png`), fullPage: true })
    expect(await noSideways(page)).toBeTruthy()

    // A number opens exactly its own list, with the same filters.
    await card(page, 'Committed spend').click()
    const panel = page.getByRole('dialog', { name: 'Purchase orders in committed spend' })
    await expect(panel.getByRole('listitem')).toHaveCount(1)
    await expect(panel).toContainText('PO-FEB')
    expect(state.records.at(-1)).toMatchObject({ set: 'issued_orders', month: '2026-02', supplier: 's1' })
    await axe(page, '.proc-quick')
    await page.screenshot({ path: info.outputPath(`${size}-quick-look.png`) })
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(card(page, 'Committed spend')).toBeFocused()

    // Refresh and Back keep the view; clearing restores it.
    await page.reload()
    await expect(card(page, 'Committed spend')).toHaveText('AED 80,000', { timeout: 60000 })
    await page.getByRole('button', { name: 'Remove Month filter: February 2026' }).click()
    await expect(card(page, 'Committed spend')).toHaveText('AED 200,000')
    await page.goBack()
    await expect(card(page, 'Committed spend')).toHaveText('AED 80,000')
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await ready(page)
    await page.getByRole('button', { name: /^Draft\s*1/ }).click()
    await expect(card(page, 'Purchase orders')).toContainText('1')
    await expect(filters).toContainText('Requisition figures are not affected by PO status.')
    expect(state.pageErrors).toEqual([])
  })
}

test('a chart bar filters by its month and a second click clears it', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await open(page)
  await ready(page)
  const bar = () => page.locator('.proc-overview-chart .recharts-bar-rectangle path').first()
  await bar().click()
  await expect(card(page, 'Committed spend')).toHaveText('AED 120,000')
  expect(new URL(page.url()).search).toBe('?month=2026-01')
  await expect(page.locator('.proc-overview-chart .recharts-bar-rectangle path')).toHaveCount(2)
  await bar().click()
  await ready(page)
})

test('needs action tabs show the right work', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await open(page)
  const trigger = page.getByRole('button', { name: 'Needs action 6' })
  const panel = page.getByRole('dialog', { name: 'Needs action' })
  await expect(panel).toBeHidden()
  await trigger.click()
  await expect(panel.getByRole('button', { name: 'Review suppliers' })).toBeVisible()
  await expect(panel.getByRole('listitem')).toHaveCount(5, { timeout: 120000 })
  await panel.getByRole('button', { name: 'Show all 6' }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(6)
  for (const [tab, count, text] of [['Mine 1', 1, 'Approve requisition'], ['Overdue 1', 1, '5 days overdue'], ['Approvals 4', 4, 'Waiting for approval'], ['Draft POs 1', 1, 'Complete draft PO']]) {
    await panel.getByRole('button', { name: tab, exact: true }).click()
    await expect(panel.getByRole('listitem')).toHaveCount(count)
    await expect(panel).toContainText(text)
  }
  await expect(panel.getByRole('button', { name: /Invoices/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(trigger).toBeFocused()
})

for (const [size, viewport] of [['wide', { width: 1920, height: 947 }], ['laptop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 640 }]]) {
  test(`nothing scrolls sideways and the popup fits the ${size} screen`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    await open(page)
    await ready(page)
    const sideways = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.proc-overview-table-scroll, .proc-overview-flow, .proc-action-dialog[open], .proc-action-dialog[open] .proc-needs-list')].filter(node => node.scrollWidth > node.clientWidth).map(node => `${node.className || node.tagName} ${node.scrollWidth}>${node.clientWidth}`))
    expect(await sideways()).toEqual([])
    await page.screenshot({ path: info.outputPath(`${size}-page.png`), fullPage: true })
    await page.locator('.proc-overview-table-grid').screenshot({ path: info.outputPath(`${size}-tables.png`) })
    await page.locator('.proc-overview-flow-panel').screenshot({ path: info.outputPath(`${size}-flow.png`) })

    await page.getByRole('button', { name: 'Needs action 6' }).click()
    const panel = page.getByRole('dialog', { name: 'Needs action' })
    await panel.getByRole('button', { name: 'Show all 6' }).click()
    await expect(panel.getByRole('listitem')).toHaveCount(6)
    expect(await sideways()).toEqual([])
    const fit = await panel.evaluate(node => { const list = node.querySelector('.proc-needs-list'); return { popup: node.scrollHeight <= node.clientHeight, height: node.getBoundingClientRect().height, listScrolls: list.scrollHeight > list.clientHeight } })
    expect(fit).toEqual({ popup: true, height: viewport.height, listScrolls: size === 'phone' })
    await panel.getByRole('listitem').last().getByRole('link').scrollIntoViewIfNeeded()
    await expect(panel.getByRole('listitem').last().getByRole('link')).toBeInViewport()
    await expect(panel.getByRole('button', { name: 'Close needs action' })).toBeInViewport()
    await expect(panel.getByRole('button', { name: 'Review suppliers' })).toBeInViewport()
    await axe(page, '.proc-action-dialog')
    await page.screenshot({ path: info.outputPath(`${size}-popup.png`) })
  })
}

test('a person without register access sees figures but no way into the records', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await open(page, { access: { requisitions: false, orders: false, receipts: false, suppliers: false, invoices: false } })
  await expect(page.locator('.proc-overview-signal-copy').first()).toContainText('AED 260,000', { timeout: 120000 })
  await expect(page.getByRole('button', { name: /Show records/ })).toHaveCount(0)
  const main = page.locator('.proc-overview-workspace')
  await expect(main.getByRole('link', { name: 'Open in register' })).toHaveCount(0)
  await expect(main.getByRole('button', { name: /Review/ })).toHaveCount(0)
  await main.getByRole('button', { name: 'Needs action 6' }).click()
  await expect(main.getByRole('button', { name: 'Review suppliers' })).toHaveCount(0)
  await expect(main.getByRole('link', { name: /^(Open PO-JAN|Review Beta)/ })).toHaveCount(1) // their own action list only
})

test('a register opened from the dashboard lists only those records and recovers from a failure', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const state = await open(page)
  await ready(page)
  await card(page, 'Approved').click()
  await page.getByRole('link', { name: 'Open in the full register' }).click()
  const rows = page.getByRole('region', { name: 'Recommendation register table' }).getByRole('row')
  await expect(page.getByText('From the Dashboard: Approved requisitions')).toBeVisible({ timeout: 120000 })
  await expect(rows).toHaveCount(3)
  await page.getByRole('button', { name: 'Show all records' }).click()
  await expect(rows).toHaveCount(state.props.requisitions.length + 1)
  expect(new URL(page.url()).search).toBe('')
  state.recordsFail = true
  await page.goBack()
  await expect(page.getByRole('alert').filter({ hasText: 'Showing all records.' })).toContainText('Test: list unavailable.')
  await page.goBack()
  await ready(page)
  state.recordsFail = true
  await card(page, 'Committed spend').click()
  const panel = page.getByRole('dialog')
  await expect(panel.getByRole('alert')).toContainText('Test: list unavailable.')
  await panel.getByRole('button', { name: 'Try again' }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(3)
})
