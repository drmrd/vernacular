import { test, expect, type Locator, type Page } from '@playwright/test'
import { canvasBox, canvasPoint, webFontsSettled } from './support'

// A chimney stack moves like any other element: an arrow key nudges it, a drag moves it, and one
// undo takes back each move. The stack is observed through its proxy, which stands on it.

// The stack stands at the middle of the plan, a little below the roof's ridge line, once the
// plan has been fitted to the room under its roof.
const STACK_ON_THE_CANVAS = { x: 0.5, y: 0.69 }
const DRAG_OFFSET_PX = { x: 60, y: 0 }
const DRAG_STEPS = 8
// The drag snaps to the grid, so it lands a few pixels from the pointer's own offset.
const DRAG_TOLERANCE_PX = 10
const NUDGE_MIN_PX = 1

type Point = { x: number; y: number }

async function openPlantedProject(page: Page): Promise<void> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
  await page.goto('/')
  await webFontsSettled(page)
}

async function positionOf(proxy: Locator): Promise<Point> {
  const box = await proxy.boundingBox()
  if (box === null) throw new Error('the proxy has no bounding box')
  return { x: box.x, y: box.y }
}

async function stackPoint(page: Page): Promise<Point> {
  const box = await canvasBox(page)
  return canvasPoint(page, {
    x: box.width * STACK_ON_THE_CANVAS.x,
    y: box.height * STACK_ON_THE_CANVAS.y,
  })
}

async function dragStack(page: Page, offset: Point): Promise<void> {
  const start = await stackPoint(page)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + offset.x, start.y + offset.y, { steps: DRAG_STEPS })
  await page.mouse.up()
}

test.describe('Moving a chimney stack', () => {
  test('an arrow key nudges it, a drag moves it, and each move takes one undo', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    await openPlantedProject(page)
    const stack = page.getByRole('option', { name: 'Chimney 1' })
    const point = await stackPoint(page)
    await page.mouse.click(point.x, point.y)
    await expect(stack).toHaveAttribute('aria-selected', 'true')
    const home = await positionOf(stack)

    await page.keyboard.press('ArrowRight')
    await expect
      .poll(async () => (await positionOf(stack)).x - home.x)
      .toBeGreaterThan(NUDGE_MIN_PX)
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => positionOf(stack)).toEqual(home)

    await dragStack(page, DRAG_OFFSET_PX)
    await expect
      .poll(async () => Math.abs((await positionOf(stack)).x - home.x - DRAG_OFFSET_PX.x))
      .toBeLessThan(DRAG_TOLERANCE_PX)
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => positionOf(stack)).toEqual(home)
  })
})
