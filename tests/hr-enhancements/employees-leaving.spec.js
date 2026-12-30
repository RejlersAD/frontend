import { test, expect } from '@playwright/test'

const day = (offset) => { const d = new Date(); return `${new Date(d.getFullYear(), d.getMonth() + offset, 15, 12).toISOString().slice(0, 10)}` }
const person = (n, first, status, employment_status, last) => ({ id: `p${n}`, employee_id: `E${n}`, job_title: 'Engineer', department: 'Piping', status, employment_status,
  resignation_date: last, exit_date: last, roles: [], user: { id: `u${n}`, first_name: first, last_name: 'Sample', email: `e${n}@example.test`, is_active: status === 'active' } })
const staff = [person(1, 'Working', 'active', 'active', null), person(2, 'Later', 'active', 'notice_period', day(2)),
  person(3, 'Both', 'active', 'notice_period', day(0)), person(4, 'Gone', 'inactive', 'exited', day(0))]

test('On notice and Resigned are one metric that keeps the two apart', async ({ page }, info) => {
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const one = staff.find((p) => path.endsWith(`/rbac/users/${p.id}/`))
    if (one) return route.fulfill({ json: one })
    if (/\/rbac\/users\/$/.test(path)) return route.fulfill({ json: { count: staff.length, next: null, results: staff } })
    return route.fulfill({ json: { count: 0, next: null, results: [] } })
  })
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/tests/hr-enhancements/compensation.html')
  await page.getByRole('button', { name: 'Close employee profile' }).click()
  const overview = page.getByRole('region', { name: 'Workforce overview' })
  await expect(overview.getByRole('button')).toHaveCount(5)
  const tile = overview.getByRole('button', { name: /Notice & resigned/ })
  await expect(tile).toContainText('3')
  await expect(tile).toContainText('2 on notice · 1 left')
  await tile.click()
  await expect(page.getByRole('heading', { name: 'Employee directory (3)' })).toBeVisible()
  await expect(page.getByRole('row', { name: /Both Sample/ })).toContainText('On notice · last day')
  await expect(page.getByRole('row', { name: /Gone Sample/ })).toContainText('Left · last day')
  await expect(page.getByRole('row', { name: /Working Sample/ })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('leaving.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('leaving-phone.png') })
})
