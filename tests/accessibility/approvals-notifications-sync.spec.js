import { test, expect } from '@playwright/test'

const requisition = number => ({
  id: number, pr_number: `PR-SYNC-${number}`, title: `Engineering services ${number}`, status: 'in_review', can_approve: true,
  requester_name: 'Project Engineer', total_price: '1500.00', currency: 'AED', created_at: '2026-09-22T10:00:00Z',
})
const notice = (id, title, extra = {}) => ({
  id, title, message: `${title}.`, category_name: 'USER', priority: 'NORMAL', status: 'UNREAD', is_read: false,
  created_at: new Date(Date.now() - id * 60000).toISOString(), metadata: {}, awaiting_decision: false, ...extra,
})
const approvalNotice = number => notice(number, `PR-SYNC-${number} requires your approval`, {
  awaiting_decision: true, action_label: 'Review and approve',
  metadata: { entity_type: 'purchase_requisition', pr_id: number, entity_id: number, requires_action: true },
})

async function prepare(page) {
  const state = {
    requisitions: [requisition(11), requisition(12)],
    // Filed under USER on purpose: older approval notices are, and still have to count as approvals.
    notifications: [approvalNotice(11), approvalNotice(12), notice(13, 'Leave request approved', { category_name: 'APPROVAL' }), notice(14, 'Project forecast changed', { category_name: 'PROJECT' })],
    writes: [], errors: [],
  }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('radai_access_token', 'sync-test-token')
    localStorage.setItem('radai_user_data', JSON.stringify({ id: 99, email: 'administrator@example.test' }))
    localStorage.setItem('radai_notification_sound_enabled', 'false')
  })
  const unread = () => state.notifications.filter(item => !item.is_read).length
  // What the server does when the record behind a notice is deleted or decided elsewhere.
  state.finish = (number, metadata) => {
    state.requisitions = state.requisitions.filter(item => item.id !== number)
    state.notifications = state.notifications.map(item => item.metadata.pr_id === number ? {
      ...item, is_read: true, status: 'READ', awaiting_decision: false, action_label: 'View Request',
      metadata: { ...item.metadata, requires_action: false, approval_obsolete: true, ...metadata },
    } : item)
  }
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    if (method !== 'GET') state.writes.push(`${method} ${path}`)
    let body = { results: [], count: 0, next: null }
    if (method === 'DELETE' && path === '/api/v1/procurement/requisitions/11/') {
      state.finish(11, { record_removed: true })
      return route.fulfill({ status: 204 })
    }
    if (path === '/api/v1/procurement/requisitions/pending-for-me/') body = { results: state.requisitions, count: state.requisitions.length, next: null }
    else if (path.endsWith('/notifications/unread_count/')) body = { unread_count: unread() }
    else if (path.endsWith('/notifications/push-config/')) body = { available: false }
    else if (path.endsWith('/notifications/categories/')) body = []
    else if (path.endsWith('/notifications/stats/')) body = { total_count: state.notifications.length, unread_count: unread(), by_priority: {}, by_category: {} }
    else if (path.endsWith('/notifications/')) body = { results: state.notifications, count: state.notifications.length, next: null }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/tests/fixtures/approvals-notifications.html')
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled()
  return state
}

const request = (page, number) => page.getByRole('region', { name: 'Approval requests', exact: true }).getByRole('button', { name: `PR-SYNC-${number}`, exact: true })
const inboxRows = page => page.getByRole('button', { name: /^View notification:/ })
const bell = page => page.locator('header').getByRole('button').first()

test('both pages list the same waiting approvals, whatever category the notice was filed under', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 864 })
  const state = await prepare(page)
  await expect(request(page, 11)).toBeVisible()
  await expect(request(page, 12)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('approvals.png') })
  await page.getByRole('link', { name: 'Open notifications' }).click()
  await expect(inboxRows(page)).toHaveCount(4)
  await page.screenshot({ path: testInfo.outputPath('notifications.png') })
  await page.getByRole('group', { name: 'Notification views' }).getByRole('button', { name: 'Approvals', exact: true }).click()
  await expect(inboxRows(page)).toHaveCount(2)
  await expect(inboxRows(page).filter({ hasText: 'PR-SYNC-' })).toHaveCount(2)
  expect(state.writes).toEqual([])
  expect(state.errors).toEqual([])
})

test('deleting a request updates the bell at once and leaves no notice to act on or open', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 864 })
  const state = await prepare(page)
  await expect(bell(page)).toContainText('4')
  await request(page, 11).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByText('PR-SYNC-11 was deleted.')).toBeVisible()
  await expect(request(page, 11)).toHaveCount(0)
  await expect(bell(page)).toContainText('3')
  await bell(page).click()
  const deleted = page.locator('[data-notification-id="11"]')
  await expect(deleted).toContainText('This request was deleted.')
  await expect(deleted.getByRole('link')).toHaveCount(0)
  await expect(page.locator('[data-notification-id="12"]').getByRole('link')).toHaveCount(1)
  await page.screenshot({ path: testInfo.outputPath('drawer.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Open notifications' }).click()
  await page.getByRole('button', { name: 'View notification: PR-SYNC-11 requires your approval', exact: true }).click()
  const details = page.getByRole('complementary', { name: 'Notification details' })
  await expect(details).toContainText('This request was deleted.')
  await expect(details.getByRole('button', { name: /Open|Review|View Request/ })).toHaveCount(0)
  await page.getByRole('group', { name: 'Notification views' }).getByRole('button', { name: 'Approvals', exact: true }).click()
  await expect(inboxRows(page)).toHaveCount(1)
  expect(state.writes).toEqual(['DELETE /api/v1/procurement/requisitions/11/'])
  expect(state.errors).toEqual([])
})

test('a request decided by someone else leaves the queue when the next notice arrives', async ({ page }) => {
  const state = await prepare(page)
  await expect(request(page, 12)).toBeVisible()
  state.finish(12, {})
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('radai:new-notification', { detail: {} })))
  await expect(request(page, 12)).toHaveCount(0)
  await expect(request(page, 11)).toBeVisible()
  expect(state.writes).toEqual([])
  expect(state.errors).toEqual([])
})
