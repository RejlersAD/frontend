import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { recommendationHarness } from '../fixtures/purchase-recommendations.fixture'

test.setTimeout(180000)
const ALL = { requisitions: true, orders: true, receipts: true, suppliers: true, invoices: true }
const ORDERS = [
  ['o1', 'PO-JAN', 's1', 'Alpha Engineering Supplies and Services LLC', '2026-01', 'sent', 120000], ['o2', 'PO-FEB', 's1', 'Alpha Engineering Supplies and Services LLC', '2026-02', 'completed', 80000],
  ['o3', 'PO-FEB-B', 's2', 'Beta Trading', '2026-02', 'sent', 60000], ['o4', 'PO-DRAFT', 's2', 'Beta Trading', '2026-03', 'draft', 5000],
]
// s1 has a score and an expired certificate; s2 has none.
const ICV = { s1: 42.5 }, inBand = (supplier, band) => band === 'none' ? ICV[supplier] == null : band === '25-50' && ICV[supplier] != null
const poDate = row => `${row[4]}-10`
const LABELS = { draft: 'Draft', sent: 'Sent to Vendor', acknowledged: 'Acknowledged by Vendor', in_progress: 'In Progress', partially_received: 'Partially Received', completed: 'Completed', cancelled: 'Cancelled' }
const match = (query, without) => ORDERS.filter(([, , supplier, , month, status]) => (without === 'month' || !query.day || query.day === `${month}-10`) && (!query.icv || inBand(supplier, query.icv)) && (without === 'supplier' || !query.supplier || query.supplier === supplier) && (without === 'month' || !query.month || query.month === month) && (without === 'po_status' || !query.po_status || query.po_status === status))
const issued = rows => rows.filter(row => !['draft', 'cancelled'].includes(row[5])), sum = rows => rows.reduce((total, row) => total + row[6], 0)
const action = (type, record, severity, mine, groups, extra = {}) => ({ type, record, severity, mine, owner: mine ? 'You' : 'Another Approver', overdue: groups.includes('overdue'), groups: ['all', ...(mine ? ['mine'] : []), ...groups], title: `Work item for ${record} with a long descriptive title`, supplier: 'Alpha Engineering Supplies and Services LLC', due_date: groups.includes('overdue') ? '2026-09-10' : null, age_days: 5, href: `/procurement/orders/${record}`, ...extra })
const ACTIONS = [
  action('pr_approval', 'PR-MINE', 'warning', true, ['approvals'], { href: '/procurement/requisitions/pr-mine' }), action('overdue_delivery', 'PO-JAN', 'critical', false, ['deliveries', 'overdue']),
  action('draft_purchase_order', 'PO-DRAFT', 'critical', false, ['drafts']), ...[1, 2, 3].map(index => action('awaiting_approval', `PR-WAIT-${index}`, 'info', false, ['approvals'])),
]

// Cycle and budget as the server returns them: one late, one on time, one not measurable.
const CYCLES = { o1: 15, o2: 8 }, BUDGETS = { o1: 150000, o2: 100000 }
const orderAnalysis = (rows, access) => {
  const total = sum(rows), measured = rows.filter(row => CYCLES[row[0]] != null), within = measured.filter(row => CYCLES[row[0]] <= 10).length
  const compared = rows.filter(row => BUDGETS[row[0]]), budget = compared.reduce((value, row) => value + BUDGETS[row[0]], 0), saving = budget - sum(compared)
  const savings = { budget: String(budget), amount: compared.length ? String(saving) : null, percent: budget ? Math.round(saving / budget * 1000) / 10 : null, comparable_orders: compared.length }
  const compliance = { target_days: 10, target_percent: 90, measured_orders: measured.length, within_target: within, exceeded_target: measured.length - within, unmeasured_orders: rows.length - measured.length, percent: measured.length ? within / measured.length * 100 : null, meets_target: false }
  return {
    order_count: rows.length, amount: String(total), savings, compliance,
    icv: { average: rows.some(row => ICV[row[2]]) ? 42.5 : null, scored_orders: rows.filter(row => ICV[row[2]]).length },
    projects: projectValues(rows), services: serviceValues(rows),
    months: rows.length ? [{ month: '2026-01', order_count: rows.length, amount: String(total), savings, compliance }] : [],
    orders: access.orders ? rows.map(row => ({ id: row[0], record: row[1], title: `Title ${row[1]}`, project: PROJECTS[row[2]][1], supplier: row[3], status: LABELS[row[5]], po_date: `${row[4]}-10`, requisition: null, value: String(row[6]), budget: BUDGETS[row[0]] ? String(BUDGETS[row[0]]) : null, saving: BUDGETS[row[0]] ? String(BUDGETS[row[0]] - row[6]) : null, requisition_approved_on: null, issued_on: null, cycle_days: CYCLES[row[0]] ?? null, within_target: CYCLES[row[0]] == null ? null : CYCLES[row[0]] <= 10, icv_percent: ICV[row[2]] ? '42.50' : null, icv_expiry: ICV[row[2]] ? '2020-01-01' : null, icv_status: ICV[row[2]] ? 'Expired' : 'Not recorded', href: `/procurement/orders/${row[0]}` })) : [],
    suppliers: access.suppliers && rows.length ? supplierValues(rows) : [],
  }
}

const PROJECTS = { s1: ['p1', 'RAD', 'Project RAD'], s2: ['p2', 'RIN', 'Project RIN'] }
const projectValues = rows => Object.entries(PROJECTS).map(([supplier, [id, code, name]]) => [rows.filter(row => row[2] === supplier), id, code, name]).filter(([own]) => own.length)
  .map(([own, id, code, name]) => ({ project_id: id, project: code, name, order_count: own.length, amount: String(sum(own)), percent: sum(own) / sum(rows) * 100 }))
const grouped = (rows, id, name) => [...new Set(rows.map(id))].map(key => rows.filter(row => id(row) === key)).map(own => ({ ...name(own[0]), order_count: own.length, amount: String(sum(own)), percent: sum(own) / sum(rows) * 100 })).sort((a, b) => b.amount - a.amount)
const supplierValues = rows => grouped(rows, row => row[2], row => ({ supplier_id: row[2], supplier: row[3] }))
const SERVICES = { o1: 'Annual renewal of the 3D modelling software, single network licence, for all project teams in Abu Dhabi and offshore', o2: 'Laser scan' }
const serviceValues = rows => grouped(rows, row => SERVICES[row[0]] || '', row => ({ service_id: SERVICES[row[0]]?.toLowerCase() || null, service: SERVICES[row[0]] || 'No product or service recorded' }))
const issuedPeriods = (rows, query) => {
  const day = query.day || '2026-09-15', month = query.month || day.slice(0, 7)
  let running = 0
  const group = (key, buckets) => buckets.map(([bucket, own]) => { running += sum(own); return { [key]: bucket, amount: String(sum(own)), order_count: own.length, cumulative_amount: String(running) } })
  const days = group('day', [...new Set(rows.map(poDate))].sort().map(day => [day, rows.filter(row => poDate(row) === day)]))
  running = 0
  const each = values => ({ day: values(rows.filter(row => poDate(row) === day)), month: values(rows.filter(row => row[4] === month)), year: values(rows) })
  return { current: { day, month, year: '2026' }, projects: each(projectValues), suppliers: each(supplierValues), services: each(serviceValues), days, years: group('year', [['2025', rows.slice(0, 1)], ['2026', rows]]) }
}

const report = (query, access) => {
  const rows = match(query), months = match(query, 'month'), suppliers = issued(match(query, 'supplier')), statuses = match(query, 'po_status'), total = sum(suppliers)
  let cumulative = 0
  return {
    generated_at: '2026-09-15T08:00:00Z', as_of_date: '2026-09-15', definition_version: 'test', access, terminology: { test: 'Test definition.' },
    issued_periods: issuedPeriods(issued(months), query),
    focus: { month: query.month || null, day: query.day || null, icv: query.icv || null, supplier: query.supplier || null, supplier_name: ORDERS.find(row => row[2] === query.supplier)?.[3] || null, po_status: query.po_status || null },
    metrics: { po_commitment_aed: { amount: String(sum(issued(rows))), conversion_complete: true }, counts: { pending_approvals: 2, draft_purchase_orders: rows.filter(row => row[5] === 'draft').length, purchase_orders: rows.length, supplier_watch: 1 }, cycle_time: { completed_order_population: 1, on_time_delivery_population: 1, on_time_delivery_percent: 100 } },
    actions: ACTIONS, action_counts: Object.fromEntries(['all', 'mine', 'overdue', 'approvals', 'drafts', 'deliveries', 'invoices'].map(key => [key, ACTIONS.filter(row => row.groups.includes(key)).length])),
    supplier_spend: [], supplier_spend_aed: { currency: 'AED', conversion_complete: true, missing_currencies: [], suppliers: [...new Set(suppliers.map(row => row[2]))].map(id => { const own = suppliers.filter(row => row[2] === id); return { supplier_id: id, supplier: own[0][3], amount: String(sum(own)), percent: Math.round(sum(own) / total * 100) } }) },
    spend_trend: { conversion_complete: true, months: Array.from({ length: 12 }, (_, index) => { const month = `2026-${String(index + 1).padStart(2, '0')}`, own = issued(months.filter(row => row[4] === month)); cumulative += sum(own); return { month, amount: String(sum(own)), cumulative_amount: String(cumulative), order_count: own.length } }) },
    purchase_order_status: { total: statuses.length, statuses: Object.entries(LABELS).map(([status, label]) => { const count = statuses.filter(row => row[5] === status).length; return { status, label, count, percent: statuses.length ? Math.round(count / statuses.length * 100) : null } }) },
    purchasing_flow: { requisitions: 3, approved_requisitions: 1, purchase_orders: rows.length, issued_purchase_orders: issued(rows).length, supplier_acknowledged_orders: 0, orders_with_accepted_receipts: 1, approval_percent: 33.3, acknowledgement_percent: 0, receipt_coverage_percent: 33.3 },
    order_analysis: orderAnalysis(issued(rows), access),
    supplier_readiness: { total: 2, complete: 1, complete_percent: 50, master_data_complete: 1, master_data_complete_percent: 50 }, supplier_watch: [{ id: 's2', supplier: 'Beta Trading', issue: 'Missing Phone', issue_count: 1, severity: 'medium', href: '/procurement/vendors?vendor=s2' }],
    recent_decisions: [{ record: 'PO-JAN', type: 'PO approved', title: 'Approved order', supplier: 'Alpha', owner: 'An Approver', decided_at: '2026-01-03T08:00:00Z', href: '/procurement/orders/o1' }], data_quality: { canonical_project_link_percent: 50, limitations: [] },
  }
}

const open = async (page, { access = ALL, path = '/procurement', recordsFail } = {}) => {
  const state = await recommendationHarness(page, { realApp: true, prepare: value => { value.actor.modules.push({ code: 'procurement' }, { code: 'procurement_vendors' }); Object.assign(value.actor.module_actions, { procurement: ['read'], procurement_vendors: ['read'] }) } })
  state.dashboard = []; state.records = []; state.recordsFail = recordsFail
  const reply = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/api/v1/projects/**', route => reply(route, { results: [{ id: 'p1', code: 'RAD', name: 'Project RAD' }] }))
  await page.route('**/api/v1/procurement/governance/**', route => {
    const url = new URL(route.request().url()), query = Object.fromEntries(url.searchParams)
    if (url.pathname.endsWith('/dashboard/')) {
      state.dashboard.push(query)
      if (route.request().headers()['x-radai-background']) state.background = (state.background || 0) + 1
      if (state.dashboardStatus) return reply(route, { detail: 'Test: report unavailable.' }, state.dashboardStatus)
      return reply(route, report(query, access))
    }
    state.records.push(query)
    if (state.recordsFail) { state.recordsFail = false; return reply(route, { detail: 'Test: list unavailable.' }, 400) }
    const requisitions = query.set.includes('requisitions')
    const rows = requisitions ? state.props.requisitions.slice(0, 2).map(row => [row.id, row.pr_number, '', 'Alpha', '2026-01', 'approved', 10]) : query.set === 'draft_orders' ? match(query).filter(row => row[5] === 'draft') : issued(match(query))
    return reply(route, { set: query.set, label: requisitions ? 'Approved requisitions' : 'Purchase orders in committed spend', count: rows.length, ids: rows.map(row => row[0]), truncated: false, focus: { month: query.month || null, supplier_name: null }, results: rows.map(row => ({ id: row[0], record: row[1], title: `Title ${row[1]}`, supplier: row[3], project: null, status: LABELS[row[5]] || 'Approved', date: `${row[4]}-10`, currency: 'AED', value: String(row[6]), href: `/procurement/orders/${row[0]}` })) })
  })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return state
}
const spent = page => page.getByRole('region', { name: 'Key figures' }).locator('strong').first()
const supplierList = page => page.getByRole('button', { name: 'View all suppliers' })
const ready = page => expect(spent(page)).toHaveText('AED 260,000', { timeout: 90000 })
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const axe = async (page, part) => expect((await new AxeBuilder({ page }).include(part).analyze()).violations.filter(item => ['critical', 'serious'].includes(item.impact)).map(item => [item.id, item.nodes.map(node => node.html.slice(0, 160))])).toEqual([])

for (const [size, viewport] of [['desktop', { width: 1672, height: 941 }], ['phone', { width: 390, height: 844 }]]) {
  test(`numbers, charts and filters work together on ${size}`, async ({ page }, info) => {
    await page.setViewportSize(viewport)
    const state = await open(page)
    await ready(page)
    await page.screenshot({ path: info.outputPath(`${size}-dashboard.png`), fullPage: true })
    await expect(page.getByRole('region', { name: 'Supplier Status', exact: true })).toBeVisible()
    for (const name of ['Key procurement signals', 'Action required', 'Purchasing flow', 'Purchase order status', 'Recent purchasing decisions', 'Spend overview', 'Spend by supplier']) await expect(page.getByRole('region', { name, exact: true })).toHaveCount(0)
    expect(await noSideways(page)).toBeTruthy()
    await axe(page, '.proc-overview-workspace')

    // ICV score, month and status narrow the figures together and live in the address.
    await page.getByLabel('ICV score').selectOption('25-50')
    await expect(spent(page)).toHaveText('AED 200,000')
    await page.getByLabel('Filter by month').selectOption('2026-02')
    await expect(spent(page)).toHaveText('AED 80,000')
    expect(new URL(page.url()).search).toBe('?month=2026-02&icv=25-50')
    const filters = page.getByRole('group', { name: 'Dashboard filters' })
    await expect(filters).toContainText('Month: February 2026')
    await expect(filters).toContainText('ICV score: 25% up to 50%')
    await page.screenshot({ path: info.outputPath(`${size}-filtered.png`), fullPage: true })
    expect(await noSideways(page)).toBeTruthy()

    // The supplier list opens, with the same filters.
    await supplierList(page).click()
    const panel = page.getByRole('dialog', { name: 'Suppliers in this report' })
    await expect(panel.getByRole('listitem')).toHaveCount(1)
    await expect(panel).toContainText('PO-FEB')
    expect(state.records.at(-1)).toMatchObject({ set: 'suppliers', month: '2026-02', icv: '25-50' })
    await axe(page, '.proc-quick')
    await page.screenshot({ path: info.outputPath(`${size}-quick-look.png`) })
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(supplierList(page)).toBeFocused()

    // Refresh and Back keep the view; clearing restores it.
    await page.reload()
    await expect(spent(page)).toHaveText('AED 80,000', { timeout: 60000 })
    await page.getByRole('button', { name: 'Month: February 2026. Remove filter' }).click()
    await expect(spent(page)).toHaveText('AED 200,000')
    await page.goBack()
    await expect(spent(page)).toHaveText('AED 80,000')
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await ready(page)
    // Saved links with an order status still open, and the filter can be seen and cleared.
    await page.goto('/procurement?supplier=s1&po_status=draft', { waitUntil: 'domcontentloaded' })
    await expect(filters).toContainText('PO status: Draft', { timeout: 60000 })
    await expect(filters).toContainText('Supplier: Alpha Engineering')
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
  await expect(spent(page)).toHaveText('AED 120,000')
  expect(new URL(page.url()).search).toBe('?month=2026-01')
  await expect(page.locator('.proc-overview-chart .recharts-bar-rectangle path')).toHaveCount(2)
  await bar().click()
  await ready(page)
})

test('issued orders can be counted and filtered by day, month, year and ICV score', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 1200 })
  const state = await open(page)
  await ready(page)
  const overview = page.getByRole('region', { name: 'PO Overview' })
  const bars = overview.locator('.recharts-bar-rectangle path')
  await expect(overview).toContainText('42.5%')
  await expect(overview).toContainText('2 of 3 POs with a score')
  await expect(page.getByRole('region', { name: 'Purchase order table' })).toContainText('42.5% expired')

  // A day filters the page.
  await overview.getByRole('button', { name: 'Daily' }).click()
  await overview.getByLabel('Filter by day').fill('2026-02-10')
  await expect(spent(page)).toHaveText('AED 140,000')
  expect(new URL(page.url()).search).toBe('?day=2026-02-10')
  await page.getByRole('button', { name: 'Day: 10 February 2026. Remove filter' }).click()
  await ready(page)
  await bars.first().click()
  await expect(spent(page)).toHaveText('AED 140,000')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await ready(page)

  // A year sets the period; an ICV range narrows everything.
  await overview.getByRole('button', { name: 'Yearly' }).click()
  await overview.getByLabel('Filter by year').selectOption('2025')
  await expect.poll(() => state.dashboard.at(-1)).toMatchObject({ period_start: '2025-01-01', period_end: '2025-12-31' })
  await page.getByLabel('ICV score').selectOption('none')
  await expect(spent(page)).toHaveText('AED 60,000')
  await expect(overview).toContainText('0 of 1 PO with a score')
  await overview.getByLabel('PO Overview figure').selectOption('order_count')
  await expect(overview).toContainText('Number of POs by year')
  await axe(page, '.proc-overview-workspace')
  expect(state.pageErrors).toEqual([])
})

test('PO value by project can be narrowed to projects and to a day, month or year', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 1000 })
  const state = await open(page)
  await ready(page)
  const card = page.getByRole('region', { name: 'PO value by project' }), names = card.locator('.proc-kpi-projects li')
  await expect(names).toHaveText([/RAD.*200,000/, /RIN.*60,000/])
  const requests = state.dashboard.length

  await card.getByRole('button', { name: 'Showing: All projects' }).click()
  await page.getByRole('checkbox', { name: /RIN/ }).check()
  await axe(page, '.proc-picker')
  await page.screenshot({ path: info.outputPath('project-picker.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await noSideways(page)).toBeTruthy()
  await page.screenshot({ path: info.outputPath('project-picker-phone.png') })
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.keyboard.press('Escape')
  await expect(card.getByRole('button', { name: 'Showing: RIN' })).toBeFocused()
  await expect(names).toHaveText([/RIN.*60,000/])
  await expect(card).toContainText('showing 1 of 2 projects')

  await card.getByLabel('Show values for').selectOption('month')
  await expect(card).toContainText('No purchase orders have been issued in September 2026 for the chosen projects.')
  await card.getByLabel('Show values for').selectOption('day')
  await expect(card).toContainText('issued on 15 September 2026')
  await card.getByLabel('Show values for').selectOption('year')
  await expect(names).toHaveCount(1)
  // Only this section changed: the totals stay and nothing was asked of the server.
  await expect(spent(page)).toHaveText('AED 260,000')
  expect(state.dashboard.length).toBe(requests)

  // It also follows the page filters.
  await card.getByLabel('Show values for').selectOption('month')
  await page.getByLabel('Filter by month').selectOption('2026-02')
  await expect(card).toContainText('February 2026')
  await expect(names).toHaveText([/RIN.*60,000/])
  await card.getByRole('button', { name: 'Showing: RIN' }).click()
  await page.getByRole('button', { name: 'Show all projects' }).click()
  await expect(names).toHaveText([/RAD.*80,000/, /RIN.*60,000/])
  expect(state.pageErrors).toEqual([])
})

test('PO value can be listed by supplier and by service', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  const state = await open(page)
  await ready(page)
  const kinds = page.getByRole('group', { name: 'Show PO value by' }), names = page.locator('.proc-kpi-projects li')
  const requests = state.dashboard.length

  await kinds.getByRole('button', { name: 'Service' }).click()
  const service = page.getByRole('region', { name: 'PO value by service' })
  await expect(names).toHaveText([/Annual renewal.*120,000/, /Laser scan.*80,000/, /No product or service recorded.*60,000/])
  await expect(service.getByRole('listitem').getByRole('button')).toHaveCount(0)
  await axe(page, '.proc-overview-workspace')
  await page.screenshot({ path: info.outputPath('by-service.png'), fullPage: true })
  await service.getByRole('button', { name: 'Showing: All services' }).click()
  await page.getByRole('checkbox', { name: 'Laser scan' }).check()
  await page.keyboard.press('Escape')
  await expect(names).toHaveText([/Laser scan/])
  await expect(service).toContainText('showing 1 of 3 services')

  // Each list keeps its own choice, and the period applies to all three.
  await service.getByLabel('Show values for').selectOption('year')
  await kinds.getByRole('button', { name: 'Supplier' }).click()
  const supplier = page.getByRole('region', { name: 'PO value by supplier' })
  await expect(names).toHaveText([/Alpha.*200,000/, /Beta.*60,000/])
  await expect(supplier).toContainText('Year 2026')
  await page.screenshot({ path: info.outputPath('by-supplier.png'), fullPage: true })
  expect(state.dashboard.length).toBe(requests)

  // A supplier filters the page, as a project does.
  await supplier.getByRole('button', { name: 'Filter by supplier Beta Trading' }).click()
  await expect(spent(page)).toHaveText('AED 60,000')
  await expect(page.getByRole('button', { name: 'Supplier: Beta Trading. Remove filter' })).toBeVisible()
  await kinds.getByRole('button', { name: 'Service' }).click()
  await expect(names).toHaveText([/No product or service recorded/])
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await noSideways(page)).toBeTruthy()
  expect(state.pageErrors).toEqual([])
})

test('needs action tabs show the right work', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await open(page)
  const trigger = page.getByRole('button', { name: 'Needs action 6' })
  const panel = page.getByRole('dialog', { name: 'Needs action' })
  await expect(panel).toBeHidden()
  await trigger.click()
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

test('the management overview follows the department sample', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const state = await open(page)
  await ready(page)
  await expect(page.getByRole('heading', { name: 'Procurement Intelligence' })).toBeVisible()
  const region = name => page.getByRole('region', { name, exact: true })
  for (const text of ['AED 260,000', 'AED 50,000', '20%', '2 of 3 POs can be compared with a budget']) await expect(region('Key figures')).toContainText(text)
  // Taken off the page at the department's request.
  const main = page.locator('.proc-overview-workspace')
  for (const text of ['POs issued', 'PO compliance', 'PO acknowledgement', 'Receipt coverage']) await expect(main.getByText(text)).toHaveCount(0)
  await expect(region('Procurement controls')).toContainText('Supplier master completeness')
  for (const name of ['Alerts', 'Recommended reports', 'Actions']) await expect(region(name)).toHaveCount(0)

  const names = region('Purchase order table').getByRole('rowheader')
  await expect(names).toHaveText(['PO-JAN', 'PO-FEB', 'PO-FEB-B'])
  await page.getByLabel('Sort purchase orders').selectOption('po_date')
  await expect(names).toHaveText(['PO-FEB', 'PO-FEB-B', 'PO-JAN'])

  // The table follows the page filters.
  await page.getByLabel('Filter by month').selectOption('2026-01')
  await expect(names).toHaveText(['PO-JAN'])

  await region('PO value by project').getByRole('button', { name: 'Filter by project RAD' }).click()
  await expect(page.getByRole('combobox', { name: 'Project', exact: true })).toHaveValue('p1')
  await expect.poll(() => state.dashboard.at(-1)).toMatchObject({ scope: 'project', project: 'p1' })
  await page.getByRole('combobox', { name: 'Period', exact: true }).selectOption('all')
  await expect.poll(() => state.dashboard.at(-1).period_start).toBeUndefined()
  await page.getByRole('combobox', { name: 'Project', exact: true }).selectOption('')
  await expect.poll(() => state.dashboard.at(-1).scope).toBe('portfolio')
  expect(state.pageErrors).toEqual([])
})

test('a person without register access sees figures but no way into the records', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await open(page, { access: { requisitions: false, orders: false, receipts: false, suppliers: false, invoices: false } })
  await expect(spent(page)).toHaveText('AED 260,000', { timeout: 120000 })
  await expect(supplierList(page)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Show PO value by' })).toHaveCount(0)
  const main = page.locator('.proc-overview-workspace')
  await expect(main.getByRole('link', { name: 'Open in register' })).toHaveCount(0)
  await expect(main.getByRole('button', { name: /Review/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'PO analysis and reporting' })).toContainText('totals but not the individual purchase orders')
  await main.getByRole('button', { name: 'Needs action 6' }).click()
  await expect(main.getByRole('link', { name: /^(Open PO-JAN|Review Beta)/ })).toHaveCount(1) // their own action list only
})

test('a register opened from the dashboard lists only those records and recovers from a failure', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const state = await open(page)
  await ready(page)
  await page.goto('/procurement/requisitions?dashboard=approved_requisitions', { waitUntil: 'domcontentloaded' })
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
  await supplierList(page).click()
  const panel = page.getByRole('dialog')
  await expect(panel.getByRole('alert')).toContainText('Test: list unavailable.')
  await panel.getByRole('button', { name: 'Try again' }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(3)
})

test('the figures refresh themselves without disturbing the page', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.clock.install()
  const state = await open(page)
  await ready(page)
  const names = page.getByRole('region', { name: 'Purchase order table' }).getByRole('rowheader')
  await page.getByLabel('Sort purchase orders').selectOption('po_date')

  // A new order appears by itself, and the chosen sort stays.
  ORDERS.push(['o5', 'PO-NEW', 's2', 'Beta Trading', '2026-03', 'sent', 40000])
  try {
    await page.clock.runFor(61000)
    await expect(spent(page)).toHaveText('AED 300,000')
    await expect(names).toHaveCount(4)
    await expect(page.getByLabel('Sort purchase orders')).toHaveValue('po_date')
    expect(state.background).toBe(1) // not counted as user activity
  } finally { ORDERS.pop() }

  // A failed background update keeps the last good figures and says so.
  state.dashboardStatus = 503
  await page.clock.runFor(61000)
  await expect(page.getByText(/Could not update. Showing/)).toBeVisible()
  await expect(spent(page)).toHaveText('AED 300,000')
  await expect(page.locator('.proc-overview-error')).toHaveCount(0)

  // Figures go when access ends.
  state.dashboardStatus = 403
  await page.clock.runFor(61000)
  await expect(page.locator('.proc-overview-error')).toBeVisible()
  await expect(spent(page)).toHaveText('—')
  state.dashboardStatus = 0
  await page.getByRole('button', { name: 'Try again' }).click()
  await ready(page)
})

test('cards line up at every screen size', async ({ page }, info) => {
  await open(page)
  for (const width of [1920, 1672, 1440, 1280, 1100, 820, 390]) {
    await page.setViewportSize({ width, height: width < 800 ? 2400 : 1500 })
    await ready(page)
    await page.screenshot({ path: info.outputPath(`w${width}.png`), fullPage: true })
    const { spans, uneven, order } = await page.evaluate(() => {
      const box = node => { const { left, right, top, height } = node.getBoundingClientRect(); return { left: Math.round(left), right: Math.round(right), top: Math.round(top), height: Math.round(height) } }
      const rows = [...document.querySelectorAll('.proc-overview-filters, .proc-kpi-cards, .proc-overview-content > section, .proc-overview-content > .proc-kpi-card, .proc-layout-row')].map(box)
      const pairs = [...document.querySelectorAll('.proc-layout-row')].map(row => [...row.children].map(box))
      return {
        spans: [...new Set(rows.map(row => `${row.left}-${row.right}`))],
        uneven: pairs.filter(([a, b]) => a.top === b.top && a.height !== b.height).length,
        order: [...document.querySelectorAll('.proc-overview-content [aria-label]')].map(node => node.getAttribute('aria-label')).filter(name => ['Key figures', 'PO Overview', 'PO value by project', 'PO analysis and reporting', 'Supplier Status', 'Procurement controls'].includes(name)),
      }
    })
    expect(spans, `${width}px`).toHaveLength(1)
    expect(uneven, `${width}px`).toBe(0)
    expect(order).toEqual(['Key figures', 'PO Overview', 'PO value by project', 'PO analysis and reporting', 'Supplier Status', 'Procurement controls'])
    expect(await noSideways(page), `${width}px`).toBeTruthy()
  }
})
