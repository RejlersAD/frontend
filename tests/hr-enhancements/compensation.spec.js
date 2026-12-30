import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'

// Real server answers for a made-up employee (apps/payroll_engine/tests_compensation.py).
const data = JSON.parse(readFileSync(new URL('./compensation.fixture.json', import.meta.url)))
const id = data.employee.id
const person = (title) => ({ id: 'p1', employee_id: 'E1', job_title: title, department: 'Piping', status: 'active', roles: [], user: { id: 'u1', first_name: 'Sample', last_name: 'E1', email: 'e1@example.test', is_active: true } })

async function open(page, { history = data.empty, reply = {} } = {}) {
  const state = { posts: [], history, employee: data.employee, title: 'Engineer' }
  await page.route('**/api/v1/**', (route) => {
    const request = route.request(), path = new URL(request.url()).pathname
    const json = (body, status = 200) => route.fulfill({ status, json: body })
    if (path.endsWith(`/compensation/${id}/`)) {
      if (request.method() === 'GET') return json(state.history)
      const body = request.postDataJSON()
      state.posts.push(body)
      const [status, answer, after] = reply(body)
      if (after) Object.assign(state, after)
      return json(answer, status)
    }
    if (path.includes('/compensation/records/')) {
      state.posts.push({ path, ...request.postDataJSON() })
      state.history = data.after_cancel
      return json(data.cancelled)
    }
    if (path.endsWith(`/payroll-engine/employees/${id}/`)) return json(state.employee)
    if (path.endsWith('/payroll-engine/employees/')) return json({ count: 1, next: null, results: [state.employee] })
    if (/\/rbac\/users\/p1\/$/.test(path)) return json(person(state.title))
    if (/\/rbac\/users\/$/.test(path)) return json({ count: 1, next: null, results: [person(state.title)] })
    return json({ count: 0, next: null, results: [] })
  })
  await page.goto('/tests/hr-enhancements/compensation.html')
  await expect(page.getByRole('region', { name: 'Pay changes' })).toBeVisible()
  return state
}

test('a back-dated increment shows the difference by month before it is saved', async ({ page }, info) => {
  const state = await open(page, { reply: (body) => body.preview
    ? [200, data.increment_preview]
    : [201, data.increment_saved, { history: data.after_increment, employee: data.employee_after }] })
  await expect(page.getByText('No changes recorded yet')).toBeVisible()
  await page.getByRole('button', { name: 'Salary increment', exact: true }).click()
  await page.getByLabel('Effective date').fill('2026-10-15')
  await page.getByLabel('Raise every part by %').fill('10')
  await expect(page.getByLabel('New basic salary')).toHaveValue('11000.00')
  await expect(page.getByText('This increment is back-dated')).toBeVisible()
  await expect(page.getByLabel('Pay with payroll of')).toHaveValue('2026-12')
  await page.getByLabel('Reason').fill('Yearly review')
  await page.getByRole('button', { name: 'Review' }).click()
  const review = page.getByTestId('compensation-review')
  await expect(review).toContainText('December 2026 is the first payroll with the full new salary')
  await expect(review).toContainText('October 2026')
  await page.screenshot({ path: info.outputPath('increment.png'), fullPage: true })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'in effect' })).toBeVisible()
  await expect(page.getByText('AED 16,500.00').first()).toBeVisible()
  await expect(page.getByText('waits for December 2026 payroll')).toBeVisible()
  const [preview, saved] = state.posts
  expect(preview.preview).toBe(true)
  expect(saved.preview).toBeUndefined()
  expect(saved.reference).toBe(preview.reference)
  expect(saved.reference).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(saved).toMatchObject({ kind: 'increment', effective_date: '2026-10-15', payroll_month: '2026-12', paid_outside: false,
    salary: { basic: '11000.00', housing: '4400.00', transport: '1100.00', home_leave: '0.00' } })
})

test('changing a value after the review asks for a new review, and refusals are explained', async ({ page }) => {
  await open(page, { reply: (body) => Number(body.salary.basic) > 13000 ? [400, { detail: 'The increase is above the 30% limit for total or basic salary.' }] : [200, data.increment_preview] })
  await page.getByRole('button', { name: 'Salary increment', exact: true }).click()
  await page.getByLabel('New basic salary').fill('11000')
  await page.getByLabel('Reason').fill('Review')
  await page.getByRole('button', { name: 'Review' }).click()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
  await page.getByLabel('New basic salary').fill('14000')
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Review' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '30% limit' })).toBeVisible()
})

test('a scheduled promotion and a bonus', async ({ page }, info) => {
  const state = await open(page, { history: data.after_increment, reply: (body) => body.kind === 'bonus'
    ? (body.preview ? [200, data.bonus_preview] : [201, data.bonus_saved, { history: data.full }])
    : (body.preview ? [200, data.promotion_preview] : [201, data.promotion_saved, { history: data.full }]) })
  await page.getByRole('button', { name: 'Increment with promotion' }).click()
  await page.getByLabel('New position').fill('Senior Engineer')
  await page.getByLabel('New grade').fill('Senior Engineer')
  await page.getByLabel('Effective date').fill('2027-02-01')
  await page.getByLabel('New basic salary').fill('12500')
  await page.getByLabel('Reason').fill('Promoted after appraisal')
  await page.getByRole('button', { name: 'Review' }).click()
  await expect(page.getByTestId('compensation-review')).toContainText('Position: Engineer to Senior Engineer')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('The new salary starts on 1 Feb 2027')).toBeVisible()
  expect(state.posts[1]).toMatchObject({ kind: 'promotion', designation: 'Senior Engineer', payroll_month: '2027-02' })

  await page.getByRole('button', { name: 'Bonus', exact: true }).click()
  await page.getByLabel('Type').selectOption('performance')
  await page.getByLabel('Calculate as').selectOption('basic')
  await page.getByRole('spinbutton', { name: 'Basic salaries' }).fill('1.5')
  await page.getByLabel('Reason').fill('Project delivery')
  await page.getByRole('button', { name: 'Review' }).click()
  await expect(page.getByTestId('compensation-review')).toContainText('Paid with December 2026 payroll')
  await page.screenshot({ path: info.outputPath('bonus.png'), fullPage: true })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Bonus saved.')).toBeVisible()
  expect(state.posts[3]).toMatchObject({ kind: 'bonus', bonus_type: 'performance', basis: 'basic', times: '1.5', payroll_month: '2026-12' })
})

test('an entry is cancelled with a reason and stays in the history', async ({ page }, info) => {
  const state = await open(page, { history: data.full })
  await page.getByRole('region', { name: 'Pay changes' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('history.png'), fullPage: true })
  const entry = page.getByRole('listitem').filter({ hasText: 'Promotion with increment' })
  await entry.getByRole('button', { name: 'Cancel this entry' }).click()
  await entry.getByLabel('Why is this cancelled?').fill('Entered for the wrong person')
  await entry.getByRole('button', { name: 'Cancel entry' }).click()
  await expect(page.getByText('Entry cancelled. It stays in the history.')).toBeVisible()
  await expect(entry).toContainText('Entered for the wrong person')
  await expect(entry.getByRole('button', { name: 'Cancel this entry' })).toHaveCount(0)
  expect(state.posts[0]).toMatchObject({ path: `/api/v1/payroll-engine/compensation/records/${data.promotion_saved.id}/cancel/`, reason: 'Entered for the wrong person' })
})

test('people who may only read see the history without the buttons', async ({ page }) => {
  await open(page, { history: { ...data.full, can_edit: false } })
  await expect(page.getByText('Performance bonus')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bonus', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cancel this entry' })).toHaveCount(0)
})
