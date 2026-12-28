import { test, expect } from '@playwright/test'
import { prepare, message, paginated, opportunityDetails } from '../fixtures/sales-email-api-fixture.js'

const saved = () => ({
  ...message({ id: 'archive-review', subject: 'RADAI-TEST RFQ SOURCE-123' }),
  ...opportunityDetails(), id: 'archive-review', subject: 'RADAI-TEST RFQ SOURCE-123',
  source_message_id: `onedrive-test:${'a'.repeat(64)}`, status: 'received',
  extracted_information: {
    classification: {
      version: 1, status: 'classified', code: 'rfq', needs_review: true,
      confidence: { level: 'high', method: 'rule_evidence_v1', reason: 'Explicit RFQ' },
      evidence: [], alternatives: [],
    },
    warnings: [], analysis: { version: 1, key_points: [], sources: [], coverage: { status: 'saved_content' } },
  },
})

const existing = {
  id: 'existing-one', deal_code: 'Q-102101', deal_name: 'Existing tender', kind: 'email_certain',
  certainty: 'certain', reason: 'Same client and project reference', client_name: 'Synthetic client',
  stage_display: 'Proposal', owner_name: 'Current reviewer', can_open: true,
}

test('matched saved email links only after classification is confirmed', async ({ page }) => {
  const record = saved()
  const path = '/api/v1/sales/email-intakes/archive-review/link-opportunity/'
  const state = await prepare(page, {
    view: 'imported', imported: paginated([record]), allowConversion: true, allowedConversionPath: path,
    matchesHandler: async () => ({ body: { state: 'certain', matches: [existing] } }),
    conversionHandler: async ({ request }) => {
      expect(request.postDataJSON()).toMatchObject({
        opportunity: 'existing-one', source_token: 'synthetic-source-token-1',
        classification_code: 'rfq', classification_confirmed: true,
      })
      Object.assign(state.imported.results[0], { status: 'converted', opportunity: 'existing-one' })
      return { status: 200, body: state.imported.results[0] }
    },
  })
  const panel = page.getByRole('region', { name: 'Existing opportunity match' })
  await expect(panel).toBeVisible()
  await expect(panel.getByText('Q-102101 · Existing tender')).toBeVisible()
  await expect(panel.getByText(/Same client and project reference/)).toBeVisible()
  const link = panel.getByRole('button', { name: 'Link to this opportunity' })
  await expect(link).toBeDisabled()
  expect(state.requests.filter(row => row.method === 'POST')).toHaveLength(0)
  await page.getByRole('button', { name: 'Confirm classification', exact: true }).click()
  await expect(link).toBeEnabled()
  await link.click()
  await expect(panel).toHaveCount(0)
  expect(state.requests.filter(row => row.method === 'POST')).toHaveLength(1)
  expect(state.errors).toEqual([])
  expect(state.unexpected).toEqual([])
})

test('no match hides the panel; unavailable matching shows the reason without writes', async ({ page }) => {
  let failed = false
  const state = await prepare(page, {
    view: 'imported', imported: paginated([saved()]),
    matchesHandler: async () => (failed
      ? { status: 403, body: { detail: 'Matching access revoked.' } }
      : { body: { state: 'none', matches: [] } }),
  })
  await expect(page.getByRole('button', { name: 'Confirm classification', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Existing opportunity match' })).toHaveCount(0)
  failed = true
  await page.reload()
  const panel = page.getByRole('region', { name: 'Existing opportunity match' })
  await expect(panel.getByRole('status')).toContainText('Matching access revoked.')
  expect(state.requests.filter(row => row.method === 'POST')).toHaveLength(0)
})

test('archive matching remains keyboard accessible at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await prepare(page, {
    view: 'imported', imported: paginated([saved()]),
    matchesHandler: async () => ({ body: { state: 'possible', matches: [{ ...existing, kind: 'email_possible', certainty: 'possible', reason: 'Similar project name' }] } }),
  })
  await page.getByRole('button', { name: 'Confirm classification', exact: true }).click()
  const link = page.getByRole('region', { name: 'Existing opportunity match' }).getByRole('button', { name: 'Link to this opportunity' })
  await expect(link).toBeEnabled()
  await link.focus()
  await expect(link).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
