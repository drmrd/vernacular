import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  boxOf,
  canvasBox,
  drawWall,
  drawWallAndWaitForSave,
  expectWallCount,
  gotoEditor,
  selectors,
} from './support'

// Issue #646: the plan stage takes the size of its pane. The canvas fills the plan area,
// nothing in the main pane scrolls for it, and a resize keeps the drawing under the same
// canvas-relative point (a resize never moves the viewport's scale or offset). Each reading
// is a box, an accessible state, or the scroll state of a box that must not scroll.

const WINDOW_NOMINAL = { width: 1280, height: 720 }
const WINDOW_SHORT = { width: 1280, height: 560 }
const WINDOW_NARROW = { width: 1000, height: 600 }
const WINDOW_LARGE = { width: 1400, height: 900 }
// Short enough that the plan area is smaller than the minimum stage, so the stage clamps.
const WINDOW_TINY = { width: 1280, height: 300 }

// The smallest stage the plan keeps (the stage never shrinks below it).
const MIN_STAGE = { width: 160, height: 120 }

// A horizontal wall near the top-left of the stage, inside the smallest stage that any
// window of this spec gives the plan or split pane, so each resize keeps it on the canvas.
const WALL_FROM = { x: 60, y: 90 }
const WALL_TO = { x: 260, y: 90 }
const WALL_MIDDLE = { x: 160, y: 90 }
const EMPTY_POINT = { x: 160, y: 200 }

// The Viewport landmark that holds the plan stage.
const viewportRegion = (page: Page) => page.getByRole('main', { name: 'Viewport' })
const zoomReadout = (page: Page) => page.getByRole('button', { name: 'Reset zoom to 100%' })
const thicknessField = (page: Page) => page.getByRole('textbox', { name: /thickness/i })

interface Box {
  x: number
  y: number
  width: number
  height: number
}

// Passes when the inner box lies within the outer box, give or take the slack in pixels.
function expectBoxInside(inner: Box, outer: Box, slack = 0): void {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - slack)
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - slack)
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + slack)
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + slack)
}

async function expectNoScroll(box: Locator): Promise<void> {
  const scroll = await box.evaluate((el) => ({
    top: el.scrollTop,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }))
  expect(scroll.scrollWidth).toBe(scroll.clientWidth)
  expect(scroll.scrollHeight).toBe(scroll.clientHeight)
  expect(scroll.top).toBe(0)
}

// How long the canvas may take to settle on its stage after a layout change.
const SETTLE_TIMEOUT_MS = 5_000

// The backing, rendered, and stage sizes in whole pixels, all read in one pass so that the
// app cannot change the layout between two of them.
async function canvasSizes(page: Page) {
  return selectors.planCanvas(page).evaluate((el) => {
    const canvas = el as HTMLCanvasElement
    const stage = canvas.closest('.plan-stage')
    if (stage === null) {
      throw new Error('the plan canvas has no stage')
    }
    const whole = ({ width, height }: { width: number; height: number }) => ({
      width: Math.floor(width),
      height: Math.floor(height),
    })
    return {
      backing: { width: canvas.width, height: canvas.height },
      rendered: whole(canvas.getBoundingClientRect()),
      stage: whole(stage.getBoundingClientRect()),
    }
  })
}

// Waits for the canvas to fill its stage with one backing pixel per rendered pixel. A resize
// across a layout breakpoint sizes the stage twice, so the first new canvas size may not last.
// The canvas has no CSS size of its own, so a stylesheet rule that stretched it would break
// the pixel match.
async function expectCanvasSettled(page: Page): Promise<void> {
  await expect(async () => {
    const { backing, rendered, stage } = await canvasSizes(page)
    expect(backing).toEqual(rendered)
    expect(backing).toEqual(stage)
  }).toPass({ timeout: SETTLE_TIMEOUT_MS })
}

// Draws the shared wall, switches to Select, and leaves nothing selected.
async function drawTheWall(page: Page): Promise<void> {
  await drawWall(page, WALL_FROM, WALL_TO)
  await expectWallCount(page, 1)
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: EMPTY_POINT })
  await expect(thicknessField(page)).toHaveCount(0)
}

// A click at the wall's canvas-relative middle selects it, and a click on empty canvas
// clears the selection again, so the next check starts from nothing selected.
async function expectWallAtSamePoint(page: Page): Promise<void> {
  const canvas = selectors.planCanvas(page)
  await canvas.click({ position: WALL_MIDDLE })
  await expect(thicknessField(page)).toBeVisible()
  await canvas.click({ position: EMPTY_POINT })
  await expect(thicknessField(page)).toHaveCount(0)
}

// Every step of a sweep changes the window width, so the canvas width has a change to wait for.
async function resizeTo(page: Page, size: { width: number; height: number }): Promise<void> {
  const before = await canvasBox(page)
  await page.setViewportSize(size)
  await expect.poll(async () => (await canvasBox(page)).width).not.toBe(before.width)
  await expectCanvasSettled(page)
}

test.describe('the canvas fits the viewport region', () => {
  for (const size of [WINDOW_NOMINAL, WINDOW_SHORT]) {
    test(`lies inside the Viewport region with one backing pixel per CSS pixel at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      await gotoEditor(page)
      await expectCanvasSettled(page)
      expectBoxInside(await canvasBox(page), await boxOf(viewportRegion(page)), 1)
    })
  }
})

test.describe('the main pane does not scroll for the plan stage', () => {
  for (const size of [WINDOW_NOMINAL, WINDOW_SHORT]) {
    test(`stays unscrolled after a canvas click and after scrollIntoView at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      await gotoEditor(page)
      await expectNoScroll(viewportRegion(page))

      await selectors.planCanvas(page).click({ position: EMPTY_POINT })
      await expectNoScroll(viewportRegion(page))

      await selectors.planCanvas(page).evaluate((el) => el.scrollIntoView())
      await expectNoScroll(viewportRegion(page))
      await expect(page.getByRole('group', { name: 'View mode' })).toBeInViewport()
    })
  }
})

test('keeps a drawn wall under the same canvas point across window resizes', async ({ page }) => {
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  await drawTheWall(page)
  await expect(zoomReadout(page)).toHaveText('100%')

  for (const size of [WINDOW_NARROW, WINDOW_LARGE, WINDOW_NOMINAL]) {
    await resizeTo(page, size)
    await expectWallAtSamePoint(page)
    await expect(zoomReadout(page)).toHaveText('100%')
  }
})

test('fits the plan pane in split view and keeps the wall at the same canvas point', async ({
  page,
}) => {
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  await drawTheWall(page)

  await selectors.viewModeButton(page, 'Split view').click()
  await expect(selectors.threeDRegion(page)).toBeVisible()
  await expectCanvasSettled(page)

  const pane = selectors
    .planCanvas(page)
    .locator('xpath=ancestor::*[contains(@class, "view-mode-viewport__pane")]')
  await expectNoScroll(pane)
  expectBoxInside(await canvasBox(page), await boxOf(pane), 1)
  await expectWallAtSamePoint(page)
})

test('narrows the canvas with an ArrowLeft on the splitter and keeps the wall at its point', async ({
  page,
}) => {
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  await drawTheWall(page)
  await selectors.viewModeButton(page, 'Split view').click()
  await expect(selectors.threeDRegion(page)).toBeVisible()
  await expectCanvasSettled(page)
  const before = await canvasBox(page)

  await page.getByRole('separator', { name: 'Resize panes' }).focus()
  await page.keyboard.press('ArrowLeft')

  await expect.poll(async () => (await canvasBox(page)).width).toBeLessThan(before.width)
  await expectCanvasSettled(page)
  await expectWallAtSamePoint(page)
})

test('keeps the wall at the same canvas point through Plan, 3D, Plan', async ({ page }) => {
  const failures: string[] = []
  page.on('pageerror', (error) => failures.push(error.message))
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  await drawTheWall(page)

  await selectors.viewModeButton(page, '3D view').click()
  await expect(selectors.planCanvas(page)).toHaveCount(0)
  await selectors.viewModeButton(page, 'Plan view').click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectCanvasSettled(page)
  await expectWallAtSamePoint(page)

  // The header zoom still answers while the plan stage is unmounted.
  await selectors.viewModeButton(page, '3D view').click()
  await expect(selectors.planCanvas(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await selectors.viewModeButton(page, 'Plan view').click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expect(zoomReadout(page)).not.toHaveText('100%')
  expect(failures).toEqual([])
})

test('keeps every wall inside the canvas after a reload of a saved plan at 1280x560', async ({
  page,
}) => {
  await page.setViewportSize(WINDOW_SHORT)
  await gotoEditor(page)
  await drawWallAndWaitForSave(page)
  await drawWall(page, { x: 60, y: 260 }, { x: 460, y: 260 })
  await expectWallCount(page, 2)
  await expect(selectors.savedStatus(page)).toBeVisible()

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectWallCount(page, 2)
  await expectCanvasSettled(page)

  const canvas = await canvasBox(page)
  for (const proxy of await selectors.wallProxies(page).all()) {
    expectBoxInside(await boxOf(proxy), canvas)
  }
})

test('holds the canvas at the minimum size and keeps the floors navigation in view at 1280x300', async ({
  page,
}) => {
  await page.setViewportSize(WINDOW_TINY)
  await gotoEditor(page)
  await expect(selectors.planCanvas(page)).toBeVisible()
  await expectCanvasSettled(page)
  const box = await canvasBox(page)
  expect(box.width).toBeGreaterThanOrEqual(MIN_STAGE.width)
  expect(box.height).toBe(MIN_STAGE.height)
  await expectNoScroll(viewportRegion(page))
  await expect(page.getByRole('navigation', { name: 'Floors' })).toBeInViewport()
})

// The annotation keeps the measured sizes in the report, because the split-view coordinates in
// scene-orbit-pivot-holds.spec.ts and close-openings-support.ts were chosen from them.
test('gives the plan pane a narrower canvas in split view than in plan view at 1280x720', async ({
  page,
}) => {
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  await expectCanvasSettled(page)
  const plan = await canvasBox(page)
  await selectors.viewModeButton(page, 'Split view').click()
  await expect(selectors.threeDRegion(page)).toBeVisible()
  await expectCanvasSettled(page)
  const split = await canvasBox(page)
  const measured = `plan ${plan.width}x${plan.height}, split ${split.width}x${split.height}`
  test.info().annotations.push({ type: 'measured stage size', description: measured })
  expect(plan.width).toBeGreaterThan(split.width)
})

// A header that wraps to a second row takes its height from the canvas below it, so the save
// status sits on the same row as the header actions at the nominal window size.
test('keeps the save status on the row of the header actions at 1280x720', async ({ page }) => {
  await page.setViewportSize(WINDOW_NOMINAL)
  await gotoEditor(page)
  const banner = page.getByRole('banner')
  const settings = await boxOf(banner.getByRole('button', { name: 'Settings', exact: true }))
  const status = await boxOf(banner.getByText('Ready', { exact: true }))

  const statusMiddle = status.y + status.height / 2
  expect(statusMiddle).toBeGreaterThanOrEqual(settings.y)
  expect(statusMiddle).toBeLessThanOrEqual(settings.y + settings.height)
})
