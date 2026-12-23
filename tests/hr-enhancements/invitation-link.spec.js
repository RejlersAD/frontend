import { test, expect } from '@playwright/test'

const HR_ACTIONS = { hr_onboarding: ['read'], hr_management: ['read', 'create'] }
const inviteButton = page => page.getByRole('button', { name: 'Create invitation link', exact: true })

async function setup(page, { actions = HR_ACTIONS, profileFails = false, denied = false, talent = false } = {}) {
  const state = { created: [], errors: [] }
  page.on('pageerror', error => state.errors.push(error.message))
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copiedInvitation = value } }, configurable: true }))
  await page.route('**/api/v1/**', route => route.fulfill({ json: { count: 0, next: null, results: [] } }))
  await page.route('**/rbac/users/me/**', route => profileFails
    ? route.fulfill({ status: 400, json: { detail: 'Unavailable' } })
    : route.fulfill({ json: { id: 'hr-browser-test', roles: [], module_actions: actions } }))
  await page.route('**/hr/recruitment-application-links/', route => {
    if (denied) return route.fulfill({ status: 403, json: { detail: 'You do not have create permission for this module.' } })
    state.created.push(route.request().postDataJSON())
    return route.fulfill({ status: 201, json: { id: 1, link: 'http://localhost:5173/candidate-forms#apply=synthetic-public-link', expires_at: '2026-12-01T12:00:00Z' } })
  })
  const profile = page.waitForResponse('**/rbac/users/me/**')
  await page.goto(`/tests/hr-enhancements/${talent ? 'talent' : 'lifecycle'}.html`)
  await expect(page.getByRole('heading', { name: talent ? 'Talent Acquisition' : 'Onboarding & Offboarding', exact: true })).toBeVisible()
  await profile
  return state
}

test('HR creates and copies a CV link from the onboarding page', async ({ page }) => {
  const state = await setup(page)
  await inviteButton(page).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Create invitation link', exact: true })).toBeVisible()
  await expect(dialog.getByRole('combobox')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Create link', exact: true }).click()
  await expect(dialog.getByLabel('Invitation link', { exact: true })).toHaveValue(/#apply=/)
  await dialog.getByRole('button', { name: 'Copy link', exact: true }).click()
  await expect(dialog.getByRole('status')).toHaveText('Link copied.')
  expect(await page.evaluate(() => window.copiedInvitation)).toContain('#apply=')
  expect(state.created).toEqual([{ kind: 'cv', opening: null }])
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(state.errors).toEqual([])
})

test('HR creates a Pre-Onboarding link without choosing a candidate or position', async ({ page }) => {
  const state = await setup(page)
  await inviteButton(page).click()
  await page.getByRole('radio', { name: 'Pre-Onboarding Employee Form', exact: true }).check()
  await page.getByRole('button', { name: 'Create link', exact: true }).click()
  await expect(page.getByLabel('Invitation link', { exact: true })).toHaveValue(/#apply=/)
  expect(state.created).toEqual([{ kind: 'pre_onboarding', opening: null }])
})

test('the action belongs to onboarding and is hidden on the Offboarding tab', async ({ page }) => {
  await setup(page)
  await page.getByRole('tab', { name: /^Onboarding/ }).click()
  await expect(inviteButton(page)).toBeVisible()
  await page.getByRole('tab', { name: /^Offboarding/ }).click()
  await expect(inviteButton(page)).toHaveCount(0)
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  await expect(inviteButton(page)).toBeVisible()
})

test('onboarding users without Human Resources create access are not offered the action', async ({ page }) => {
  await setup(page, { actions: { hr_onboarding: ['read', 'create'], hr_management: ['read'] } })
  await expect(inviteButton(page)).toHaveCount(0)
  await expect(page.getByText('Start workflow')).toBeVisible()
})

test('a failed profile check keeps the action and the server refusal is shown', async ({ page }) => {
  const state = await setup(page, { profileFails: true, denied: true })
  await inviteButton(page).click()
  await page.getByRole('button', { name: 'Create link', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('You do not have create permission')
  expect(state.created).toEqual([])
})

for (const [label, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  test(`${label} layout fits the header and dialog`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await setup(page)
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(await fits()).toBe(true)
    for (const button of await page.locator('.lw-heading-actions > *').all()) {
      const box = await button.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
    await page.screenshot({ path: testInfo.outputPath(`onboarding-${label}.png`) })
    await inviteButton(page).click()
    await expect(page.getByRole('button', { name: 'Create link', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(`invitation-${label}.png`) })
    expect(await fits()).toBe(true)
  })
}

test('Talent Acquisition offers the same link dialog as onboarding', async ({ page }) => {
  const state = await setup(page, { talent: true })
  for (const [form, kind] of [['Candidate CV Submission Form', 'cv'], ['Pre-Onboarding Employee Form', 'pre_onboarding']]) {
    await inviteButton(page).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('radio', { name: form, exact: true }).check()
    await dialog.getByRole('button', { name: 'Create link', exact: true }).click()
    await expect(dialog.getByLabel('Invitation link', { exact: true })).toHaveValue(/#apply=/)
    await dialog.getByRole('button', { name: 'Copy link', exact: true }).click()
    await expect(dialog.getByRole('status')).toHaveText('Link copied.')
    expect(state.created.at(-1)).toEqual({ kind, opening: null })
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
  expect(state.errors).toEqual([])
})

test('Talent Acquisition hides the link action without Human Resources create access', async ({ page }) => {
  await setup(page, { talent: true, actions: { hr_management: ['read'] } })
  await expect(inviteButton(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New Candidate', exact: true })).toBeVisible()
})

for (const [label, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  test(`Talent Acquisition ${label} layout fits the header and dialog`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await setup(page, { talent: true })
    for (const button of await page.locator('.ta-heading .ta-actions > *').all()) {
      const box = await button.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
    await page.screenshot({ path: testInfo.outputPath(`talent-${label}.png`) })
    await inviteButton(page).click()
    await expect(page.getByRole('button', { name: 'Create link', exact: true })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(`talent-invitation-${label}.png`) })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}
