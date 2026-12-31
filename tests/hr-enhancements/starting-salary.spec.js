import { test, expect } from '@playwright/test'

// Same fields as payroll_engine/services/starting_salary.py; every person is made up.
const form = { can_edit: true, currency: 'AED', default_payment_mode: 'WPS', payment_modes: [{ code: 'WPS', label: 'WPS' }, { code: 'CASH', label: 'Cash' }] }
const none = { ...form, locked_reason: '', needed: true, salary: { basic: '0.00', housing: '0.00', transport: '0.00', home_leave: '0.00' }, total: '0.00', on_payroll: false, payment_mode: 'WPS', joining_date: '2026-12-28', notes: [], first_pay: { month: '2027-01', missed: ['2026-12'] } }
const record = { id: 5, user: 41, employee_name: 'Sample Joiner', employee_email: 'sample@example.test', employee_id: 'E1', position: 'Engineer', department: 'Engineering', branch: 'RAD', status: 'initiated', joining_date: '2026-12-28', initiated_date: '2026-12-20T08:00:00Z', checklist_items: [], checklist_stage_permissions: {} }
const draft = { version: 1, step: 2, data: { first_name: 'Sample', surname: 'Joiner', country: 'United Arab Emirates', mobile_phone: '+971551234567', manager_id: '9', business_unit: 'Rejlers Abu Dhabi', division: 'Engineering', business_area: 'Engineering', office: 'Abu Dhabi', job_title_uae: 'Engineer', joining_date: '2027-01-15', branch: 'RAD' } }

async function wizard(page, { allowed = true } = {}) {
  const state = { created: null }
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/starting-salary/')) return allowed ? route.fulfill({ json: form }) : route.fulfill({ status: 403, json: { detail: 'No access' } })
    if (path.endsWith('/employee_manager_options/')) return route.fulfill({ json: [{ user_id: 9, first_name: 'Sample', last_name: 'Manager', email: 'm@example.test' }] })
    if (path.endsWith('/employee_identity_preview/')) return route.fulfill({ json: { email: 'sample.joiner@rejlers.ae', available: true, duplicate_count: 0, errors: {}, duplicates: [] } })
    if (path.endsWith('/create_employee/')) {
      state.created = route.request().postData()
      return route.fulfill({ status: 201, json: { success: true, user_id: 41, onboarding_id: 5, email: 'sample.joiner@rejlers.ae', warnings: [] } })
    }
    return route.fulfill({ json: [] })
  })
  await page.addInitScript((value) => localStorage.setItem('employee-create-draft:hr-browser-test', JSON.stringify(value)), draft)
  await page.goto('/tests/hr-enhancements/harness.html')
  return state
}

test('HR enters the salary while adding an employee, and it never reaches the saved draft', async ({ page }, info) => {
  const state = await wizard(page)
  const section = page.getByRole('group', { name: 'Starting salary (monthly)' })
  await section.getByLabel('Housing allowance (AED)').fill('1000')
  await page.getByRole('button', { name: 'Review & create', exact: true }).click()
  await expect(section.getByText('Enter the basic salary')).toBeVisible()
  await section.getByLabel('Basic salary (AED)').fill('2,300')
  await expect(section.getByLabel('Monthly total')).toHaveValue('AED 3,300.00')
  await section.screenshot({ path: info.outputPath('wizard.png') })
  await page.getByRole('button', { name: 'Save draft' }).click()
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('2,300')
  await page.getByRole('button', { name: 'Review & create', exact: true }).click()
  await expect(page.getByText('AED 3,300.00')).toBeVisible()
  await page.getByRole('button', { name: 'Create employee' }).click()
  await expect(page.getByRole('heading', { name: 'Employee created' })).toBeVisible()
  expect(state.created).toContain('"basic":"2,300"')
})

test('without access to Payroll the section is hidden and nothing is sent', async ({ page }) => {
  const state = await wizard(page, { allowed: false })
  await expect(page.getByLabel('Joining date', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('Starting salary')).toHaveCount(0)
  await page.getByRole('button', { name: 'Review & create', exact: true }).click()
  await page.getByRole('button', { name: 'Create employee' }).click()
  await expect(page.getByRole('heading', { name: 'Employee created' })).toBeVisible()
  expect(state.created).not.toContain('starting_salary')
})

test('no salary is asked for Rejlers India or EDC', async ({ page }) => {
  await wizard(page)
  await expect(page.getByText('Starting salary (monthly)')).toBeVisible()
  await page.locator('#employee-branch').selectOption('RIN')
  await expect(page.getByText('Starting salary (monthly)')).toHaveCount(0)
})

async function openCase(page, answer) {
  const state = { saved: null, data: answer }
  await page.route('**/api/**', (route) => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (path.endsWith('/starting-salary/41/')) {
      if (!state.data) return route.fulfill({ status: 403, json: { detail: 'No access' } })
      if (request.method() === 'POST') {
        state.saved = request.postDataJSON()
        state.data = { ...state.data, salary: { ...none.salary, basic: '2300.00' }, total: '2300.00', on_payroll: true }
      }
      return route.fulfill({ json: state.data })
    }
    if (path.endsWith('/onboarding/5/')) return route.fulfill({ json: record })
    return route.fulfill({ json: [] })
  })
  await page.goto('/tests/hr-enhancements/lifecycle.html?tab=onboarding&record_id=5')
  await expect(page.getByRole('heading', { name: 'Case readiness' })).toBeVisible()
  return state
}

test('HR enters the salary later in the onboarding case and sees when pay starts', async ({ page }, info) => {
  const state = await openCase(page, none)
  const panel = page.getByRole('region', { name: 'Starting salary' })
  await expect(panel.getByText('will not be paid')).toBeVisible()
  await panel.getByRole('button', { name: 'Enter salary' }).click()
  await panel.getByRole('button', { name: 'Save salary' }).click()
  await expect(panel.getByText('Enter the basic salary')).toBeVisible()
  await panel.getByLabel('Basic salary (AED)').fill('2300')
  await panel.screenshot({ path: info.outputPath('edit.png') })
  await panel.getByRole('button', { name: 'Save salary' }).click()
  await expect(panel.getByText('First paid in the January 2027 payroll.')).toBeVisible()
  await expect(panel.getByText('December 2026 is already approved', { exact: false })).toBeVisible()
  expect(state.saved.basic).toBe('2300')
  await page.screenshot({ path: info.outputPath('case.png') })
})

test('the case shows no salary to people without Payroll, and no button once paid', async ({ page }) => {
  await openCase(page, null)
  await expect(page.getByText('Starting salary')).toHaveCount(0)
  await page.unrouteAll()
  await openCase(page, { ...none, can_edit: false, locked_reason: 'This person has already been paid.', total: '2300.00', on_payroll: true, salary: { ...none.salary, basic: '2300.00' } })
  await expect(page.getByText('This person has already been paid.')).toBeVisible()
  await expect(page.getByRole('button', { name: /salary/ })).toHaveCount(0)
})
