import { test, expect } from '@playwright/test'

test.setTimeout(120000)
test.use({ serviceWorkers: 'block' })
const v1 = '2026-09-24T10:00:00.123456Z', v2 = '2026-09-24T10:03:00.987654Z', v3 = '2026-09-24T10:05:00.987654Z'
const me = { id: 12, email: 'approver@example.test' }
const stage = { level: 0, stage: 'Final Management Sign-off', user_id: 12, approver: 'Final Approver', approver_email: me.email }
const order = extra => ({
  id: 'po-1', po_number: 'RAD-PRJ-PUR-0900_2026', title: 'Valve order', status: 'draft', updated_at: v1, created_at: v1,
  total_amount: '100.00', net_amount: '100.00', currency: 'AED', vendor: 'v-1', vendor_name: 'Test supplier',
  items: [], attachments: [], contact_persons: {}, approval_rounds: [], can_approve: false, can_reopen: false,
  revision_in_progress: false, approval_log: [{ ...stage, status: 'Pending' }], ...extra,
})

async function open(page, view, record, respond) {
  const state = { record, posts: [], errors: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(actor => {
    window.approvalFixture = { pr: {}, po: { id: 'po-1' }, actor, profile: { user: actor, module_actions: { procurement_orders: ['read', 'update'] } } }
    localStorage.setItem('radai_access_token', 'synthetic-revision-token')
  }, me)
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/api/v1/procurement/orders/po-1/' && request.method() === 'GET') return reply(state.record)
    if (path.startsWith('/api/v1/procurement/orders/po-1/') && request.method() === 'POST') {
      const command = path.split('/').at(-2)
      state.posts.push([command, request.postDataJSON()])
      const [body, status] = respond(command, state)
      return reply(body, status)
    }
    return reply({ count: 0, next: null, results: [], users: [] })
  })
  await page.goto(`/tests/fixtures/procurement-approval.html?view=${view}`)
  return state
}

test('rejected order is reopened for editing and sent for approval again', async ({ page }) => {
  const rejected = order({ can_reopen: true, approval_log: [{ ...stage, status: 'Rejected', comments: 'Price is too high' }] })
  const rounds = [{ round: 1, rejection_reason: 'Price is too high', stages: [{ stage: stage.stage, approver: stage.approver, status: 'Rejected' }] }]
  const state = await open(page, 'order-detail', rejected, (command, current) => {
    current.record = command === 'reopen'
      ? order({ revision_in_progress: true, updated_at: v2, approval_rounds: rounds })
      : order({ updated_at: v3, approval_rounds: rounds })
    return [current.record]
  })
  const panel = page.getByRole('region', { name: 'Revise rejected purchase order' })
  await expect(panel).toContainText('Price is too high')
  await panel.getByRole('button', { name: 'Edit and resubmit', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Final Management Sign-off approver' })).toBeAttached()
  await page.getByRole('button', { name: /^(Close|Cancel|Back)/ }).first().click()
  await expect(panel).toContainText('Approvers cannot see this draft yet')
  await expect(page.getByRole('region', { name: 'Previous approval rounds' })).toContainText('Round 1: Price is too high')
  await panel.getByRole('button', { name: 'Send for approval', exact: true }).click()
  await expect(page.getByText('Purchase Order sent for approval.')).toBeVisible()
  await expect(panel).toHaveCount(0)
  expect(state.posts).toEqual([['reopen', { expected_updated_at: v1 }], ['submit', { expected_updated_at: v2 }]])
  expect(state.errors).toEqual([])
})

test('a user who cannot reopen sees the reason without an action', async ({ page }) => {
  await open(page, 'order-detail', order({ approval_log: [{ ...stage, status: 'Rejected', comments: 'Wrong vendor' }] }), () => [{}])
  const panel = page.getByRole('region', { name: 'Revise rejected purchase order' })
  await expect(panel).toContainText('Wrong vendor')
  await expect(panel.getByRole('button')).toHaveCount(0)
})

test('dashboard approval shows the server reason and reloads an order that changed', async ({ page }) => {
  let step = 0
  const state = await open(page, 'queue-po', order({ can_approve: true }), () => [
    [['Add your signature in Profile > My Signature before approving.'], 400],
    [{ code: 'stale_purchase_order', error: 'This purchase order changed since you opened it.' }, 409],
    [{ purchase_order: order({ can_approve: false }) }, 200],
  ][step++])
  const dialog = page.getByRole('dialog', { name: /RAD-PRJ-PUR-0900_2026/ })
  const approve = dialog.getByRole('button', { name: 'Approve', exact: true })
  await approve.click()
  await expect(dialog.getByRole('alert')).toContainText('Add your signature in Profile')
  state.record = order({ can_approve: true, updated_at: v2, title: 'Corrected valve order' })
  await approve.click()
  await expect(dialog.getByRole('alert')).toContainText('changed since you opened it')
  await expect(approve).toBeDisabled()
  await dialog.getByRole('button', { name: 'Reload latest version', exact: true }).click()
  await expect(approve).toBeEnabled()
  await approve.click()
  await expect(dialog).toContainText('Purchase Order approved successfully.')
  expect(state.posts.map(([, body]) => body.expected_updated_at)).toEqual([v1, v1, v2])
  expect(state.errors).toEqual([])
})

test('order page reloads instead of approving a changed order', async ({ page }) => {
  const state = await open(page, 'order-detail', order({ can_approve: true }), (command, current) => {
    current.record = order({ can_approve: true, updated_at: v2, title: 'Corrected valve order' })
    return [{ code: 'stale_purchase_order', error: 'This purchase order changed since you opened it.' }, 409]
  })
  await page.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(page.getByText('This purchase order changed since you opened it.')).toBeVisible()
  await expect(page.getByText('Corrected valve order').first()).toBeVisible()
  expect(state.posts[0][1].expected_updated_at).toBe(v1)
})
