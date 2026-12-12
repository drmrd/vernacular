import { test, expect, type Page } from '@playwright/test'
import { drawWallAndWaitForSave, gotoEditor, selectors } from './support'

// The themed wrapper exposes the resolved theme as an attribute, so the spec reads that
// rather than a color.
const themedShell = (page: Page) => page.locator('.design-system-theme')

// The theme control lives in the Settings dialog, which the header's Settings button opens.
async function chooseTheme(page: Page, name: 'Light' | 'Dark'): Promise<void> {
  await page.getByRole('banner').getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings
    .getByRole('group', { name: 'Theme' })
    .getByRole('button', { name, exact: true })
    .click()
  await settings.getByRole('button', { name: 'Close', exact: true }).click()
}

// The first tab's saved project is the one used last. A project is open in one tab at a time,
// so the second tab finds it open, shows the Projects page, and offers a new project instead.
// That tab then shows the editor, and its settings are the same stored settings.
async function openEditorInSecondTab(page: Page): Promise<void> {
  await page.goto('/')
  await selectors.projectsPage(page).getByRole('button', { name: 'New project' }).click()
  await expect(selectors.planCanvas(page)).toBeVisible()
}

test.use({ colorScheme: 'light' })

test('shows a theme chosen in one tab in the other open tab without a reload', async ({
  context,
}) => {
  // Both pages come from one context, so they share the stored settings, as two tabs of one
  // browser do. Each page is ready and shows the light theme before anything changes.
  const firstTab = await context.newPage()
  await gotoEditor(firstTab)
  await drawWallAndWaitForSave(firstTab)
  const secondTab = await context.newPage()
  await openEditorInSecondTab(secondTab)
  await expect(themedShell(firstTab)).toHaveAttribute('data-theme', 'light')
  await expect(themedShell(secondTab)).toHaveAttribute('data-theme', 'light')

  await chooseTheme(firstTab, 'Dark')
  await expect(themedShell(firstTab)).toHaveAttribute('data-theme', 'dark')
  await expect(themedShell(secondTab)).toHaveAttribute('data-theme', 'dark')

  // The other direction: a change made in the second tab reaches the first one.
  await chooseTheme(secondTab, 'Light')
  await expect(themedShell(secondTab)).toHaveAttribute('data-theme', 'light')
  await expect(themedShell(firstTab)).toHaveAttribute('data-theme', 'light')
})
