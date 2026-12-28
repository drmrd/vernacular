import { test, expect } from '@playwright/test'
import { drawWall, expectWallCount, gotoEditor, selectors } from './support'

// The rename form of a saved scene takes the focus with its text selected. Before it did, the keys
// went to the plan, where Backspace deletes the selected wall.

test('renames a saved scene from the keyboard and keeps the selected wall', async ({ page }) => {
  await gotoEditor(page)
  const environment = page.getByRole('region', { name: /environment/i })
  await environment.getByLabel('Scene name').fill('Winter dusk')
  await environment.getByRole('button', { name: 'Save scene' }).click()
  const opener = environment.getByRole('button', { name: 'Rename Winter dusk' })
  await expect(opener).toBeVisible()

  await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: { x: 320, y: 200 } })
  const wall = selectors.wallProxy(page)
  await expect(wall).toHaveAttribute('aria-selected', 'true')

  await opener.focus()
  await page.keyboard.press('Enter')
  const name = environment.getByRole('textbox', { name: 'Rename Winter dusk' })
  await expect(name).toBeFocused()
  await page.keyboard.press('Backspace')
  await expect(name).toHaveValue('')
  await page.keyboard.type('Winter noon')
  await page.keyboard.press('Enter')

  // The button has the new name, and it has the focus.
  await expect(name).toHaveCount(0)
  await expect(environment.getByRole('button', { name: 'Rename Winter noon' })).toBeFocused()
  await expectWallCount(page, 1)
  await expect(wall).toHaveAttribute('aria-selected', 'true')
})
