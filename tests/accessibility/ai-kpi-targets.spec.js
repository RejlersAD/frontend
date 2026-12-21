// KPI targets on the real AI Champion page. All data is made up and every API call is intercepted.
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import ExcelJS from 'exceljs'
import { recommendationHarness } from '../fixtures/purchase-recommendations.fixture'

const URL_PATH = '/admin/ai-champion?tab=measurements'
const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']
const trend = values => MONTHS.map((month, i) => ({ month, partial: i === 5, value: values[i], numerator: null, denominator: null }))
const reply = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
const person = (n, extra) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, name: `Sample Person ${String(n).padStart(2, '0')}`, department: n % 2 ? 'Delivery, Process' : 'Finance', ...extra })

const adoption = { scope: 'All organizations', window: { start: '2026-11-16T00:00:00Z', end: '2026-12-16T10:00:00Z' }, generated_at: '2026-12-16T10:00:00Z', radai: { users: 0, activities: 0, modules: 0 },
  totals: {}, applications: [], daily: [], providers: [], models: [], contributions: { results: [], count: 0, limit: 2000 }, leaderboard: { count: 0, results: [], limit: 100, weights: {} },
  recognition: { current_period: { year: 2026, month: 12 }, candidates: [], latest_podium: [], history: [] }, quality: { flags: [] } }
const award = { scope: 'All organizations', can_publish: true, period_published: false, period: { closed: false }, award: null, history: [], profile_photos: {}, profile_photo_profile_ids: {},
  methodology: { version: 'x', eligibility: 'Sample rule.', description: 'Sample text.', limitations: 'Sample limits.', weights: { activity: 60, active_days: 40 } },
  candidates: [1, 2, 3].map(n => ({ user_id: n, user: { id: n, name: `Sample Person ${n}`, email: `sample${n}@example.test` }, score: 90 - n, requests: 40, activity_count: 40, successful_requests: 38, success_rate: 95, active_days: 12, modules: 4, breakdown: { activity: 50, active_days: 30 } })) }
const measurements = { window: {}, count: 0, page: 1, totals: { ai_workflows: 0, completed_ai_workflows: 0, active_users: 0, derived_sessions: 0, sdk_calls: 0, successful_sdk_calls: 0, stalled_workflows: 0 },
  coverage: [], latest_snapshot: null, snapshot_stale: true, results: [], methodology: { version: 'x' } }
const FUTURE = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']
const outlook = (start, change, extra = {}) => ({ state: 'ready', months_used: 4, months_needed: 3, start_month: '2026-12', start, monthly_change: change, needed_per_month: 2, reach_month: '2027-02',
  months: FUTURE.map((month, i) => ({ month, value: Math.min(100, start + change * (i + 1)), low: Math.min(100, start + (change - 1) * (i + 1)), high: Math.min(100, start + (change + 2) * (i + 1)) })), ...extra })
const noOutlook = { state: 'not_enough', months_used: 0, months_needed: 3, start_month: '2026-12', start: null, monthly_change: null, needed_per_month: null, needed_people: null, reach_month: null, months: [] }
const full = () => ({ ai_available: true, forecast: { active: outlook(62, 4, { needed_people: 5 }), trained: outlook(75, 5, { needed_people: 16, reach_month: '2027-05' }), target_date: '2027-06-30',
    released: { ...outlook(3.1, 0.6, { reach_month: '2027-03', needed_per_month: 0.3 }), start_month: '2026-11', months: MONTHS.slice(5).concat(FUTURE.slice(0, 5)).map((month, i) => ({ month, value: Math.round((3.1 + 0.6 * (i + 1)) * 10) / 10, low: 3.1, high: 8 })) } },
  generated_at: '2026-12-16T10:20:00Z', scope: 'All organizations', department: 'all', active_days: 30,
  active_users: { state: 'recorded', value: 62, numerator: 248, denominator: 400, target: 70, target_count: 280, gap_count: 32, trend: trend([null, 46, 52, 55, 58, 62]) },
  released_hours: { state: 'recorded', value: 3.1, month: '2026-11', numerator: 1240, denominator: 40000, target: 5, target_hours: 2000, gap_hours: 760, records: 86, fte: 7.8, fte_target: 25, fte_hours: 160,
    estimate_month: '2026-11', estimated_hours: 410, estimated_records: 12, pending_records: 3, delivery_staff: 300, headcount_fte: 15, latest_worked_month: '2026-11', trend: trend([0.4, 0.9, 1.5, 2.1, 3.1, null]) },
  trained: { state: 'recorded', value: 75, numerator: 300, denominator: 400, target: 100, gap_count: 100, deadline: '2027-06-30', needed_per_month: 16, pace: 'on_pace', trend: trend([20, 32, 45, 56, 66, 75]) },
  engineering: { efficiency: { state: 'recorded', value: 78, month: '2026-11', numerator: 31200, denominator: 40000 }, cost_per_hour: { state: 'no_records', value: null, month: null }, capacity: {} } })
const empty = () => { const data = full(); const blank = trend([null, null, null, null, null, null])
  data.released_hours = { ...data.released_hours, state: 'no_records', value: null, month: null, numerator: null, denominator: null, target_hours: null, gap_hours: null, records: 0, fte: null, estimate_month: '2026-12', estimated_hours: 0, estimated_records: 0, pending_records: 0, trend: blank }
  data.trained = { ...data.trained, state: 'no_records', value: null, numerator: 0, gap_count: 400, pace: null, trend: blank }
  data.forecast = { ...data.forecast, released: noOutlook, trained: noOutlook }
  data.engineering.efficiency = { state: 'no_records', value: null, month: null }
  return data }

async function open(page, { data = full(), theme = 'light', size, fast, delay = 0 } = {}) {
  if (size) await page.setViewportSize(size)
  const shell = await recommendationHarness(page, { realApp: true })
  const state = { shell, data, status: 200, calls: [], records: [], writes: [] }
  await page.clock.setFixedTime(new Date('2026-12-16T10:20:00Z'))
  await page.route('**/api/v1/rbac/ai-champion/**', async route => {
    const request = route.request(); const url = new URL(request.url()); const path = url.pathname.split('/ai-champion/')[1]; const query = Object.fromEntries(url.searchParams)
    if (request.method() !== 'GET' && !path.startsWith('track/')) { state.writes.push({ method: request.method(), path, body: request.postDataJSON() }); if (path === 'kpis/ask/') return state.ai ? reply(route, state.ai) : reply(route, { detail: 'The AI service is not available now.' }, 503); return reply(route, { recorded: 1 }, 201) }
    if (path === 'adoption-dashboard/') return reply(route, state.findings ? { ...adoption, quality: { flags: state.findings } } : adoption)
    if (path === 'monthly-award/') return reply(route, award)
    if (path === 'measurements/') return reply(route, measurements)
    if (path === 'outcomes/') return reply(route, { count: 0, page: 1, results: [], totals: { approved: 0, pending: 0 }, modules: [] })
    if (path === 'kpis/') { state.calls.push(query); if (delay) await new Promise(done => setTimeout(done, delay)); return reply(route, state.status === 200 ? state.data : { detail: 'No' }, state.status) }
    if (path === 'kpis/records/') { state.records.push(query); return reply(route, records(query)) }
    return reply(route, { success: true })
  })
  // Registered after the harness clock, so the 60 second refresh runs every 1.5 seconds here.
  if (fast) await page.addInitScript(() => { const real = window.setInterval.bind(window); window.setInterval = (fn, ms, ...rest) => real(fn, ms === 60000 ? 1500 : ms, ...rest) })
  if (theme === 'dark') await page.addInitScript(() => localStorage.setItem('radai_theme', 'dark'))
  await page.goto(URL_PATH, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'My KPI targets' })).toBeVisible({ timeout: 60000 })
  await expect(card(page, 'Monthly active users')).toBeVisible()
  // Known separate fault: the saved theme is not applied after a reload.
  await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), theme === 'dark')
  return state
}
function records({ kind, state, page = '1' }) {
  const count = { active: { yes: 248, no: 152 }[state] || 400, trained: { yes: 300, no: 100 }[state] || 400, released: state === 'estimated' ? 12 : 86, worked: 40 }[kind]
  const rows = Array.from({ length: 10 }, (_, i) => (Number(page) - 1) * 10 + i + 1)
  return { kind, count, page: Number(page), page_size: 10, ...(kind === 'released' ? { total_hours: 1240 } : kind === 'worked' ? { total_hours: 40000 } : {}), results: rows.map(n => ({
    active: () => person(n, n === 3 ? { active: false, last_active: null } : { active: n !== 2, last_active: n === 2 ? '2026-09-03' : '2026-12-15' }),
    trained: () => person(n, { training: state === 'no' ? null : { id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`, completed_on: '2026-11-20', evidence: 'Attendance sheet', recorded_by: 'Sample Admin' } }),
    released: () => ({ id: String(n), title: `Sample line list check ${n}`, module: 'Sample tool', submitted_on: '2026-11-12', before_minutes: 960, after_minutes: 300, saved_minutes: 660, evidence_url: 'https://example.test/e', approved_by: 'Sample Admin' }),
    worked: () => ({ id: String(n), name: `Sample Person ${n}`, worked: 150, invoiced: 120 }),
  })[kind]()) }
}
const card = (page, name) => page.getByRole('region', { name, exact: true })
const overflow = page => page.evaluate(() => { const root = document.querySelector('.kt-kpis'); const right = root.getBoundingClientRect().right + 1
  return [...root.querySelectorAll('*')].filter(n => n.getBoundingClientRect().width && n.getBoundingClientRect().right > right && !n.closest('dialog')).map(n => n.className?.baseVal ?? n.className) })
const picture = async (page, name, size) => { await page.setViewportSize({ width: size.width, height: 3200 }); await page.locator('.kt-kpis').screenshot({ path: `test-results-ai-kpi/${name}.png` }); await page.setViewportSize(size) }
const clean = state => expect(state.shell.pageErrors).toEqual([])
const accessible = async page => { const result = await new AxeBuilder({ page }).include('.kt-kpis').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze(); expect(result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]) }

for (const [name, size] of [['desktop', { width: 1440, height: 1000 }], ['laptop', { width: 1180, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  for (const theme of ['light', 'dark']) {
    test(`${name} ${theme}: values, empty states and record list fit and are readable`, async ({ page }) => {
      const state = await open(page, { theme, size })
      const active = card(page, 'Monthly active users')
      for (const text of ['62%', '248 of 400 staff', '280 staff', '32 staff', '+4 points', 'Below target']) await expect(active).toContainText(text)
      for (const text of ['3.1%', '1,240 of 40,000 hours, Nov 2026', '760 h', '7.8 FTE', '410 h', 'equals 15 FTE, not 25']) await expect(card(page, 'Delivery hours released')).toContainText(text)
      for (const text of ['75%', '100 staff', '30 Jun 2027', 'On pace', 'about 16 more']) await expect(card(page, 'Staff trained')).toContainText(text)
      await expect(page.getByText('16 Dec 2026, 14:20:00, Dubai time')).toContainText('Staff means people with an active RADAI account.')
      expect(await overflow(page)).toEqual([])
      await accessible(page)
      await picture(page, `${name}-${theme}`, size)
      await active.getByRole('button', { name: 'View 400 staff' }).click()
      await expect(page.getByRole('dialog').getByText('400 records')).toBeVisible()
      await expect(page.getByRole('dialog').getByText('Not recorded', { exact: true })).toBeVisible()
      await accessible(page)
      await page.screenshot({ path: `test-results-ai-kpi/${name}-${theme}-records.png` })
      clean(state)
    })
  }
}

test('first day shows honest empty states and opens the recording steps', async ({ page }) => {
  const state = await open(page, { data: empty() })
  await expect(card(page, 'Delivery hours released')).toContainText('No time-saving evidence has been approved')
  await expect(card(page, 'Staff trained')).toContainText('No training completions recorded')
  await expect(card(page, 'Staff trained').locator('.kt-big')).toHaveCount(0)
  await expect(page.getByText('None are recorded, so nothing is estimated.')).toBeVisible()
  await picture(page, 'desktop-first-day', { width: 1440, height: 1000 })
  await card(page, 'Delivery hours released').getByRole('button', { name: 'Record time saved' }).click()
  await expect(page).toHaveURL(/tab=outcomes/)
  await expect(page.getByRole('button', { name: 'Record outcome' })).toBeEnabled()
  await expect(page.getByRole('navigation', { name: 'AI dashboard sections' }).locator('[aria-current=page]')).toHaveText('Workflow measurements')
  await page.getByRole('button', { name: 'Back to KPI targets' }).click()
  await expect(card(page, 'Staff trained')).toBeVisible()
  clean(state)
})

test('hours without a worked-hours report show no percentage', async ({ page }) => {
  const data = full(); Object.assign(data.released_hours, { state: 'no_worked_hours', value: null, denominator: null, target_hours: null, gap_hours: null, month: '2026-12' })
  await open(page, { data })
  await expect(card(page, 'Delivery hours released')).toContainText('Upload the ValueFrame report for December 2026')
  await expect(card(page, 'Delivery hours released').locator('.kt-big')).toHaveText('1,240 h confirmed in December 2026')
})

test('figures refresh on their own and a failed refresh keeps the last ones', async ({ page }) => {
  const state = await open(page, { fast: true })
  state.data = { ...full(), active_users: { ...full().active_users, value: 63, numerator: 252, gap_count: 28 } }
  await expect(card(page, 'Monthly active users')).toContainText('252 of 400 staff')
  state.status = 500
  await expect(page.getByRole('alert').filter({ hasText: 'could not be refreshed' })).toContainText('from the last update')
  await expect(card(page, 'Monthly active users')).toContainText('252 of 400 staff')
  state.status = 200
  await expect(page.getByText('could not be refreshed')).toHaveCount(0)
})

test('each figure opens its own records; department, search and pages are sent', async ({ page }) => {
  const state = await open(page)
  await page.getByLabel('KPI department').selectOption('delivery')
  await expect.poll(() => state.calls.at(-1).department).toBe('delivery')
  const opened = async (name, expected) => { const button = page.getByRole('button', { name, exact: true }); await button.click(); await expect(page.getByRole('dialog')).toBeVisible(); await expect.poll(() => state.records.at(-1)).toMatchObject(expected)
    await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(button).toBeFocused() }
  await opened('248 active', { kind: 'active', state: 'yes', department: 'delivery' })
  await opened('View 86 confirmed', { kind: 'released', month: '2026-11' })
  await opened('12 estimated', { kind: 'released', state: 'estimated', month: '2026-11' })
  await opened('3 to approve', { kind: 'released', state: 'pending' })
  await opened('View 300 trained', { kind: 'trained', state: 'yes' })
  await opened('View hours', { kind: 'worked', month: '2026-11' })
  await page.getByRole('button', { name: 'View 400 staff' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Sample Person 11')).toBeVisible()
  await page.getByLabel('Search records').fill('finance')
  await expect.poll(() => state.records.at(-1)).toMatchObject({ search: 'finance', page: '1' })
  clean(state)
})

test('training is recorded for selected people and can be removed with a reason', async ({ page }) => {
  const state = await open(page)
  await page.getByRole('button', { name: '100 still to train' }).click()
  const dialog = page.getByRole('dialog'); const save = dialog.getByRole('button', { name: 'Record training' })
  await expect(save).toBeDisabled()
  await dialog.getByRole('checkbox', { name: 'Sample Person 01' }).check()
  await dialog.getByRole('button', { name: 'Next', exact: true }).click()
  await dialog.getByRole('checkbox', { name: 'Sample Person 12' }).check()
  await expect(dialog.getByRole('heading', { name: 'Record training for 2 selected' })).toBeVisible()
  await dialog.getByLabel('Evidence').fill('Attendance sheet')
  const before = state.calls.length
  await save.click()
  await expect(dialog.getByText('Training recorded for 2 people.')).toBeVisible()
  expect(state.writes[0]).toMatchObject({ method: 'POST', path: 'training/', body: { completed_on: '2026-12-16', evidence: 'Attendance sheet' } })
  expect(state.writes[0].body.employees).toHaveLength(2)
  await expect.poll(() => state.calls.length).toBeGreaterThan(before)
  await dialog.getByLabel('Show records').selectOption('yes')
  await dialog.getByRole('button', { name: 'Remove', exact: true }).first().click()
  await dialog.getByLabel('Reason').fill('Wrong person')
  await dialog.getByRole('button', { name: 'Remove completion' }).click()
  await expect(dialog.getByText('Completion removed for Sample Person 01.')).toBeVisible()
  expect(state.writes[1]).toMatchObject({ method: 'PATCH', body: { reason: 'Wrong person' } })
  clean(state)
})

for (const [name, size] of [['desktop', { width: 1440, height: 1000 }], ['phone', { width: 390, height: 844 }]]) {
  for (const theme of ['light', 'dark']) {
    test(`${name} ${theme}: the KPI styles leave the Knowledge base window solid and readable`, async ({ page }) => {
      const state = await open(page, { theme, size })
      await page.getByRole('button', { name: 'Knowledge base', exact: true }).click()
      const help = page.getByRole('dialog', { name: 'AI Adoption knowledge base' })
      await expect(help.getByRole('heading', { name: 'How to use this view' })).toBeVisible()
      await page.screenshot({ path: `test-results-ai-kpi/${name}-${theme}-knowledge.png` })
      const background = await help.evaluate(node => [node, node.querySelector('.ak-shell')].map(n => getComputedStyle(n).backgroundColor))
      expect(background.some(colour => /^rgb\(/.test(colour)), background.join(' ')).toBe(true)
      // Text must stay readable on the button under the mouse as well.
      for (const button of ['Overview', 'Open Workflow measurements']) {
        await help.getByRole('button', { name: button, exact: true }).hover()
        await page.waitForTimeout(400)
        const result = await new AxeBuilder({ page }).include('.ak-dialog').withRules(['color-contrast']).analyze()
        expect(result.violations.flatMap(v => v.nodes.map(n => n.target.join(' '))), button).toEqual([])
      }
      await help.getByRole('button', { name: 'Close knowledge base' }).click()
      await expect(help).toBeHidden()
      clean(state)
    })
  }
}

async function report(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download report' }).click()])
  const path = `test-results-ai-kpi/${file.suggestedFilename()}`
  await file.saveAs(path)
  const book = new ExcelJS.Workbook(); await book.xlsx.readFile(path)
  const rows = name => book.getWorksheet(name).getSheetValues().filter(Boolean).map(row => row.slice(1))
  return { name: file.suggestedFilename(), summary: rows('KPI summary'), trend: rows('Last six months') }
}

test('the downloaded report holds the figures on screen and no staff names', async ({ page }) => {
  const state = await open(page)
  const file = await report(page)
  expect(file.name).toBe('RADAI-KPI-report-2026-12-16.xlsx')
  const row = name => file.summary.find(r => r[0] === name)
  expect(file.summary[1][0]).toBe('Data as of 16 Dec 2026, 14:20:00, Dubai time')
  expect(row('Monthly active users').slice(1, 6)).toEqual([0.62, 0.7, '32 staff', 'Below target', 'Last 30 days'])
  expect(row('Delivery hours released').slice(1, 6)).toEqual([0.031, 0.05, '760 h', 'Below target', 'November 2026'])
  expect(row('Capacity released (FTE)').slice(1, 4)).toEqual([7.8, 25, '17.2 FTE'])
  expect(row('Staff trained').slice(1, 6)).toEqual([0.75, 1, '100 staff', 'On pace', 'Deadline 30 Jun 2027'])
  expect(row('Engineering efficiency')[1]).toBe(0.78)
  expect(file.trend[1]).toEqual(['July 2026', 'Not recorded', 0.004, 0.2])
  expect(file.trend).toHaveLength(7)
  expect(JSON.stringify(file)).not.toContain('Sample Person')
  clean(state)
})

test('the downloaded report says Not recorded instead of zero', async ({ page }) => {
  await open(page, { data: { ...empty(), department: 'delivery' } })
  const file = await report(page)
  expect(file.name).toBe('RADAI-KPI-report-delivery-2026-12-16.xlsx')
  for (const name of ['Delivery hours released', 'Capacity released (FTE)', 'Staff trained']) expect(file.summary.find(r => r[0] === name)[1]).toBe('Not recorded')
})

test('forecast and plan follow the chosen KPI and chart type', async ({ page }) => {
  const state = await open(page)
  const panel = page.getByRole('region', { name: 'Trend and forecast' })
  await expect(panel).toContainText('Target in February 2027')
  await expect(panel).toContainText('about 86% in June 2027, between 80% and 98%')
  await expect(panel).toContainText('Each month: 5 more staff')
  // The suggested plan meets the date; a slower one does not.
  await expect(panel).toContainText('In time for 30 Jun 2027')
  await panel.getByRole('slider').fill('4')
  await expect(panel).toContainText('Target in August 2027')
  await expect(panel).toContainText('Later than 30 Jun 2027')
  await panel.getByText('Chart values').click()
  await expect(panel.getByRole('row', { name: /Jan 2027/ })).toContainText('65% to 68%')
  await panel.getByLabel('Chart type').selectOption('bar')
  await expect(panel.locator('.recharts-bar-rectangle path')).toHaveCount(5)
  await panel.getByRole('button', { name: 'Hours released' }).click()
  await expect(panel).toContainText('Increase each month: 0.3 percentage points')
  await expect(panel).toContainText('Target in March 2027')
  expect(await overflow(page)).toEqual([])
  clean(state)
})

test('without records there is no forecast, but a plan can be tested', async ({ page }) => {
  const state = await open(page, { data: empty() })
  const panel = page.getByRole('region', { name: 'Trend and forecast' })
  await panel.getByRole('button', { name: 'Staff trained' }).click()
  await expect(panel).toContainText('Not enough records')
  await expect(panel).toContainText('The plan starts from zero because nothing is recorded yet.')
  await expect(panel.locator('.kt-legend')).not.toContainText('Forecast')
  clean(state)
})

const ANSWER = { question: 'x', summary: 'You are at 62% of active users and need 32 more staff.', points: ['Active use grew from 58% to 62%.'], actions: ['Invite the 152 staff who are not active.'], unverified: [152], figures_at: '2026-12-16T10:20:00Z' }
for (const [name, size, theme] of [['desktop', { width: 1440, height: 1000 }, 'light'], ['phone', { width: 390, height: 844 }, 'dark']]) {
  test(`${name} ${theme}: the AI answer is labelled, checked and readable`, async ({ page }) => {
    const state = await open(page, { size, theme })
    state.ai = ANSWER
    const panel = page.getByRole('region', { name: 'Ask RADAI AI' })
    await panel.getByRole('button', { name: 'Explain my KPIs in simple words' }).click()
    await expect(panel).toContainText('need 32 more staff')
    await expect(panel).toContainText('Check these numbers: 152')
    await expect(panel).toContainText('Written by AI from the figures at 16 Dec 2026')
    expect(state.writes[0]).toEqual({ method: 'POST', path: 'kpis/ask/', body: { question: 'Explain my KPIs in simple words', department: 'all' } })
    await accessible(page)
    expect(await overflow(page)).toEqual([])
    await picture(page, `${name}-${theme}-ai`, size)
  })
}

test('an AI failure or missing setup is stated plainly', async ({ page }) => {
  const state = await open(page)
  await page.getByLabel('Your KPI question').fill('Where am I behind?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'The AI service is not available now.' })).toBeVisible()
  await expect(page.locator('.kt-answer')).toHaveCount(0)
  state.data = { ...full(), ai_available: false }
  await page.getByRole('button', { name: 'Refresh KPIs' }).click()
  await expect(page.getByText('The AI service is not set up')).toBeVisible()
})

test('only the agreed sections are in the menu and old links still open the page', async ({ page }) => {
  test.setTimeout(300000)
  const state = await open(page)
  const menu = page.getByRole('navigation', { name: 'AI dashboard sections' })
  await expect(menu.getByRole('button')).toHaveText(['Overview', 'Workflow measurements', 'AI Champion'])
  await page.getByRole('button', { name: 'Knowledge base', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Knowledge base topics' }).getByRole('button')).toHaveText(['Overview', 'Time saved', 'Workflow measurements', 'AI Champion'])
  await page.getByRole('button', { name: 'Close knowledge base' }).click()
  await menu.getByRole('button', { name: 'Overview' }).click()
  await expect(page.locator('.ad-kpi').first()).toBeVisible()
  await expect(page.locator('.ai-adoption-workspace')).not.toContainText(/Productivity outcomes|Workforce adoption|Use cases|Enablement|methodology|data health/i)
  await page.screenshot({ path: 'test-results-ai-kpi/overview.png' })
  await page.locator('button.ad-kpi', { hasText: 'RADAI users' }).click()
  await expect(card(page, 'Monthly active users')).toBeVisible()
  clean(state)
  for (const old of ['workforce', 'contributions', 'adoption', 'champion', 'quality', 'administration']) {
    await page.goto(`/admin/ai-champion?tab=${old}`, { waitUntil: 'domcontentloaded' })
    await expect(menu.locator('[aria-current=page]')).toHaveText('Overview', { timeout: 60000 })
  }
})

test('the recorded costs link still opens its own view', async ({ page }) => {
  const state = await open(page)
  await page.goto('/admin/ai-champion?tab=costs', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Recorded AI costs' })).toBeVisible({ timeout: 60000 })
  clean(state)
})

for (const [name, size] of [['desktop', { width: 1440, height: 1400 }], ['wide', { width: 1920, height: 1400 }], ['laptop', { width: 1180, height: 1400 }], ['phone', { width: 390, height: 1400 }]]) {
  test(`${name}: every tab lines up on the same edges`, async ({ page }) => {
    const state = await open(page, { size })
    const menu = page.getByRole('navigation', { name: 'AI dashboard sections' })
    for (const [tab, ready] of [['Workflow measurements', 'My KPI targets'], ['Overview', 'Live user activity'], ['AI Champion', 'AI Champion of the Month']]) {
      await menu.getByRole('button', { name: tab }).click()
      await expect(page.getByRole('heading', { name: ready, exact: true })).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: `test-results-ai-kpi/align-${name}-${tab.split(' ')[0].toLowerCase()}.png` })
      const boxes = await page.evaluate(() => { const box = n => { const r = n.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) } }
        return { blocks: [...document.querySelectorAll('.ai-adoption-workspace > *')].map(box), tabs: [...document.querySelectorAll('.ad-tabs button')].map(box), charts: [...document.querySelectorAll('.kt-card > .kt-trend')].map(box), actions: [...document.querySelectorAll('.kt-card > .kt-actions')].map(box), header: box(document.querySelector('.ad-header > div')), buttons: box(document.querySelector('.ad-header-actions')) } })
      expect(new Set(boxes.blocks.map(b => b.left)).size).toBe(1)
      expect(new Set(boxes.blocks.map(b => b.right)).size).toBe(1)
      expect(boxes.blocks.slice(1).map((b, i) => b.top - boxes.blocks[i].bottom).filter(gap => Math.abs(gap - 16) > 1 && Math.abs(gap - 24) > 1)).toEqual([])
      boxes.tabs.slice(1).forEach((b, i) => expect(b.left).toBeGreaterThanOrEqual(boxes.tabs[i].right))
      if (size.width > 1000) expect(boxes.buttons.top).toBeLessThan(boxes.header.bottom)
      if (size.width > 1250 && boxes.charts.length) { expect(new Set(boxes.charts.map(b => b.top)).size).toBe(1); expect(new Set(boxes.actions.map(b => b.top)).size).toBe(1) }
    }
    clean(state)
  })
}

test('reporting findings open under the menu', async ({ page }) => {
  const state = await open(page)
  await expect(page.getByRole('button', { name: /reporting finding/ })).toHaveCount(0)
  state.findings = [{ code: 'x', title: 'Sample finding', detail: 'Sample detail.' }]
  await page.getByRole('navigation', { name: 'AI dashboard sections' }).getByRole('button', { name: 'Overview' }).click()
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await page.getByRole('button', { name: 'View 1 reporting finding' }).click()
  await expect(page.getByRole('region', { name: 'Reporting findings' })).toContainText('Sample detail.')
  await page.getByRole('button', { name: 'Hide 1 reporting finding' }).click()
  await expect(page.getByRole('region', { name: 'Reporting findings' })).toHaveCount(0)
})

test('an answer slower than the refresh still arrives', async ({ page }) => {
  // 5 seconds is more than three refreshes here. Each refresh used to cancel the request, so the figures never came.
  const state = await open(page, { fast: true, delay: 5000 })
  await expect(card(page, 'Monthly active users')).toContainText('62%')
  expect(state.calls.length).toBeLessThanOrEqual(2)
})
