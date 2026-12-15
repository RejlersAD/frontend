import { test, expect } from '@playwright/test'
import { recommendationFormHarness, formReference, formRecordId } from '../fixtures/purchase-recommendation-form.fixture'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block', viewport: { width: 1672, height: 941 } })
const openApprovalStep = page => page.getByRole('navigation', { name: 'Recommendation steps' })
  .getByRole('button', { name: /Approval & submission/ }).click()
const save = page => page.getByRole('button', { name: 'Save', exact: true }).first().click()
const validation = async page => {
  const preview = page.getByRole('complementary', { name: 'Live purchase recommendation preview' })
  await preview.getByRole('tab', { name: /^Validation/ }).click()
  return preview.getByRole('tabpanel', { name: /^Validation/ })
}
const send = async page => {
  await page.getByRole('button', { name: 'Send for Approval', exact: true }).first().click()
  await page.getByRole('dialog', { name: 'Confirm action', exact: true }).getByRole('button', { name: 'Yes', exact: true }).click()
}


test('Level 1 saves selected employees without a business position', async ({ page }) => {
  const workflow = formReference().approval_workflow_config.map(stage => ({ ...stage, business_position: '' }))
  const state = await recommendationFormHarness(page, { edit: true, record: { approval_workflow_config: workflow } })
  await openApprovalStep(page)
  await expect(page.getByRole('combobox', { name: /Business position for/ })).toHaveCount(0)
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(0)
  const levelOne = state.record.approval_workflow_config.find(stage => Number(stage.level) === 1)
  expect(String(levelOne.user_id)).toBe('8')
  expect(levelOne).not.toHaveProperty('business_position')
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('existing draft no longer asks for a saved Level 1 position', async ({ page }) => {
  const workflow = formReference().approval_workflow_config.map(stage => Number(stage.level) === 1 ? { ...stage, business_position: 'legacy/Position' } : stage)
  const state = await recommendationFormHarness(page, { edit: true, record: { approval_workflow_config: workflow } })
  await openApprovalStep(page)
  await expect(page.getByRole('combobox', { name: /Business position for/ })).toHaveCount(0)
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(0)
  expect(state.record.approval_workflow_config.find(stage => Number(stage.level) === 1)).not.toHaveProperty('business_position')
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('any active employee can join multiple Level 1 approvers without the organization catalog', async ({ page }) => {
  const developer = { id: 12, full_name: 'Layla Hassan', first_name: 'Layla', last_name: 'Hassan', email: 'layla@example.test', job_title: 'Software Developer', is_active: true }
  const state = await recommendationFormHarness(page, {
    edit: true,
    catalogUnavailable: true,
    additionalEmployees: [developer],
    record: { vendor_selection_reason: '', management_approval: true, management_approval_remarks: 'Approved for the fixture.', management_approval_evidence: [{ filename: 'approval.pdf' }] },
  })
  await openApprovalStep(page)
  await expect(page.getByRole('combobox', { name: /Business position for/ })).toHaveCount(0)
  await expect(page.getByText('Organization structure is unavailable. Please retry.')).toHaveCount(0)
  expect(state.approverRoles).toContain('any_active')
  await page.getByRole('spinbutton', { name: 'Level 1 required', exact: true }).fill('2')
  await expect(await validation(page)).toContainText('The approval route is incomplete.')
  await page.getByRole('textbox', { name: 'Add Level 1 approver', exact: true }).fill('layla@example.test')
  await page.getByRole('button', { name: 'Layla Hassan Software Developer', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Add Level 1 approver', exact: true })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Approval table level for Layla Hassan', exact: true }).scrollIntoViewIfNeeded()
  await send(page)
  await expect.poll(() => state.submissions.length).toBe(1)
  expect(state.record.vendor_selection_reason).toBe('')
  const levelOne = state.submissions[0].approval_workflow_config.filter(stage => Number(stage.level) === 1)
  expect(levelOne.map(stage => String(stage.user_id))).toEqual(['8', '12'])
  for (const stage of levelOne) {
    expect(stage).toMatchObject({ role: 'Level 1 Approver', approval_group: 'level_1', group_mode: 'all' })
    expect(stage).not.toHaveProperty('business_position')
  }
  expect(state.requests.filter(row => row.path.endsWith('/organization-catalog/'))).toEqual([])
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('general Vice President stage saves the selected employee without a position', async ({ page }) => {
  const workflow = formReference().approval_workflow_config.filter(stage => Number(stage.level) !== 3)
    .map(stage => Number(stage.level) === 4 ? { ...stage, level: 2, role: 'Vice President', stage: 'Level 2 - Vice President', business_position: '' } : stage)
  const state = await recommendationFormHarness(page, { edit: true, record: { requisition_type: 'general', approval_workflow_config: workflow } })
  await openApprovalStep(page)
  await expect(page.getByRole('combobox', { name: /Business position for/ })).toHaveCount(0)
  await expect(await validation(page)).not.toContainText('The approval route is incomplete')
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(0)
  const vicePresident = state.record.approval_workflow_config.find(stage => stage.role === 'Vice President')
  expect(String(vicePresident.user_id)).toBe(String(workflow.find(stage => stage.role === 'Vice President').user_id))
  expect(vicePresident).not.toHaveProperty('business_position')
  expect(state.requests.filter(row => row.path.endsWith('/organization-catalog/'))).toEqual([])
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('incomplete approval levels submit with a warning', async ({ page }) => {
  const workflow = formReference().approval_workflow_config.filter(stage => ![1, 3].includes(Number(stage.level)))
  const state = await recommendationFormHarness(page, { edit: true, record: { approval_workflow_config: workflow } })
  await openApprovalStep(page)
  await expect(await validation(page)).toContainText('The approval route is incomplete.')
  await expect(page.locator('.prf-required')).toContainText('You can send for approval')
  await send(page)
  await expect.poll(() => state.submissions.length).toBe(1)
  expect(state.submissions[0].approval_workflow_config.some(stage => [1, 3].includes(Number(stage.level)))).toBe(false)
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('backend account warnings remain visible after a successful save and submission', async ({ page }) => {
  const warning = 'Level 3 (Manager of Projects (MoP)): the assigned employee’s account is unavailable for approval. Check the account or access settings.'
  const state = await recommendationFormHarness(page, { edit: true, record: { registration_warnings: [warning] } })
  await openApprovalStep(page)
  await expect(await validation(page)).toContainText(warning)
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(0)
  await expect(page.locator('.Toastify__toast--warning').first()).toContainText(warning)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await send(page)
  await expect.poll(() => state.submissions.length).toBe(1)
  await expect(page).toHaveURL(/\/procurement\/requisitions$/)
  await expect(page.locator('.Toastify__toast--warning').last()).toContainText(warning)
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('recorded workflow decisions are immutable during unrelated edits', async ({ page }) => {
  const workflow = formReference().approval_workflow_config.map((stage, index) => index ? stage : { ...stage, status: 'approved', approved_at: '2026-09-15T08:00:00Z' })
  const state = await recommendationFormHarness(page, { edit: true, record: { status: 'in_review', approval_workflow_config: workflow } })
  await page.getByRole('textbox', { name: 'Product / service', exact: true }).fill('Updated description')
  await openApprovalStep(page)
  await expect(page.getByRole('combobox', { name: /Business position for/ })).toHaveCount(0)
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(0)
  const saves = state.requests.filter(row => row.method === 'PATCH' && row.path.includes('/requisitions/'))
  for (const save of saves) expect(save.body).not.toHaveProperty('approval_workflow_config')
  expect(state.pageErrors).toEqual([])
})

test('a submitted incomplete approval route remains editable until decisions are recorded', async ({ page }) => {
  const state = await recommendationFormHarness(page, { edit: true, record: { approval_workflow_config: [] } })
  await openApprovalStep(page)
  await send(page)
  await expect.poll(() => state.submissions.length).toBe(1)
  await expect(page).toHaveURL(/\/procurement\/requisitions$/)
  await page.goto(`/procurement/requisitions/${formRecordId}/edit`)
  await openApprovalStep(page)
  await page.getByRole('textbox', { name: 'Add Level 1 approver', exact: true }).fill('Samir')
  await page.getByRole('button', { name: 'Samir Ali Project Manager', exact: true }).click()
  const savesBefore = state.requests.filter(row => row.method === 'PATCH').length
  await save(page)
  await expect.poll(() => state.requests.filter(row => row.method === 'PATCH').length).toBeGreaterThan(savesBefore)
  expect(state.record.approval_workflow_config.some(stage => Number(stage.level) === 1 && String(stage.user_id) === '8')).toBe(true)
  expect(state.record.status).toBe('submitted')
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})

test('default assignments can be replaced even when the VP suggestion is unavailable', async ({ page }) => {
  const employee = { id: 12, full_name: 'Layla Hassan', email: 'layla@example.test', job_title: 'Software Developer', is_active: true }
  const state = await recommendationFormHarness(page, { edit: true, additionalEmployees: [employee], vpSuggestionUnavailable: true })
  await openApprovalStep(page)
  const approvalSteps = page.getByRole('list', { name: 'Approval workflow' })
  const approvalStep = role => approvalSteps.getByRole('listitem').filter({ has: page.getByRole('heading', { name: role, exact: true }) })
  for (const role of ['Procurement Department', 'VP Delivery', 'CEO']) {
    const row = approvalStep(role)
    await row.getByRole('button', { name: /^Edit / }).click()
    await row.getByRole('textbox').last().fill('layla@example.test')
    await row.getByRole('button', { name: 'Layla Hassan Software Developer', exact: true }).click()
  }
  await save(page)
  await expect.poll(() => state.record.approval_workflow_config.filter(stage => [0, 4, 5].includes(Number(stage.level))).map(stage => String(stage.user_id))).toEqual(['12', '12', '12'])
  await page.reload()
  await openApprovalStep(page)
  for (const role of ['Procurement Department', 'VP Delivery', 'CEO']) {
    const row = approvalStep(role)
    await expect(row).toContainText('Layla Hassan')
  }
  expect(state.unknown).toEqual([])
  expect(state.pageErrors).toEqual([])
})
