import { test, expect, type Page } from '@playwright/test'
import {
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectWallTool,
  selectors,
} from './support'

// Paint is contextual: selecting a wall reveals its finish section with the bound color picker.
// Picking a palette color dispatches the assignment. The color then shows as chosen, and it is
// still chosen for the wall after a reload.

// Select the wall through its accessibility proxy.
async function selectTheWall(page: Page): Promise<void> {
  await selectors.selectTool(page).click()
  const proxy = page.getByRole('option', { name: /^Wall \d+,/ })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

test('edits a surface color and it applies', async ({ page }) => {
  await gotoEditor(page)

  // Draw a wall so there is a surface to paint.
  await selectWallTool(page)
  const canvas = selectors.planCanvas(page)
  await canvas.click({ position: { x: 120, y: 200 } })
  await canvas.click({ position: { x: 520, y: 200 } })
  await page.keyboard.press('Enter')

  await selectTheWall(page)

  // The contextual finish section appears for the selected wall.
  await expect(page.getByRole('group', { name: /wall face/i })).toBeVisible()

  // Picking a bundled palette color assigns that color.
  const sageGreen = page.getByRole('button', { name: 'Sage Green' })
  await expect(sageGreen).toHaveAttribute('aria-pressed', 'false')
  await editAndWaitForTheSave(page, () => sageGreen.click())
  await expect(sageGreen).toHaveAttribute('aria-pressed', 'true')

  await reloadByScript(page)
  await selectTheWall(page)
  await expect(sageGreen).toHaveAttribute('aria-pressed', 'true')
})
