import { test, expect } from '@playwright/test'

const employee = { user_id: 42, employee_id: 'EX42', employee_number: 'EX42', employee_name: 'Example Employee', first_name: 'Example', last_name: 'Employee', employee_email: 'example@example.test', email: 'example@example.test', position: 'Engineer', department: 'Piping', reporting_manager: 'Example Manager', branch: 'RAD' }

async function open(page, response) {
  const calls = []
  // Like the server for staff without HR access: everything except their own exit is refused.
  await page.route('**/api/v1/**', route => {
    const request = route.request(), path = new URL(request.url()).pathname
    calls.push(`${request.method()} ${path}`)
    if (path.endsWith('/offboarding/my-exit/')) return route.fulfill(response)
    if (path.endsWith('/onboarding/offboarding/') && request.method() === 'POST') { calls.body = request.postDataJSON(); return route.fulfill({ status: 201, json: { id: 7 } }) }
    return route.fulfill({ status: 403, json: { detail: 'You do not have read permission for this module.' } })
  })
  await page.goto('/tests/hr-enhancements/own-exit.html')
  return calls
}

test('an ordinary employee submits their own exit', async ({ page }, testInfo) => {
  const calls = await open(page, { json: { employee, active: null } })
  await expect(page.getByText('Employee ID: EX42')).toBeVisible()
  await expect(page.getByText('HR Final Approver')).toHaveCount(0)
  await expect(page.getByText('Add Project Assignment')).toHaveCount(0)
  await page.locator('select').filter({ hasText: 'Resignation' }).selectOption('resignation')
  const day = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)
  await page.locator('input[type=date]').fill(day)
  await page.screenshot({ path: testInfo.outputPath('own-exit.png') })
  await page.getByRole('button', { name: 'Initiate Offboarding' }).click()
  await expect(page.getByText('Exit submitted')).toBeVisible()
  expect(calls.body).toMatchObject({ user: 42, position: 'Engineer', exit_reason: 'resignation', last_working_day: day, hr_approver: null })
  expect(calls.filter(call => call.includes('active_employees') || call.includes('active-employees'))).toEqual([])
})

test('an open exit cannot be submitted twice, and a missing profile is explained', async ({ page }) => {
  await open(page, { json: { employee, active: { id: 7, user_id: 42, employee_email: employee.email, status: 'initiated', last_working_day: '2027-01-29' } } })
  await expect(page.getByText('Offboarding already initiated')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Initiate Offboarding' })).toBeDisabled()
  await page.unrouteAll()
  await open(page, { status: 403, json: { detail: 'Your Employee Master profile is required before initiating an exit process.' } })
  await expect(page.getByText('Your Employee Master profile is required')).toBeVisible()
})
