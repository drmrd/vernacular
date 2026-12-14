import { test, expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { gotoEditor, selectors } from './support'

// A stair and a reference image are elements like any other: selecting one through its proxy and
// pressing Delete removes it, and one undo for each brings both back.

const underlayFixture = fileURLToPath(new URL('../../fixtures/underlay.png', import.meta.url))
const GROUND_FLOOR = 'Ground'

// Arm a tool from its chip, then move focus off the chip: a focused radio owns the arrow keys,
// so the window-level authoring keys would never see them.
async function armTool(page: Page, name: string): Promise<void> {
  await page.getByRole('radio', { name, exact: true }).click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function placeStairWithTheKeyboard(page: Page): Promise<void> {
  // A stair needs a floor above it to rise to, so add one and come back to Ground.
  await selectors.addFloorButton(page).click()
  await selectors.floorButton(page, GROUND_FLOOR).click()
  await armTool(page, 'Stairs')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Stair placed')
  await selectors.selectTool(page).click()
}

async function loadUnderlay(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Underlay' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Load image' }).click()
  await (await chooser).setFiles(underlayFixture)
}

// Selects the proxy with the keyboard, as a person who cannot point at the plan does, and deletes it.
async function selectAndDelete(page: Page, name: string): Promise<void> {
  const proxy = page.getByRole('option', { name })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Delete')
  await expect(proxy).toHaveCount(0)
}

test.describe('Deleting a stair and an underlay', () => {
  test('Delete removes each one, and two undo presses bring both back', async ({ page }) => {
    await gotoEditor(page)
    await placeStairWithTheKeyboard(page)
    await loadUnderlay(page)
    const stair = page.getByRole('option', { name: 'Stair 1' })
    const underlay = page.getByRole('option', { name: 'Underlay 1' })
    await expect(stair).toBeAttached()
    await expect(underlay).toBeAttached()

    await selectAndDelete(page, 'Stair 1')
    await selectAndDelete(page, 'Underlay 1')

    await page.keyboard.press('ControlOrMeta+z')
    await expect(underlay).toBeAttached()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(stair).toBeAttached()
    await expect(underlay).toBeAttached()
  })
})
