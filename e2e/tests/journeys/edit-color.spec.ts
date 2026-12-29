import { test, expect } from '@playwright/test'
import { storedFinishes } from './stored-finishes'
import { gotoEditor, projectIdOfAddress, selectWallTool, selectors } from './support'

// Paint is contextual: selecting a wall reveals its finish section with the bound color picker.
// Picking a palette color dispatches the assignment. The color then shows as chosen, and the stored
// project holds it for the outside of the story, which a wall with no room around it targets first.
test('edits a surface color and it applies', async ({ page }) => {
  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)

  // Draw a wall so there is a surface to paint.
  await selectWallTool(page)
  const canvas = selectors.planCanvas(page)
  await canvas.click({ position: { x: 120, y: 200 } })
  await canvas.click({ position: { x: 520, y: 200 } })
  await page.keyboard.press('Enter')

  // Select the wall through its accessibility proxy.
  await selectors.selectTool(page).click()
  const proxy = page.getByRole('option', { name: /^Wall \d+,/ })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')

  // The contextual finish section appears for the selected wall.
  await expect(page.getByRole('group', { name: /wall face/i })).toBeVisible()

  // Picking a bundled palette color assigns that color.
  const id = await projectIdOfAddress(page)
  const sageGreen = page.getByRole('button', { name: 'Sage Green' })
  await expect(sageGreen).toHaveAttribute('aria-pressed', 'false')
  await sageGreen.click()
  await expect(sageGreen).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => storedFinishes(page, id)).toEqual(['story-exterior #9aa583'])
})
