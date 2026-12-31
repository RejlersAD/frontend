import { test, expect } from '@playwright/test'

const login = { id: 'p1', employee_id: 'E1', job_title: 'Engineer', department: 'Piping', status: 'active', employment_status: 'active', roles: [], user: { id: 'u1', first_name: 'Working', last_name: 'Sample', email: 'e1@example.test', is_active: true } }
const master = (n, first, extra) => ({ id: `m${n}`, user_id: null, first_name: first, last_name: 'Sample', full_name: `${first} Sample`, employee_number: `M${n}`, department: 'Civil', designation: 'Technician', employment_status: 'active', on_payroll: true, email: '', ...extra })
const summary = [master(1, 'Paid'), master(2, 'Unpaid', { on_payroll: false }), master(3, 'Gone', { employment_status: 'exited' }), master(4, 'Working', { user_id: 'u1' })]

test('payroll staff without a login are listed once and marked', async ({ page }, info) => {
  const profileReads = []
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.includes('no-login-')) profileReads.push(path)
    if (path.endsWith('/workforce-summary/')) return route.fulfill({ json: { count: summary.length, results: summary } })
    if (path.endsWith('/rbac/users/p1/')) return route.fulfill({ json: login })
    if (/\/rbac\/users\/$/.test(path)) return route.fulfill({ json: { count: 1, next: null, results: [login] } })
    return route.fulfill({ json: { count: 0, next: null, results: [] } })
  })
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/tests/hr-enhancements/compensation.html')
  await page.getByRole('button', { name: 'Close employee profile' }).click()
  await expect(page.getByRole('heading', { name: 'Employee directory (2)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Workforce overview' }).getByRole('button', { name: /Active employees/ })).toContainText('2')
  const row = page.getByRole('row', { name: /Paid Sample/ })
  await expect(row).toContainText('No login')
  await row.click()
  await page.getByRole('button', { name: 'Open full profile' }).click()
  await expect(page.getByText('Paid Sample has no RADAI login')).toBeVisible()
  await page.screenshot({ path: info.outputPath('no-login.png') })
  expect(profileReads).toEqual([])
})
