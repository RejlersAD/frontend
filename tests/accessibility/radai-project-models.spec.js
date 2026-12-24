import { test, expect } from '@playwright/test'

test.setTimeout(90000)

const shot = (page, name) => page.screenshot({ path: test.info().outputPath(`${name}.png`) })
const claude = model_id => ({ provider: 'anthropic', model_id, label: `Claude (${model_id})` })
const saved = ['claude-sonnet-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'].map(claude)

async function openProject(page, modelMenu) {
  const actor = { id: 41, username: 'made-up', first_name: 'Made', last_name: 'Up', email: 'made.up@example.test', is_active: true, is_superuser: true, roles: [{ id: 'r', code: 'super_admin', name: 'Super Administrator' }], modules: [{ code: 'radai_intelligence' }], module_actions: {} }
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  const access = { full: true, general_chat: true, create_projects: true, project_count: 1, visible: true }
  page.on('pageerror', error => console.log('page error:', error.message, (error.stack || '').slice(0, 500)))
  const sent = []
  const project = { id: 701, name: 'Unit 100', description: '', folder: '', visibility: 'private', role: 'owner', owner_id: 41,
    chat_models: saved, default_chat_model: 'claude-opus-5-6' }
  await page.route('**/api/v1/**', route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    if (path.endsWith('/rbac/users/me/')) return route.fulfill({ json: actor })
    if (path.endsWith('/users/check-first-login/')) return route.fulfill({ json: { must_reset_password: false } })
    if (path.includes('check-password-expiry')) return route.fulfill({ json: { is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 } })
    if (path.endsWith('/profile-completeness/')) return route.fulfill({ json: { is_complete: true, percentage: 100, missing_fields: [] } })
    if (path.endsWith('/ai-workspaces/access/')) return route.fulfill({ json: access })
    if (path.endsWith('/ai-workspaces/usage/')) return route.fulfill({ status: 503, json: {} })
    if (path.endsWith('/ai-workspaces/models/catalog/')) return route.fulfill({ json: { providers: [], can_manage_keys: true, blocked_models: modelMenu.blocked_models,
      models: [...saved, claude('claude-haiku-5-5')].map((row, index) => ({ ...row, configured: index === 0, approved: index === 0 })) } })
    if (path.endsWith('/ai-workspaces/models/')) return route.fulfill({ json: url.searchParams.get('project') ? modelMenu : { models: [], default_model: null } })
    if (path.endsWith('/ai-workspaces/')) return route.fulfill({ json: { results: [project], access } })
    if (/\/ai-workspaces\/\d+\/$/.test(path)) return route.fulfill({ json: project })
    if (path.endsWith('/activity/')) return route.fulfill({ json: [] })
    if (path.endsWith('/project-pulse/')) return route.fulfill({ json: { linked: false, visible: false, reason: '' } })
    if (path.endsWith('/conversations/')) return route.fulfill({ json: request.method() === 'POST' ? { id: 9, title: 'New conversation' } : { results: [] } })
    if (path.endsWith('/send/')) {
      sent.push(request.postDataJSON())
      return route.fulfill({ json: { conversation: { messages: [{ id: 1, role: 'user', content: 'Hello' }, { id: 2, role: 'assistant', content: 'Project answer', sources: [] }] } } })
    }
    if (/\/ai-workspaces\/701\/(instructions|knowledge|members)\//.test(path)) return route.fulfill({ json: { results: [] } })
    if (/\/(ai-workspaces|file-replica|[a-z-]*(?:budget|key|credential)[a-z-]*)\//.test(path)) return route.fulfill({ status: 404, json: { detail: 'Not part of this check.' } })
    return route.fulfill({ json: { success: true, count: 0, results: [] } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/radai-intelligence', { waitUntil: 'commit' })
  await page.locator('.radai-ai-project-row').filter({ hasText: 'Unit 100' }).getByText('Unit 100').click({ timeout: 60000 })
  return sent
}

test('every model saved for the project can be picked and the choice is sent', async ({ page }) => {
  const sent = await openProject(page, { models: saved, default_model: 'claude-sonnet-5-5', scope: 'project', blocked_models: [] })
  const picker = page.getByRole('combobox', { name: 'Chat model' })
  await expect(picker.locator('option:not([disabled])')).toHaveCount(3)
  await picker.selectOption('claude-opus-5-6')
  await page.locator('.radai-ai-composer textarea').fill('Hello')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText('Project answer')).toBeVisible()
  expect([sent[0].provider, sent[0].model]).toEqual(['anthropic', 'claude-opus-5-6'])
})

test('saved models that are not approved are shown with the reason', async ({ page }) => {
  const blocked = saved.slice(1).map(row => ({ ...row, reason: 'policy', reason_label: 'Not approved by your organization', is_default: row.model_id === 'claude-opus-5-6' }))
  await openProject(page, { models: saved.slice(0, 1), default_model: 'claude-sonnet-5-5', scope: 'project', blocked_models: blocked })
  const picker = page.getByRole('combobox', { name: 'Chat model' })
  await expect(picker).toHaveValue('claude-sonnet-5-5')
  await expect(picker.locator('option[disabled]')).toHaveText(['Sonnet 5.6 · Not approved by your organization', 'Opus 5.6 · Not approved by your organization'])
  await expect(page.getByText(/2 models chosen for this project can't be used: Sonnet 5\.6, Opus 5\.6\./)).toContainText('project default')
  await shot(page, 'chat')

  await page.getByRole('button', { name: 'Open Unit 100 overview and settings' }).click()
  await page.getByRole('button', { name: 'Models', exact: true }).or(page.getByRole('tab', { name: 'Models', exact: true })).click()
  await expect(page.getByText(/2 of the 3 ticked models can't be used in chat/)).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /claude-opus-5-6/ })).toBeEnabled() // a saved one can still be removed
  await expect(page.getByRole('checkbox', { name: /claude-haiku-5-5/ })).toBeDisabled()
  await shot(page, 'models')
})
