import { test, expect } from '@playwright/test'
import { recommendationFormHarness, formRecordId, formReference } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 941 } })
const orderId = '00000000-0000-4000-8000-000000000102'
const approvedRecord = {
  status: 'approved', po_applicable: true,
  approval_workflow_config: formReference().approval_workflow_config.slice(0, 4).map(stage => ({ ...stage, status: 'approved', approved_at: '2026-09-15T08:00:00Z' })),
}
const footer = page => page.locator('.prf-bottom-actions')
const createPO = page => footer(page).getByRole('button', { name: 'Create PO', exact: true })
const step = (page, name) => page.getByRole('navigation', { name: 'Recommendation steps' }).getByRole('button', { name }).click()
const dialog = page => page.getByRole('dialog', { name: 'Confirm action', exact: true })
const saves = state => state.requests.filter(({ method, path }) => method === 'PATCH' && path.endsWith(`/requisitions/${formRecordId}/`))

async function open(page, record, conversion = { status: 201, body: { purchase_order: { id: orderId, po_number: 'RAD-PRJ-PUR-9001_2026' } } }) {
  const calls = []
  const state = await recommendationFormHarness(page, { edit: true, record })
  // Registered last, so these answer before the general fixture.
  await page.route('**/convert_to_po/', route => {
    calls.push(saves(state).length)
    return route.fulfill({ status: conversion.status, contentType: 'application/json', body: JSON.stringify(conversion.body) })
  })
  await expect(page.getByRole('heading', { name: 'Edit purchase recommendation', exact: true })).toBeVisible({ timeout: 90000 })
  return { state, calls }
}

test('Create PO sits after Back and Save on the last step and waits for approval', async ({ page }) => {
  const { calls } = await open(page)
  await expect(createPO(page)).toHaveCount(0)
  await step(page, /Approval & submission/)
  await expect(createPO(page)).toBeDisabled()
  await expect(footer(page)).toContainText('Create PO becomes available once this requisition is approved.')
  expect((await footer(page).getByRole('button').allTextContents()).slice(0, 3)).toEqual(['Back', 'Save', 'Create PO'])
  await expect(footer(page).getByRole('button', { name: 'Send for Approval' })).toBeEnabled()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/before.png` })
  expect(calls).toEqual([])
})

test('an approved requisition creates one PO after confirmation and opens it', async ({ page }) => {
  const { state, calls } = await open(page, approvedRecord)
  await step(page, /Approval & submission/)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/after.png` })
  await createPO(page).click()
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click()
  expect(calls).toEqual([])
  await createPO(page).click()
  await expect(dialog(page)).not.toContainText('unsaved changes')
  await dialog(page).getByRole('button', { name: 'Create PO', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/procurement/orders/${orderId}$`))
  expect(calls).toHaveLength(1)
  expect(saves(state)).toHaveLength(0)
})

test('unsaved edits are saved before the PO is created', async ({ page }) => {
  const { state, calls } = await open(page, approvedRecord)
  await page.locator('[name="product_service"]').fill('Updated service')
  await step(page, /Approval & submission/)
  await createPO(page).click()
  await expect(dialog(page)).toContainText('Your unsaved changes will be saved first.')
  await dialog(page).getByRole('button', { name: 'Create PO', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/procurement/orders/${orderId}$`))
  expect(calls).toEqual([1])
  expect(saves(state)[0].body.product_service).toBe('Updated service')
})

test('a failed save creates no PO', async ({ page }) => {
  const { state, calls } = await open(page, approvedRecord)
  await page.locator('[name="product_service"]').fill('Updated service')
  state.saveError = { error: 'Save refused.' }
  await step(page, /Approval & submission/)
  await createPO(page).click()
  await dialog(page).getByRole('button', { name: 'Create PO', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Notification' })).toContainText('Save refused.')
  expect(calls).toEqual([])
})

test('the server reason is shown and an existing PO can be opened', async ({ page }) => {
  await open(page, approvedRecord, { status: 400, body: { error: ['This requisition was already converted to PO-1.'], purchase_order_id: [orderId] } })
  await step(page, /Approval & submission/)
  await createPO(page).click()
  await dialog(page).getByRole('button', { name: 'Create PO', exact: true }).click()
  await expect(footer(page).getByRole('alert')).toHaveText('This requisition was already converted to PO-1.')
  await expect(footer(page).getByRole('link', { name: 'View PO' })).toHaveAttribute('href', `/procurement/orders/${orderId}`)
})
