import { test, expect } from '@playwright/test'

const person = { invitation: 10, state: 'submitted', submitted_at: '2026-12-22T08:00:00Z', candidate: 7, reference: 'CAN-0007', name: 'Amira Example', email: 'amira@example.test', position: '', department: '', can_convert: false, also_registered: ['CAN-0003'] }
const section = page => page.getByRole('region', { name: 'Employee workflows' })

async function setup(page, { outcome = '', forms = [person], started = 0, listStatus = 200, search = '' } = {}) {
  const state = { outcome, forms: structuredClone(forms), calls: [], errors: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => route.fulfill({ json: { id: 'hr-browser-test', roles: [], module_actions: { hr_onboarding: ['read', 'create'], hr_management: ['read', 'create', 'update'] } } }))
  await page.route('**/hr/recruitment-candidates/hiring-progress/', route => route.fulfill({ json: { rows: [], counts: {}, alerts: {} } }))
  await page.route('**/hr/recruitment-forms/**', route => {
    const url = new URL(route.request().url())
    const summary = { id: 10, kind: 'pre_onboarding', position: '', recipient: person.email, state: state.forms[0]?.state, versions: [{ id: 1, version: 1 }] }
    if (url.pathname.endsWith('/pre-onboarding/')) return route.fulfill({ status: listStatus, json: listStatus === 200 ? { forms: state.forms, started } : { detail: 'No access' } })
    if (url.pathname.endsWith('/review/')) {
      if (route.request().method() === 'POST') {
        state.calls.push(route.request().postDataJSON().action)
        Object.assign(state.forms[0], { state: 'verified', can_convert: true })
        return route.fulfill({ json: { ...summary, state: 'verified' } })
      }
      return route.fulfill({ json: { ...summary, interview_outcome: state.outcome, submissions: [{ id: 1, version: 1, created_at: person.submitted_at, attachments: [], data: { identity: { first_name: 'Amira' } } }],
        schema: { sections: [{ key: 'identity', title: 'Identity as per passport', repeatable: false, fields: [{ key: 'first_name', label: 'First name', type: 'text' }] }] } } })
    }
    return route.fulfill({ json: [summary] })
  })
  await page.route('**/hr/recruitment-candidates/7/**', route => {
    if (route.request().url().includes('employee-prefill')) return route.fulfill({ json: { candidate: { id: 7, reference: 'CAN-0007', name: person.name }, employee: { first_name: 'Amira', surname: 'Example', mobile_phone: '+971501234567' } } })
    state.calls.push(route.request().postDataJSON()); state.outcome = 'suitable'
    return route.fulfill({ json: { id: 7 } })
  })
  await page.goto(`/tests/hr-enhancements/lifecycle.html${search}`)
  await expect(page.getByRole('heading', { name: 'Onboarding & Offboarding', exact: true })).toBeVisible()
  return state
}

test('a submitted form is reviewed, verified and turned into an employee from Onboarding', async ({ page }, testInfo) => {
  const state = await setup(page)
  await expect(section(page).locator('tbody').getByText('Ready for review')).toBeVisible()
  await expect(section(page).getByText('Same email as CAN-0003 in Talent Acquisition')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('queue.png') })
  await section(page).locator('tbody').getByRole('button', { name: 'Review form: Amira Example' }).click()
  const dialog = page.getByRole('dialog', { includeHidden: false }).filter({ hasText: 'Pre-onboarding form' })
  const verify = dialog.getByRole('button', { name: 'Verify submission' })
  await expect(dialog.getByText('Identity as per passport')).toBeVisible()
  await expect(verify).toBeDisabled()
  await dialog.getByRole('checkbox', { name: /interviewed and found suitable/ }).check()
  await page.screenshot({ path: testInfo.outputPath('review.png') })
  await verify.click()
  await expect(dialog.getByText('Submission verified.')).toBeVisible()
  expect(state.calls).toEqual([{ interview_outcome: 'suitable' }, 'verify'])
  await dialog.getByRole('button', { name: 'Create employee' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('verified.png') })
  await dialog.getByRole('button', { name: 'Create employee' }).click()
  await expect(page.getByRole('heading', { name: 'Convert candidate to employee' })).toBeVisible()
  await expect(page.locator('#employee-first_name')).toHaveValue('Amira')
  await expect(page.locator('#employee-surname')).toHaveValue('Example')
  expect(state.errors).toEqual([])
})

test('the notification link opens the form directly, and closing returns to the list', async ({ page }) => {
  const state = await setup(page, { search: '?form=7', outcome: 'suitable' })
  const dialog = page.getByRole('dialog').filter({ hasText: 'Pre-onboarding form' })
  await expect(dialog.getByText('Identity as per passport')).toBeVisible()
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Verify submission' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(section(page)).toBeVisible()
  expect(state.calls).toEqual([])
})

test('a person HR decided against cannot be verified here', async ({ page }) => {
  await setup(page, { outcome: 'not_proceeding' })
  await section(page).locator('tbody').getByRole('button', { name: 'Review form: Amira Example' }).click()
  await expect(page.getByRole('alert')).toContainText('Not proceeding')
  await expect(page.getByRole('button', { name: 'Verify submission' })).toBeDisabled()
})

test('empty, unavailable and no-access states are clear', async ({ page }) => {
  await setup(page, { forms: [], started: 2 })
  await section(page).getByRole('button', { name: 'Pre-onboarding forms (0)' }).click()
  await expect(section(page)).toContainText('No forms are waiting')
  await expect(section(page)).toContainText('2 forms have been saved but not submitted yet')
  await setup(page, { listStatus: 500 })
  await expect(section(page).getByRole('button', { name: 'Try again' })).toBeVisible()
  await setup(page, { listStatus: 403 })
  await expect(section(page).getByRole('button', { name: /^Pre-onboarding forms/ })).toHaveCount(0)
})

test('phone layout keeps the page within the screen', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  await expect(section(page).locator('tbody').getByText('Ready for review')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  // Only vertical scrolling: the action must not be hidden to the side.
  await section(page).locator('tbody').getByRole('row').first().evaluate(row => window.scrollTo(0, row.getBoundingClientRect().top + window.scrollY - 200))
  await expect(section(page).locator('tbody').getByRole('button', { name: 'Review form: Amira Example' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('phone.png') })
})

test('HR sees which documents arrived, downloads one and emails a link for the rest', async ({ page }, testInfo) => {
  await setup(page, { outcome: 'suitable', forms: [{ ...person, documents_pending: ['Semester mark sheets'] }] })
  const file = { id: 5, kind: 'passport', name: 'specimen.pdf' }
  const calls = []
  await page.route('**/hr/recruitment-forms/10/attachments/5/', route => { calls.push('download'); return route.fulfill({ contentType: 'application/pdf', body: '%PDF-made-up' }) })
  await page.route('**/hr/recruitment-forms/10/review/', route => {
    if (route.request().method() === 'POST') { calls.push(route.request().postDataJSON()); return route.fulfill({ json: { recipient: person.email, correction_email: 'sent', correction_link: 'http://localhost:5173/candidate-forms#invite=made-up' } }) }
    return route.fulfill({ json: { id: 10, kind: 'pre_onboarding', state: 'submitted', recipient: person.email, interview_outcome: 'suitable', schema: { sections: [] },
      submissions: [{ id: 1, version: 1, created_at: person.submitted_at, data: {}, attachments: [file], documents: [
        { kind: 'passport', label: 'Passport', status: 'received', note: '', files: [file] },
        { kind: 'marksheet', label: 'Semester mark sheets', status: 'later', note: 'Currently in India', files: [] }] }] } })
  })
  await expect(section(page).locator('tbody').getByText('1 document still to come')).toBeVisible()
  await section(page).locator('tbody').getByRole('button', { name: 'Review form: Amira Example' }).click()
  const documents = page.getByRole('region', { name: 'Documents' })
  await expect(documents.getByText('Candidate\'s note: Currently in India')).toBeVisible()
  await documents.screenshot({ path: testInfo.outputPath('hr-documents.png') })
  const saved = page.waitForEvent('download')
  await documents.getByRole('button', { name: 'Download specimen.pdf' }).click()
  expect((await saved).suggestedFilename()).toBe('specimen.pdf')
  await documents.getByRole('button', { name: 'Email a link for the missing documents' }).click()
  await expect(page.getByText(`emailed to ${person.email}`)).toBeVisible()
  expect(calls).toEqual(['download', { action: 'documents', version: 1 }])
})
