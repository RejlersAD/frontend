import { test, expect } from '@playwright/test'

const notice = (id, title, extra = {}) => ({
  id, title, message: `${title}.`, category_name: 'PROJECT', priority: 'NORMAL', status: 'SENT', is_read: false,
  created_at: new Date(Date.now() - id * 60000).toISOString(), metadata: {}, awaiting_decision: false, ...extra,
})

async function prepare(page) {
  const state = {
    notifications: [
      notice(1, 'Requisition needs your approval', { awaiting_decision: true, metadata: { requires_action: true } }),
      notice(2, 'Forecast changed'),
      notice(3, 'Leave approved', { is_read: true, status: 'READ' }),
      notice(4, 'Document available', { is_read: true, status: 'READ' }),
    ],
    cleared: [], writes: [], errors: [], failClear: false,
  }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('radai_access_token', 'clear-test-token')
    localStorage.setItem('radai_user_data', JSON.stringify({ id: 99, email: 'administrator@example.test' }))
    localStorage.setItem('radai_notification_sound_enabled', 'false')
  })
  const unread = () => state.notifications.filter(item => !item.is_read).length
  const picked = scope => state.notifications.filter(item => !item.awaiting_decision && (scope === 'all' || (scope === 'finished' && item.is_read)))
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() !== 'GET') state.writes.push({ path: path.split('/notifications/')[1], body: request.postDataJSON() })
    let body = { results: [], count: 0, next: null }
    if (path.endsWith('/notifications/clear_preview/')) body = { finished: picked('finished').length, old: 0, all: picked('all').length, waiting: 1, as_of: '2026-12-24T12:00:00Z' }
    else if (path.endsWith('/notifications/clear/')) {
      if (state.failClear) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
      state.cleared = picked(request.postDataJSON().scope)
      state.notifications = state.notifications.filter(item => !state.cleared.includes(item))
      body = { cleared: state.cleared.length, waiting: 1, batch: 'batch-1' }
    } else if (path.endsWith('/notifications/restore/')) {
      state.notifications = [...state.notifications, ...state.cleared]
      body = { restored: state.cleared.length }
    } else if (path.endsWith('/notifications/unread_count/')) body = { unread_count: unread() }
    else if (path.endsWith('/notifications/push-config/')) body = { available: false }
    else if (path.endsWith('/notifications/categories/')) body = []
    else if (path.endsWith('/notifications/stats/')) body = { total_count: state.notifications.length, unread_count: unread(), by_priority: {}, by_category: {} }
    else if (path.endsWith('/notifications/')) body = { results: state.notifications, count: state.notifications.length, next: null }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/tests/fixtures/approvals-notifications.html')
  await page.getByRole('link', { name: 'Open notifications' }).click()
  await expect(rows(page)).toHaveCount(4)
  return state
}
const rows = page => page.getByRole('button', { name: /^View notification:/ })
const dialog = page => page.getByRole('dialog', { name: 'Clear notifications' })
const open = page => page.getByRole('button', { name: 'Clear notifications', exact: true }).click()
const bell = page => page.locator('header').getByRole('button').first()

test('clearing shows the count first, keeps the waiting approval, updates the bell and can be undone', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 864 })
  const state = await prepare(page)
  await open(page)
  await expect(dialog(page)).toContainText('1 approval waiting for you will stay.')
  await expect(dialog(page).getByRole('button', { name: 'Clear 2 notifications' })).toBeEnabled()
  await page.screenshot({ path: testInfo.outputPath('clear-dialog.png') })
  await dialog(page).getByRole('radio', { name: /Older than 30 days/ }).check()
  await expect(dialog(page).getByRole('button', { name: 'Nothing to clear' })).toBeDisabled()
  await dialog(page).getByRole('radio', { name: /Reset inbox/ }).check()
  expect(state.writes).toEqual([])
  await dialog(page).getByRole('button', { name: 'Clear 3 notifications' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'View notification: Requisition needs your approval' })).toBeVisible()
  await expect(bell(page)).toContainText('1')
  await page.screenshot({ path: testInfo.outputPath('cleared.png') })
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(rows(page)).toHaveCount(4)
  await expect(bell(page)).toContainText('2')
  await expect(page.getByText('3 notifications cleared.')).toHaveCount(0)
  expect(state.writes).toEqual([
    { path: 'clear/', body: { scope: 'all', as_of: '2026-12-24T12:00:00Z' } }, { path: 'restore/', body: { batch: 'batch-1' } },
  ])
  expect(state.errors).toEqual([])
})

test('cancelling changes nothing and a failed clear keeps the inbox and says so', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const state = await prepare(page)
  await open(page)
  await expect(dialog(page).getByRole('button', { name: 'Clear 2 notifications' })).toBeEnabled()
  await page.screenshot({ path: testInfo.outputPath('clear-mobile.png') })
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  expect(state.writes).toEqual([])
  state.failClear = true
  await open(page)
  await dialog(page).getByRole('button', { name: 'Clear 2 notifications' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Nothing was changed')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(rows(page)).toHaveCount(4)
  expect(state.errors).toEqual([])
})
