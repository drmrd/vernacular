import { test, expect } from '@playwright/test'
import {
  canvasPoint,
  expectWallCount,
  gotoEditor,
  selectWallTool,
  selectors,
  webFontsSettled,
} from './journeys/support'

// Where the press-and-drag specs aim, in canvas pixels: a horizontal drag, then a corner below it.
const DRAG_START = { x: 120, y: 200 }
const DRAG_END = { x: 520, y: 200 }
const NEXT_CORNER = { x: 520, y: 360 }
const LAST_CORNER = { x: 120, y: 360 }
const DRAG_STEPS = 12
// A release this close to the press is a click that wobbled, not a drag.
const JITTER_PX = 2

test.describe('Wall-drawing proof of life', () => {
  test('draws a wall, autosaves it, and restores it after reload', async ({ page }) => {
    await gotoEditor(page)

    const canvas = page.getByLabel('Floor plan')

    await page.getByRole('radio', { name: 'Wall', exact: true }).click()
    await canvas.click({ position: { x: 120, y: 200 } })
    await canvas.click({ position: { x: 520, y: 200 } })
    // Finish the run with Enter so the buffered wall commits.
    await page.keyboard.press('Enter')

    await expect(page.getByText('All changes saved')).toBeVisible()
    await expect(page.getByRole('option', { name: /^Wall \d+,/ })).toHaveCount(1)

    await page.reload()

    await webFontsSettled(page)
    await expect(page.getByRole('option', { name: /^Wall \d+,/ })).toHaveCount(1)

    await page.getByRole('radio', { name: 'Select' }).click()
    // The restored document opens framed on its drawn content, so the wall's midpoint
    // now sits at the canvas center rather than at its draw-time coordinates.
    const restored = page.getByLabel('Floor plan')
    const box = await restored.boundingBox()
    if (!box) throw new Error('Floor plan canvas has no bounding box')
    await restored.click({ position: { x: box.width / 2, y: box.height / 2 } })
    await expect(page.getByRole('textbox', { name: /thickness/i })).toBeVisible()
  })

  test('draws a wall with a press, a drag, and a release, and restores it after reload', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectWallTool(page)

    const start = await canvasPoint(page, DRAG_START)
    const end = await canvasPoint(page, DRAG_END)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(end.x, end.y, { steps: DRAG_STEPS })
    await page.mouse.up()
    // The release placed the second corner; Enter ends the run that stays open after it.
    await page.keyboard.press('Enter')

    await expect(selectors.savedStatus(page)).toBeVisible()
    await expectWallCount(page, 1)

    await page.reload()

    await webFontsSettled(page)
    await expectWallCount(page, 1)
  })

  test('draws no wall when the pointer only jitters between press and release', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectWallTool(page)
    // With snapping on, the 12 px catch radius pulls a release this close back onto the
    // corner placed at the press, so no wall could appear even if the jitter counted as
    // a drag. Snapping off lets the release land 2 px away, where only the click
    // threshold keeps it from drawing a short wall.
    await page.keyboard.press('ControlOrMeta+Shift+S')

    const start = await canvasPoint(page, DRAG_START)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(start.x + JITTER_PX, start.y, { steps: 2 })
    await page.mouse.up()
    await page.keyboard.press('Escape')

    await expectWallCount(page, 0)
  })

  test('keeps the run open when a click follows a drag within the double-click window', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectWallTool(page)

    const start = await canvasPoint(page, DRAG_START)
    const end = await canvasPoint(page, DRAG_END)
    const next = await canvasPoint(page, NEXT_CORNER)
    const last = await canvasPoint(page, LAST_CORNER)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(end.x, end.y, { steps: DRAG_STEPS })
    await page.mouse.up()
    // No wait: the click lands well inside the 500 ms double-click window of the release.
    await page.mouse.click(next.x, next.y)
    // Only a run still open after that click draws a third wall here; had the click ended
    // the run, this corner would anchor a new run and the Enter would end it with no wall.
    await page.mouse.click(last.x, last.y)
    await page.keyboard.press('Enter')

    await expectWallCount(page, 3)
  })
})
