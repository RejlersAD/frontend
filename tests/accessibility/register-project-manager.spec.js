// Made-up people only: every API call is answered here, nothing reaches a server.
import { test, expect } from '@playwright/test'

test.setTimeout(240000) // the first page waits for a cold dev server

const PEOPLE = [
  { user_id: 11, name: 'Maya Example', label: 'Maya Example', email: 'maya@example.test', position: 'Project Manager', department: 'Projects' },
  { user_id: 12, name: 'Liam Example', label: 'Liam Example', email: 'liam@example.test', position: 'LOB (Level of Business)', department: 'Operations' },
]
const PROJECT = { id: 701, name: 'Unit 500 AI', description: '', folder: '', visibility: 'shared', role: 'owner', owner_id: 41, enterprise_project_id: 5, chat_models: [] }

async function openRegister(page, { typed = 'P. Earlier', canEdit = true, team = [], refuse = false } = {}) {
  const actor = { id: 41, username: 'made-up', first_name: 'Made', last_name: 'Up', email: 'made.up@example.test', is_active: true, is_superuser: true, roles: [{ id: 'r', code: 'super_admin', name: 'Super Administrator' }], modules: [{ code: 'radai_intelligence' }], module_actions: {} }
  const state = { typed, user: null, patches: [], errors: [] }
  page.on('pageerror', error => { state.errors.push(error.message); console.log('page error:', error.message, (error.stack || '').slice(0, 600)) })
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  const info = () => ({ kom_date: null, project_manager: team.map(p => p.name).join(', ') || state.typed, typed_project_manager: state.typed, team_project_managers: team, project_manager_user: state.user, source: 'standard', source_file: '' })
  const row = { doc_id: 'PRO-006', discipline: 'Process', title: 'P&IDs', needs: [], feeds_into: [], status: 'idc', status_label: 'IDC', rev: 'A', planned_finish: null, actual_issue: null, responsible: '', blocked_by: [], late: false, on_hold: false }
  await page.context().route('**/*', route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname
    if (!path.startsWith('/api/')) return ['127.0.0.1', 'localhost'].includes(url.hostname) ? route.continue() : route.fulfill({ status: 204, body: '' })
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path.endsWith('/rbac/users/me/')) return json(actor)
    if (path.endsWith('/users/check-first-login/')) return json({ must_reset_password: false })
    if (path.includes('check-password-expiry')) return json({ is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 })
    if (path.endsWith('/profile-completeness/')) return json({ is_complete: true, percentage: 100, missing_fields: [] })
    if (path.endsWith('/ai-workspaces/')) return json({ results: [PROJECT], access: { full: true, general_chat: true, create_projects: true, project_count: 1, visible: true } })
    if (path.endsWith('/ai-workspaces/access/')) return json({ full: true, general_chat: true, create_projects: true, project_count: 1, visible: true })
    if (path.endsWith('/ai-workspaces/usage/')) return json({}, 503)
    if (path.endsWith('/ai-workspaces/models/')) return json({ models: [], default_model: null })
    if (path.endsWith('/ai-workspaces/701/')) return json(PROJECT)
    if (path.endsWith('/project-pulse/')) return json({ linked: true, visible: false, reason: '' })
    if (path.endsWith('/activity/')) return json([])
    if (path.endsWith('/register/project-managers/')) return json({ results: PEOPLE, positions: ['Project Manager', 'LOB (Level of Business)'] })
    if (path.endsWith('/register/info/')) {
      const body = request.postDataJSON(); state.patches.push(body)
      if (refuse) return json({ project_manager_id: ['Choose an active RADAI user whose position is Project Manager or LOB (Level of Business).'] }, 400)
      if ('project_manager_id' in body) { state.user = PEOPLE.find(p => p.user_id === body.project_manager_id) || null; state.typed = state.user?.label || '' }
      return json(info())
    }
    if (path.endsWith('/701/register/')) return json({ can_edit: canEdit, project: { id: 5, name: 'Unit 500', code: 'U500' }, as_of: '2026-12-15', info: info(), rows: [row], server: null,
      statuses: [{ value: 'idc', label: 'IDC' }], summary: { planned: 0, actual: 40, spi: null, issued: 0, in_scope: 1, complete: 0, late: 0, holds: 0, due_soon: 0, dated: 0, disciplines: [] } })
    if (/ai-workspaces\/701\/(instructions|knowledge|members|conversations)\//.test(path)) return json({ results: [] })
    if (/\/(ai-workspaces|file-replica|[a-z-]*(?:budget|key|credential)[a-z-]*)\//.test(path)) return json({ detail: 'Not part of this check.' }, 404)
    return json({ success: true, count: 0, results: [] })
  })
  await page.goto('/radai-intelligence', { waitUntil: 'commit' })
  const tab = page.getByRole('tab', { name: /^Register/ })
  await page.getByRole('button', { name: 'Open Unit 500 AI overview and settings' }).click({ timeout: 200000 })
  await tab.click({ timeout: 20000 })
  await expect(page.getByText('PRO-006').first()).toBeVisible()
  return state
}

test('earlier typed name is kept, then replaced by searching eligible people', async ({ page }) => {
  const state = await openRegister(page)
  const field = page.getByRole('combobox', { name: 'Project Manager' })
  await expect(field).toHaveValue('P. Earlier')
  await expect(page.getByText(/The name is kept until you replace it/)).toBeVisible()
  await field.click()
  await expect(page.getByRole('listbox', { name: 'People who can be Project Manager' }).getByRole('option')).toHaveCount(2)
  await page.screenshot({ path: 'test-results-register-manager/open.png' })
  await field.fill('lob')
  await expect(page.getByRole('listbox', { name: 'People who can be Project Manager' }).getByRole('option')).toHaveCount(1)
  await field.press('Enter')
  await expect(field).toHaveValue('Liam Example')
  expect(state.patches).toEqual([{ project_manager_id: 12 }])
  await expect(page.getByText(/The name is kept until/)).toHaveCount(0)
  await page.screenshot({ path: 'test-results-register-manager/chosen.png' })
  await page.getByRole('button', { name: 'Clear Project Manager' }).click()
  await expect(field).toHaveValue('')
  expect(state.patches.at(-1)).toEqual({ project_manager_id: null })
  expect(state.errors).toEqual([])
})

test('typing a name that is not listed saves nothing', async ({ page }) => {
  const state = await openRegister(page)
  const field = page.getByRole('combobox', { name: 'Project Manager' })
  await field.click()
  await field.fill('Somebody Else')
  await expect(page.getByText('No one in the list matches.')).toBeVisible()
  await field.press('Enter')
  await field.press('Tab')
  await expect(field).toHaveValue('P. Earlier')
  expect(state.patches).toEqual([])
})

test('a refusal from the server is shown and the saved name stays', async ({ page }) => {
  await openRegister(page, { refuse: true })
  const field = page.getByRole('combobox', { name: 'Project Manager' })
  await field.click()
  await page.getByRole('option', { name: /Maya Example/ }).click()
  await expect(page.getByText(/Choose an active RADAI user whose position is/)).toBeVisible()
  await expect(field).toHaveValue('P. Earlier')
})

test('read-only people and the project team name see plain text', async ({ page }) => {
  await openRegister(page, { canEdit: false })
  await expect(page.getByText('P. Earlier')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Project Manager' })).toHaveCount(0)
})

test('the project team Project Manager still takes precedence, and phones do not overflow', async ({ page }) => {
  await openRegister(page, { team: [{ user_id: 13, name: 'Tara Example', email: 'tara@example.test' }] })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByText('Tara Example')).toBeVisible()
  await expect(page.getByText('from the project team')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
