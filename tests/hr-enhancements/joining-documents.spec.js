import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { Buffer } from 'node:buffer'

const schema = JSON.parse(readFileSync(new URL('./pre-onboarding-schema.fixture.json', import.meta.url), 'utf8'))
const specimen = name => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-made-up specimen') })
const row = (page, name) => page.getByRole('listitem', { name, exact: true })

async function setup(page, { state = 'draft', documents = {}, attachments = [], link = true, cv = false, documentsOnly = false } = {}) {
  const server = { state, data: { documents }, attachments: [...attachments], saved: [], errors: [] }
  let next = 50
  const title = documentsOnly ? 'Documents for HR' : cv ? 'Candidate CV Submission Form' : 'Pre-Onboarding Employee Form'
  page.on('pageerror', error => server.errors.push(error.message))
  await page.route('**/candidate-forms/templates/**', route => route.fulfill({ json: schema }))
  await page.route('**/candidate-forms/access/', route => route.fulfill({ json: { session: 'scoped-test-session' } }))
  await page.route('**/candidate-forms/uploads/**', route => {
    const id = Number(new URL(route.request().url()).pathname.split('/').at(-2))
    if (route.request().method() === 'DELETE') { server.attachments = server.attachments.filter(file => file.id !== id); return route.fulfill({ status: 204 }) }
    if (route.request().method() === 'GET') return route.fulfill({ contentType: 'application/pdf', body: '%PDF-made-up' })
    const body = route.request().postDataBuffer().toString('latin1')
    const file = { id: next++, kind: body.match(/name="kind"\r\n\r\n(\w+)/)[1], name: body.match(/filename="([^"]+)"/)[1], size: 100 }
    server.attachments.push(file)
    return route.fulfill({ status: 201, json: file })
  })
  await page.route('**/candidate-forms/session/', route => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON()
      server.data = payload.data; server.saved.push(payload)
      if (payload.action === 'submit') server.state = 'submitted'
      return route.fulfill({ json: { revision: server.saved.length, state: server.state, version: server.state === 'submitted' ? 1 : 0 } })
    }
    return route.fulfill({ json: { title, kind: cv ? 'cv' : 'pre_onboarding', documents_only: documentsOnly, schema: cv ? cvSchema : schema, data: server.data, attachments: server.attachments, revision: 0, state: server.state, version: state === 'draft' ? 0 : 1, correction_note: '', expires_at: '2027-01-02T09:00:00Z' } })
  })
  await page.goto(`/tests/hr-enhancements/online-forms.html${link ? '#invite=private-test-token' : '?form=pre_onboarding'}`)
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  return server
}

test('candidate attaches, removes, defers and skips documents, then submits', async ({ page }, testInfo) => {
  const server = await setup(page)
  await expect(page.locator('.cf-document')).toHaveCount(7)
  await expect(row(page, 'Labour card and visa cancellation copies')).toHaveCount(0)
  await page.getByLabel('My current or previous employer is based in the UAE').check()
  await expect(row(page, 'Labour card and visa cancellation copies')).toBeVisible()

  await page.getByLabel('Attach Emirates ID').setInputFiles([specimen('front.pdf'), specimen('back.pdf')])
  await expect(row(page, 'Emirates ID').getByText('Attached', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove back.pdf' }).click()
  await expect(page.getByRole('button', { name: 'Open back.pdf' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open front.pdf' })).toBeVisible()

  await page.getByLabel('Semester mark sheets: not attaching now').selectOption('later')
  await row(page, 'Semester mark sheets').getByLabel('Note for HR (optional)').fill('Currently in India')
  await expect(page.getByLabel('Passport: not attaching now').locator('option')).toHaveText(['Select', 'I will send it later', 'Already sent with my CV'])
  await page.getByLabel('Resignation acceptance: not attaching now').selectOption('not_applicable')
  await expect(page.getByText('2 of 8 complete')).toBeVisible()
  await page.locator('.cf-documents').screenshot({ path: testInfo.outputPath('documents.png') })

  await page.getByRole('button', { name: 'Review form', exact: true }).click()
  await expect(page.getByText('To be sent later: Currently in India')).toBeVisible()
  await page.getByRole('button', { name: 'Submit to HR', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your documents' })).toBeVisible()
  expect(server.saved.at(-1).data.documents).toMatchObject({ uae_employer: true, marksheet_status: 'later', marksheet_note: 'Currently in India', resign_status: 'not_applicable' })
  expect(server.errors).toEqual([])
})

test('a promised document is added after the form is submitted', async ({ page }, testInfo) => {
  const server = await setup(page, { state: 'submitted', documents: { coc_status: 'later', coc_note: 'Checking with HR' }, attachments: [{ id: 9, kind: 'passport', name: 'passport.pdf', with_hr: true }] })
  await expect(page.getByText('Your note: Checking with HR')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0)
  await expect(page.getByLabel(/not attaching now/)).toHaveCount(0)
  await page.getByLabel('Attach COC letter from previous insurer').setInputFiles(specimen('coc.pdf'))
  await expect(row(page, 'COC letter from previous insurer').getByText('Attached', { exact: true })).toBeVisible()
  expect(server.attachments.map(file => file.kind)).toEqual(['passport', 'coc'])
  await page.screenshot({ path: testInfo.outputPath('late.png'), fullPage: true })
})

const cvSchema = JSON.parse(readFileSync(new URL('./cv-schema.fixture.json', import.meta.url), 'utf8'))

test('the CV form offers the same documents, all optional, and tells the candidate what happens next', async ({ page }, testInfo) => {
  const server = await setup(page, { cv: true })
  await expect(page.locator('.cf-document')).toHaveCount(7)
  await expect(page.getByText('Optional at this stage.', { exact: false })).toBeVisible()
  await expect(row(page, 'Passport').getByText('Optional', { exact: true })).toBeVisible()
  await page.getByLabel('Attach Passport').setInputFiles(specimen('passport.pdf'))
  await expect(row(page, 'Passport').getByText('Attached', { exact: true })).toBeVisible()
  await page.getByLabel('Semester mark sheets: not attaching now').selectOption('later')
  await page.locator('.cf-documents').screenshot({ path: testInfo.outputPath('cv-documents.png') })
  await page.getByRole('button', { name: 'Review form', exact: true }).click()
  await expect(page.getByText('passport.pdf')).toBeVisible()
  await page.getByRole('button', { name: 'Submit to HR', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Submission received' })).toBeVisible()
  await expect(page.getByText('HR will email you a private link')).toBeVisible()
  expect(server.saved.at(-1).data.documents.marksheet_status).toBe('later')
  expect(server.errors).toEqual([])
})

test('a link from HR opens a sent CV for its documents only', async ({ page }, testInfo) => {
  const server = await setup(page, { cv: true, state: 'submitted', documentsOnly: true, documents: { marksheet_status: 'later', marksheet_note: 'In India' } })
  await page.getByLabel('Attach Semester mark sheets').setInputFiles(specimen('marks.pdf'))
  await expect(row(page, 'Semester mark sheets').getByText('Attached', { exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Semester mark sheets saved.')
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByLabel('Upload CV', { exact: true })).toHaveCount(0)
  expect(server.attachments.map(file => file.kind)).toEqual(['marksheet'])
  expect(server.errors).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('cv-late.png'), fullPage: true })
})

test('an oversized file is refused beside its document', async ({ page }) => {
  const server = await setup(page)
  await page.getByLabel('Attach Passport').setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) })
  await expect(row(page, 'Passport').getByRole('alert')).toContainText('over 8 MB')
  expect(server.attachments).toEqual([])
})

test('the preview shows the documents without saving anything, and fits a phone', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const server = await setup(page, { link: false })
  await page.getByLabel('Attach Passport').setInputFiles(specimen('passport.pdf'))
  await expect(row(page, 'Passport').getByText('passport.pdf')).toBeVisible()
  await expect(page.getByText('files chosen here are not saved')).toBeVisible()
  expect(server.attachments).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.locator('.cf-documents').screenshot({ path: testInfo.outputPath('phone.png') })
})
