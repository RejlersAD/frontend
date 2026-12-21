import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Consolidator guidance is a searchable Engineering-only Help knowledge base', async ({ page }) => {
  await page.goto('/tests/fixtures/hmb-contextual-help.html')
  await page.getByRole('button', { name: 'Open HMB Stream Table Consolidator help' }).click()

  const drawer = page.getByRole('dialog', { name: 'Help: HMB Stream Table Consolidator' })
  await expect(drawer).toBeVisible()
  await expect(drawer).toContainText('Engineering only')
  await expect(drawer.getByLabel('Search knowledge base')).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Consolidator workflow' })).toHaveAttribute('aria-current', 'page')
  await expect(drawer).toContainText('Add case workbooks')
  await expect(drawer).toContainText('Save project workbook')
  await expect(drawer).not.toContainText('HMB Extractor')

  await drawer.getByLabel('Search knowledge base').fill('PDF')
  await drawer.getByRole('button', { name: 'Formats and troubleshooting' }).click()
  await expect(drawer).toContainText('PDF case files are not supported here')

  const results = await new AxeBuilder({ page }).include('#contextual-help-drawer').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(results.violations).toEqual([])
})

test('Engineering Help closes with Escape and restores focus', async ({ page }) => {
  await page.goto('/tests/fixtures/hmb-contextual-help.html')
  const trigger = page.getByRole('button', { name: 'Open HMB Stream Table Consolidator help' })
  await trigger.click()
  await expect(page.getByRole('dialog', { name: 'Help: HMB Stream Table Consolidator' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Help: HMB Stream Table Consolidator' })).toHaveCount(0)
  await expect(trigger).toBeFocused()
})
