import { test, expect } from '@playwright/test'

test.setTimeout(90000)

const model = { provider: 'anthropic', model_id: 'claude-opus-5-6', label: 'Claude (claude-opus-5-6)' }
const table = '| Item | Hours |\n|---|---|\n| Index | 80 |'
const answer = `## Estimate\n\n${table}\n\n\`\`\`radai_file\n{"format":"xlsx","name":"Sanu estimate"}\n\`\`\``

async function openChat(page) {
  const actor = { id: 41, username: 'made-up', first_name: 'Made', last_name: 'Up', email: 'made.up@example.test', is_active: true, is_superuser: true, roles: [{ id: 'r', code: 'super_admin', name: 'Super Administrator' }], modules: [{ code: 'radai_intelligence' }], module_actions: {} }
  await page.addInitScript(user => { localStorage.setItem('radai_access_token', 'isolated-token'); localStorage.setItem('radai_user_data', JSON.stringify(user)) }, actor)
  const access = { full: true, general_chat: true, create_projects: true, project_count: 1, visible: true }
  const project = { id: 701, name: 'Unit 100', description: '', folder: '', visibility: 'private', role: 'owner', owner_id: 41, chat_models: [], default_chat_model: '' }
  const seen = { uploads: 0, chats: 0, sent: [], files: [] }
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    if (path.endsWith('/rbac/users/me/')) return route.fulfill({ json: actor })
    if (path.endsWith('/users/check-first-login/')) return route.fulfill({ json: { must_reset_password: false } })
    if (path.includes('check-password-expiry')) return route.fulfill({ json: { is_expired: false, must_change_password: false, show_warning: false, days_until_expiry: 90 } })
    if (path.endsWith('/profile-completeness/')) return route.fulfill({ json: { is_complete: true, percentage: 100, missing_fields: [] } })
    if (path.endsWith('/ai-workspaces/access/')) return route.fulfill({ json: access })
    if (path.endsWith('/ai-workspaces/models/')) return route.fulfill({ json: { models: [model], default_model: model.model_id, scope: 'project', blocked_models: [] } })
    if (path.endsWith('/ai-workspaces/')) return route.fulfill({ json: { results: [project], access } })
    if (/\/ai-workspaces\/\d+\/$/.test(path)) return route.fulfill({ json: project })
    if (path.endsWith('/701/conversations/')) {
      if (request.method() === 'POST') seen.chats += 1
      return route.fulfill({ json: request.method() === 'POST' ? { id: 9, title: 'New conversation' } : { results: [] } })
    }
    if (path.endsWith('/attachments/')) {
      seen.uploads += 1
      const name = /filename="([^"]+)"/.exec(request.postDataBuffer().toString('latin1'))[1]
      if (name.startsWith('protected')) return route.fulfill({ status: 400, json: { file: ['This file is protected.'] } })
      return route.fulfill({ status: 201, json: { id: 50 + seen.uploads, name, size: 10, content_type: '', sha256: 'a', extracted_pages: 1, extraction_truncated: false } })
    }
    if (path.endsWith('/send/')) {
      sentRow(seen, request)
      return route.fulfill({ json: { conversation: { messages: [{ id: 1, role: 'user', content: 'Save it' }, { id: 2, role: 'assistant', content: answer, sources: [] }] } } })
    }
    if (path.endsWith('/messages/2/file/')) {
      seen.files.push([path, url.searchParams.get('type'), url.searchParams.get('design')])
      if (url.searchParams.get('type') === 'pdf') return route.fulfill({ status: 400, json: { detail: 'The file could not be created from this answer.' } })
      return route.fulfill({ body: 'file bytes', contentType: 'application/octet-stream' })
    }
    if (/\/ai-workspaces\/701\/(instructions|knowledge|members)\//.test(path)) return route.fulfill({ json: { results: [] } })
    if (/\/(ai-workspaces|file-replica|[a-z-]*(?:budget|key|credential)[a-z-]*)\//.test(path)) return route.fulfill({ status: 404, json: { detail: 'Not part of this check.' } })
    return route.fulfill({ json: { success: true, count: 0, results: [] } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/radai-intelligence', { waitUntil: 'commit' })
  await page.locator('.radai-ai-project-row').filter({ hasText: 'Unit 100' }).getByText('Unit 100').click({ timeout: 60000 })
  await expect(page.locator('.radai-ai-composer textarea')).toBeVisible()
  return seen
}
const sentRow = (seen, request) => seen.sent.push(request.postDataJSON())

const transfer = (page, names) => page.evaluateHandle(list => {
  const data = new DataTransfer()
  list.forEach(name => data.items.add(new File(['content'], name)))
  return data
}, names)

test('files dropped on the chat are attached and sent with the question', async ({ page }) => {
  const seen = await openChat(page)
  const dataTransfer = await transfer(page, ['Scope.docx', 'Index.xlsx', 'protected.docx', 'Old.xls', 'model.dwg'])
  const heading = page.locator('.radai-ai-hero-title')  // anywhere on the page, not only the message box
  await heading.dispatchEvent('dragenter', { dataTransfer })
  await expect(page.getByText('Drop files to attach them')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('drop.png') })
  await heading.dispatchEvent('drop', { dataTransfer })
  await expect(page.getByText('Drop files to attach them')).toHaveCount(0)
  const composer = page.locator('.radai-ai-composer')
  await expect(composer.getByText('Scope.docx')).toBeVisible()
  await expect(composer.getByText('Index.xlsx')).toBeVisible()
  await expect(composer.getByRole('alert')).toContainText('Save As > Excel Workbook (.xlsx)')
  await expect(composer.getByRole('alert')).toContainText("model.dwg: this type can't be read")
  await expect(composer.getByRole('alert')).toContainText('protected.docx: This file is protected.')
  expect([seen.chats, seen.uploads]).toEqual([1, 3])
  await page.screenshot({ path: test.info().outputPath('attached.png') })
  await composer.locator('textarea').fill('Compare them')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.locator('.radai-ai-answer-file')).toBeVisible()
  expect(seen.sent[0].attachment_ids).toEqual([51, 52])
})

test('an answer downloads as Excel, Word and PDF without showing the file block', async ({ page }) => {
  const seen = await openChat(page)
  await page.locator('.radai-ai-composer textarea').fill('Save it in Excel')
  await page.getByRole('button', { name: 'Send message' }).click()
  const card = page.locator('.radai-ai-answer-file')
  await expect(card).toContainText('Sanu estimate.xlsx')
  await expect(page.locator('.radai-ai-answer-card')).not.toContainText('radai_file')
  const [excel] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: 'Download Sanu estimate.xlsx' }).click()])
  expect(excel.suggestedFilename()).toBe('Sanu estimate.xlsx')
  const [word] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download answer as Word' }).click()])
  expect(word.suggestedFilename()).toBe('Sanu estimate.docx')
  await page.getByRole('button', { name: 'Download answer as PDF' }).click()
  await expect(page.getByText('The file could not be created from this answer.')).toBeVisible()
  expect(seen.files.map(row => row.slice(1))).toEqual([['xlsx', 'rejlers'], ['docx', 'rejlers'], ['pdf', 'rejlers']])
  expect(seen.files[0][0]).toContain('/ai-workspaces/701/conversations/9/')
  await page.screenshot({ path: test.info().outputPath('answer.png') })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.screenshot({ path: test.info().outputPath('answer-mobile.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
