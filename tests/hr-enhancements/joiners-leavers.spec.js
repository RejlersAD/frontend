import { test, expect } from '@playwright/test'

// Same fields as services/joiners_leavers.py review(); every person is made up.
const base = { kind: 'part-month', calculation: '10 of 21 working days × AED 2,100.00', notes: [], problem: '', sent_amount: null, preselect: true, state: 'unsent' }
const rows = [
  { ...base, employee_no: 'E1', employee_name: 'Sample Joiner', reason: 'Joined on 15 Jan 2027', amount: '1000.00' },
  { ...base, employee_no: 'E2', employee_name: 'Sample Leaver', reason: 'Last working day 20 Dec 2026', amount: '2100.00', preselect: false, notes: ['Left before this month but still on payroll. If nothing more is due, take them off payroll in Employees.'] },
  { ...base, employee_no: 'E3', employee_name: 'Sample New', reason: 'Joined on 18 Jan 2027', amount: '0', calculation: '', preselect: false, state: 'not_on_payroll' },
]
const late = { ...base, kind: 'missed-pay', employee_no: 'E1', employee_name: 'Sample Joiner', reason: 'Joined on 28 Dec 2026, after that payroll was approved', calculation: 'Dec 2026: 4 of 23 working days × AED 2,300.00', amount: '400.00', notes: ['Check that these days were not already paid another way.'] }
const undrafted = { ...base, employee_no: 'E4', employee_name: 'Sample Added', reason: 'Joined on 1 Jan 2027', calculation: '', amount: '0', state: 'not_on_draft' }
const run = { id: 7, year: 2027, month: 1, cycle_code: '2027-01', status: 'draft', employee_count: 2, total_gross: '4200', total_deductions: '0', total_net: '4200', generated_at: '2027-01-20T08:00:00Z', can_hr_approve: true, source_type: 'system' }

async function open(page, { blocked_reason = '', can_send = true, list = rows } = {}) {
  const state = { adds: [], approvals: [], run: { ...run }, rows: list }
  const review = () => ({ rows: state.rows, open: state.rows.filter((r) => ['unsent', 'not_on_payroll', 'not_on_draft'].includes(r.state)).length, blocked_reason, currency: 'AED', can_send })
  await page.route('**/api/v1/**', (route) => {
    const request = route.request(), path = new URL(request.url()).pathname
    const json = (body, status = 200) => route.fulfill({ status, json: body })
    if (path.endsWith('/joiners-leavers/')) {
      if (request.method() === 'POST') {
        const { employee_nos, missed_pay_nos } = request.postDataJSON()
        state.adds.push([employee_nos, missed_pay_nos])
        state.rows = state.rows.map((r) => ((r.kind === 'missed-pay' ? missed_pay_nos : employee_nos).includes(r.employee_no) ? { ...r, state: 'done' } : r))
        state.run = { ...state.run, generated_at: '2027-01-20T09:00:00Z' }
      }
      return json(review())
    }
    if (path.endsWith('/hr-approve/')) {
      const body = request.postDataJSON()
      state.approvals.push(body)
      if (!body.joiners_leavers_checked) return json({ code: 'joiners_leavers', error: '3 people joining or leaving still need a check: Sample Joiner, Sample Leaver, Sample New.' }, 409)
      state.run = { ...state.run, status: 'hr_approved', can_hr_approve: false }
      return json(state.run)
    }
    if (path.endsWith('/runs/7/')) return json(state.run)
    if (path.endsWith('/runs/')) return json({ count: 1, next: null, results: [state.run] })
    if (path.endsWith('/catalog/')) return json({ uae_pay_options: [] })
    return json({ count: 0, next: null, results: [] })
  })
  await page.goto('/tests/hr-enhancements/work-from-home.html')
  await page.getByText('2027-01').first().click()
  await expect(page.getByRole('region', { name: 'Joiners and leavers' })).toBeVisible()
  return state
}

test('HR adds the amounts to the draft from the run', async ({ page }, info) => {
  const state = await open(page)
  const card = page.getByRole('region', { name: 'Joiners and leavers' })
  await expect(card).toContainText('3 to check before approval')
  await expect(card.getByLabel('Select Sample Joiner')).toBeChecked()
  await expect(card.getByLabel('Select Sample Leaver')).not.toBeChecked()
  await expect(card.getByLabel('Select Sample New')).toBeDisabled()
  await card.screenshot({ path: info.outputPath('card.png') })
  await card.getByRole('button', { name: 'Add 1 to payslips' }).click()
  await expect(card.getByText('On payslip')).toBeVisible()
  expect(state.adds).toEqual([[['E1'], []]])
})

test('missed pay is added, not deducted, and people missing from the draft are brought in', async ({ page }, info) => {
  const state = await open(page, { list: [rows[0], late, undrafted] })
  const card = page.getByRole('region', { name: 'Joiners and leavers' })
  await expect(card.getByText('+AED 400.00')).toBeVisible()
  await expect(card.getByText('Added to payroll after this draft was built.')).toBeVisible()
  await expect(card.getByLabel('Select Sample Added')).toBeChecked()
  await card.getByLabel('Select Sample Joiner').first().uncheck()
  await card.screenshot({ path: info.outputPath('missed.png') })
  await card.getByRole('button', { name: 'Add 2 to payslips' }).click()
  await expect(card.getByText('On payslip')).toHaveCount(1)
  expect(state.adds).toEqual([[[], ['E1']]])
})

test('approving warns first, and HR can go back or go ahead', async ({ page }) => {
  const state = await open(page)
  for (const answer of [/cancel/i, /^(ok|confirm|yes|continue)$/i]) {
    await page.getByRole('button', { name: 'HR Approve' }).click()
    await page.getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByText('Approve anyway?')).toBeVisible()
    await page.getByRole('button', { name: answer }).last().click()
    await expect(page.getByText('Approve anyway?')).toHaveCount(0)
  }
  await expect(page.getByRole('button', { name: 'HR Approve' })).toHaveCount(0)
  expect(state.approvals.map((a) => Boolean(a.joiners_leavers_checked))).toEqual([false, false, true])
})

test('someone who may only read, or a past month, cannot add', async ({ page }) => {
  await open(page, { can_send: false })
  await expect(page.getByRole('button', { name: /to payslips/ })).toHaveCount(0)
  await page.unrouteAll()
  await open(page, { blocked_reason: 'This month has passed.' })
  await expect(page.getByText('Enter the amount on the payslip instead')).toBeVisible()
  await expect(page.getByRole('button', { name: /to payslips/ })).toHaveCount(0)
})
