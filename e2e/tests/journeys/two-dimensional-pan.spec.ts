import { test, expect, type Page } from '@playwright/test'
import {
  canvasBox,
  drawWall,
  expectWallCount,
  gotoEditor,
  selectors,
  selectWallTool,
} from './support'

// A plain primary-button drag on empty canvas in Select mode pans the view (ADR-0069),
// and Shift-drag still draws the selection marquee. The pan is verified the same 1:1 way
// as the middle-mouse pan (canvas-pan-alignment): pan a vertical wall sideways, then click
// where it landed. The middle-mouse path is covered separately; this proves the primary
// drag in the default Select tool.
//
// Raw mouse coordinates here are always derived from a box measured AFTER hovering the
// gesture's start point through the locator, so a box cached before the hover never aims the
// gesture at a stale spot. The plan stage takes the size of its pane and nothing in the main
// pane scrolls for it (ADR-0228), so the box stays where the hover found it.

test('a plain primary drag pans the view in Select mode', async ({ page }) => {
  await gotoEditor(page)
  const box = await canvasBox(page)

  // A vertical wall at x0, so a horizontal pan moves it to a column that was empty before.
  const x0 = box.width * 0.3
  await drawWall(page, { x: x0, y: box.height * 0.3 }, { x: x0, y: box.height * 0.6 })
  await expectWallCount(page, 1)

  await selectors.selectTool(page).click()

  // Primary-button drag starting on empty canvas (well right of the wall), to the right.
  const pan = box.width * 0.25
  await selectors.planCanvas(page).hover({ position: { x: box.width * 0.6, y: box.height * 0.5 } })
  const live = await canvasBox(page)
  await page.mouse.down()
  await page.mouse.move(live.x + box.width * 0.6 + pan, live.y + box.height * 0.5, { steps: 10 })
  await page.mouse.up()

  // A correct 1:1 pan moves the wall right by exactly `pan`, so it now sits at x0 + pan.
  // Clicking that column selects the wall, which proves a pan happened (not a marquee that
  // would have cleared the selection, and not a drawn wall).
  await selectors.planCanvas(page).click({ position: { x: x0 + pan, y: box.height * 0.45 } })
  await expect(page.getByRole('textbox', { name: /thickness/i })).toBeVisible()
})

async function shiftDragMarqueeSelects(page: Page): Promise<void> {
  await gotoEditor(page)
  const box = await canvasBox(page)

  const x0 = box.width * 0.3
  await drawWall(page, { x: x0, y: box.height * 0.3 }, { x: x0, y: box.height * 0.6 })
  await expectWallCount(page, 1)

  await selectors.selectTool(page).click()

  // Shift held turns the drag into a marquee. The rectangle encloses both wall endpoints,
  // so the window-selection marquee picks the wall up.
  await page.keyboard.down('Shift')
  await selectors.planCanvas(page).hover({ position: { x: box.width * 0.2, y: box.height * 0.2 } })
  const live = await canvasBox(page)
  await page.mouse.down()
  await page.mouse.move(live.x + box.width * 0.4, live.y + box.height * 0.7, { steps: 10 })
  await page.mouse.up()
  await page.keyboard.up('Shift')

  await expect(page.getByRole('textbox', { name: /thickness/i })).toBeVisible()
}

test('a Shift-drag still draws a marquee that selects', async ({ page }) => {
  await shiftDragMarqueeSelects(page)
})

// A window too short for the old fixed-size stage (CI's fallback fonts inflate the chrome enough
// to do the same at the default size) used to make the first canvas click scroll the main pane,
// and a marquee aimed with coordinates cached before that scroll missed the wall. The stage now
// fits its pane and the pane never scrolls, so the marquee must keep selecting in a short window.
test.describe('with a short window, where the plan stage fits the smaller pane', () => {
  test.use({ viewport: { width: 1280, height: 560 } })

  test('a Shift-drag marquee still selects on the smaller stage', async ({ page }) => {
    await shiftDragMarqueeSelects(page)
  })
})

test('a spacebar pan keeps an in-progress wall run intact', async ({ page }) => {
  await gotoEditor(page)
  await selectWallTool(page)
  const box = await canvasBox(page)
  const canvas = selectors.planCanvas(page)

  // Start a wall run with one vertex; do not finish it.
  await canvas.click({ position: { x: box.width * 0.25, y: box.height * 0.3 } })

  // Spring-loaded pan: hold the spacebar, drag the view, release. The pan takes the
  // pointer before the wall tool and never touches the run, so the run survives.
  await page.keyboard.down('Space')
  await canvas.hover({ position: { x: box.width * 0.6, y: box.height * 0.6 } })
  const live = await canvasBox(page)
  await page.mouse.down()
  await page.mouse.move(live.x + box.width * 0.4, live.y + box.height * 0.6, { steps: 10 })
  await page.mouse.up()
  await page.keyboard.up('Space')

  // Placing the second vertex commits the segment (immediate-commit), which proves the
  // run continued through the pan rather than resetting to an empty tool.
  await canvas.click({ position: { x: box.width * 0.55, y: box.height * 0.55 } })
  await page.keyboard.press('Enter')
  await expectWallCount(page, 1)
})

// A click on the chip of a tool leaves the focus on the chip, and Space would press the focused
// chip. The hold pans all the same, and its release arms nothing else and draws nothing.
test('a spacebar pan right after the Wall tool is chosen moves the view and draws no wall', async ({
  page,
}) => {
  await gotoEditor(page)
  const box = await canvasBox(page)
  const x0 = box.width * 0.3
  await drawWall(page, { x: x0, y: box.height * 0.3 }, { x: x0, y: box.height * 0.6 })
  await expectWallCount(page, 1)

  await selectors.selectTool(page).click()
  await selectWallTool(page)
  const pan = box.width * 0.25
  await page.keyboard.down('Space')
  await selectors.planCanvas(page).hover({ position: { x: box.width * 0.6, y: box.height * 0.7 } })
  const live = await canvasBox(page)
  await page.mouse.down()
  await page.mouse.move(live.x + box.width * 0.6 + pan, live.y + box.height * 0.7, { steps: 10 })
  await page.mouse.up()
  await page.keyboard.up('Space')

  await expect(page.getByRole('radio', { name: 'Wall', exact: true })).toBeChecked()
  await expectWallCount(page, 1)
  // The wall now stands one pan further to the right, so a click there selects it.
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: { x: x0 + pan, y: box.height * 0.45 } })
  await expect(page.getByRole('textbox', { name: /thickness/i })).toBeVisible()
  await expectWallCount(page, 1)
})
