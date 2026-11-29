import { test, expect, type Locator, type Page } from '@playwright/test'
import { selectionStatusOf, waitForLiveViewReady } from '../live-pane'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { drawnRoomCanvas, stableFrame } from '../scene-helpers'
import { frameAfterChange, navButton } from './close-openings-support'
import { gotoEditor } from './support'

// Issue #744: with Reveal interior at its default, When close, an exterior wall is solid from
// far away and fades as the camera comes close (ADR-0220). A click passes through a wall that is
// past halfway down its fade, so the selection under the center of the view shows which wall the
// view has open. This journey looks at the room from the north, turns the wheel toward the center
// until that click reaches the far wall, and turns it back until the near wall takes the click.
//
// The assertions are DOM semantics only and this spec commits no pixel baseline. It needs a real
// WebGPU adapter and follows the same self-skip policy as the other live-view journeys.

configureGpuChromiumOnMac()

const TEST_TIMEOUT_MS = 120_000
// The north wall of the shared room is the first one drawn, and the south wall the third.
const NEAR_WALL = 'Selected: Wall 1'
const FAR_WALL = 'Selected: Wall 3'
// One notch of the wheel toward the center. The opposite sign backs the camera away.
const WHEEL_STEP = -240
const MAX_WHEEL_STEPS = 80
const WHEEL_SETTLE_MS = 250

async function centerOf(canvas: Locator): Promise<{ x: number; y: number }> {
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('the 3D canvas has no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

interface WheelRun {
  wheelStep: number
  until: string
  maxSteps: number
}

// Turns the wheel one step at a time, clicking the center after each step, until the selection
// reads as `until`. Returns the number of steps taken.
async function wheelUntilSelected(page: Page, canvas: Locator, run: WheelRun): Promise<number> {
  const center = await centerOf(canvas)
  const seen: string[] = []
  await page.mouse.move(center.x, center.y)
  for (let step = 1; step <= run.maxSteps; step++) {
    await page.mouse.wheel(0, run.wheelStep)
    await page.waitForTimeout(WHEEL_SETTLE_MS)
    await page.mouse.click(center.x, center.y)
    const selected = await selectionStatusOf(page).innerText()
    seen.push(selected)
    if (selected === run.until) return step
  }
  throw new Error(
    `no "${run.until}" within ${run.maxSteps} wheel steps; saw: ${seen.join(', ') || 'nothing'}`,
  )
}

test('opens the near wall as the camera comes close and closes it as the camera backs away', async ({
  page,
}) => {
  test.setTimeout(TEST_TIMEOUT_MS)
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the wall-fade-by-distance journey')
  const canvas = await drawnRoomCanvas(page)
  await waitForLiveViewReady(page)

  const fromSouthEast = await stableFrame(canvas)
  await navButton(page, 'North').click()
  await frameAfterChange(canvas, fromSouthEast)
  const center = await centerOf(canvas)
  await page.mouse.click(center.x, center.y)
  await expect(selectionStatusOf(page)).toHaveText(NEAR_WALL)

  const stepsIn = await wheelUntilSelected(page, canvas, {
    wheelStep: WHEEL_STEP,
    until: FAR_WALL,
    maxSteps: MAX_WHEEL_STEPS,
  })

  // The near wall must take the click again before the camera is back where it started.
  await wheelUntilSelected(page, canvas, {
    wheelStep: -WHEEL_STEP,
    until: NEAR_WALL,
    maxSteps: stepsIn - 1,
  })
})
