import { test, expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

import { boxOf, gotoEditor, selectors } from './support'

// A drag of the opacity slider of a reference image passes through many values. It is one step of
// the history: one undo gives back the opacity from before the drag. The browser says with its own
// `change` event that the drag is over, which only a real slider sends.

const underlayFixture = fileURLToPath(new URL('../../fixtures/underlay.png', import.meta.url))
const DRAG_STEPS = 12
// Where the drag begins and ends, as parts of the width of the slider.
const FROM = 0.7
const TO = 0.2

const underlayRow = (page: Page) => page.getByRole('group', { name: 'Underlay 1' })
const opacitySlider = (page: Page) => underlayRow(page).getByRole('slider', { name: 'Opacity' })

async function loadUnderlay(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Underlay' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Load image' }).click()
  await (await chooser).setFiles(underlayFixture)
  await expect(page.getByRole('option', { name: 'Underlay 1' })).toBeAttached()
}

async function showUnderlayRow(page: Page): Promise<void> {
  if (!(await underlayRow(page).isVisible())) {
    await page.getByRole('button', { name: 'Underlay' }).click()
  }
  await expect(underlayRow(page)).toBeVisible()
}

test('takes a whole drag of the opacity slider back with one undo', async ({ page }) => {
  await gotoEditor(page)
  await loadUnderlay(page)
  await showUnderlayRow(page)
  const slider = opacitySlider(page)
  const before = await slider.inputValue()

  const box = await boxOf(slider)
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * FROM, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * TO, y, { steps: DRAG_STEPS })
  await page.mouse.up()
  await expect(slider).not.toHaveValue(before)
  const after = await slider.inputValue()

  await selectors.undoButton(page).click()
  await showUnderlayRow(page)
  await expect(slider).toHaveValue(before)

  await selectors.redoButton(page).click()
  await showUnderlayRow(page)
  await expect(slider).toHaveValue(after)
})
