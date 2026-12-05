import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'

import { canvasBox, canvasPoint, gotoEditor, selectors } from './support'

const underlayFixture = fileURLToPath(new URL('../../fixtures/underlay.png', import.meta.url))

const DRAG_DISTANCE_RATIO = 0.1
const DRAG_STEPS = 8
const UNDERLAY_INTERIOR_PX = 90

test('shows the underlay moving before release, and one undo reverts the whole drag', async ({
  page,
}) => {
  await gotoEditor(page)
  await page.getByRole('button', { name: 'Underlay' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Load image' }).click()
  await (await chooser).setFiles(underlayFixture)

  const snapshot = (): Promise<string> =>
    selectors.planCanvas(page).evaluate((c) => (c as HTMLCanvasElement).toDataURL())

  // A loaded image lands at the plan origin, so a point inside that corner is on the underlay.
  const box = await canvasBox(page)
  const onUnderlay = { x: UNDERLAY_INTERIOR_PX, y: UNDERLAY_INTERIOR_PX }
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: onUnderlay })
  await expect.poll(snapshot).toBeTruthy()
  const beforePress = await snapshot()

  const start = await canvasPoint(page, onUnderlay)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + box.width * DRAG_DISTANCE_RATIO, start.y, { steps: DRAG_STEPS })

  // The button is still down, so only a live preview can have changed the canvas.
  await expect.poll(snapshot).not.toBe(beforePress)

  await page.mouse.up()
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(snapshot).toBe(beforePress)
})
