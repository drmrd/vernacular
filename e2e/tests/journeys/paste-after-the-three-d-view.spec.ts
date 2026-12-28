import { test, expect, type Page } from '@playwright/test'

import { drawWall, gotoEditor, selectors } from './support'

// A browser that lets a page write the system clipboard and refuses each read of it.
async function refuseClipboardReading(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: () => Promise.resolve(),
        readText: () => Promise.reject(new DOMException('Read refused', 'NotAllowedError')),
      },
    })
  })
}

test('pastes a wall that was copied before a visit to the 3D-only view', async ({ page }) => {
  await refuseClipboardReading(page)
  await gotoEditor(page)
  await drawWall(page, { x: 150, y: 200 }, { x: 480, y: 200 })
  await expect(selectors.wallProxies(page)).toHaveCount(1)
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: { x: 300, y: 200 } })
  await page.keyboard.press('ControlOrMeta+c')

  // The 3D-only view takes the plan off the page.
  await selectors.viewModeButton(page, '3D view').click()
  await expect(selectors.threeDRegion(page)).toBeVisible()
  await expect(selectors.planCanvas(page)).toHaveCount(0)
  await selectors.viewModeButton(page, 'Plan view').click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expect(selectors.wallProxies(page)).toHaveCount(1)

  await page.keyboard.press('ControlOrMeta+v')
  await expect(selectors.wallProxies(page)).toHaveCount(2)
})
