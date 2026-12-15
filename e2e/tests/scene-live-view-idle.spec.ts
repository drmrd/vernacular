import { test, expect, type Locator } from '@playwright/test'
import { drawWall, expectWallCount, webFontsSettled } from './journeys/support'
import { waitForLiveViewReady } from './live-pane'
import { waitForLiveCanvasReady } from './live-pane-frames'
import { guardLiveSceneSupport } from './live-webgpu'
import { settledSceneCanvas } from './scene-helpers'

// Issue #1579: the live pane draws a frame only when something changed, so an open view that
// nobody touches costs no GPU time. The renderer probe behind ?e2e (RendererMemoryProbe) counts
// the frames the renderer has drawn into data-renderer-frames on the live canvas. A pane that
// kept drawing while idle would show a rising count; a pane that stopped redrawing altogether
// would show a flat count even after a resize, so the resize is the positive control that
// proves the counter can move.
//
// The project opens in daylight, the default look, and the spec leaves it there on purpose.
//
// Runs only in the GPU `scene-webgl` Playwright project (the config routes `scene-*.spec.ts`
// there). The shared guard skips it on a runner with no WebGPU adapter or no WebGL 2 context,
// and E2E_REQUIRE_WEBGPU=1 turns that skip into a failure.

// The fixed waits are deliberate: idleness can only be observed by waiting and seeing that
// nothing happens.
const IDLE_OBSERVATION_MS = 1_500
const RESIZE_TIMEOUT_MS = 10_000
const RESIZED_VIEWPORT = { width: 900, height: 700 }
const SETTLE_POLL_MS = 500
const STEADY_PAIRS_REQUIRED = 2

async function framesDrawn(canvas: Locator): Promise<number> {
  const count = await canvas.getAttribute('data-renderer-frames')
  if (count === null) throw new Error('the live canvas carries no frame count')
  return Number(count)
}

// Waits until the count holds across consecutive reads half a second apart, so late work after a
// layout change cannot add a frame once the wait returns.
async function framesSettled(canvas: Locator): Promise<number> {
  let last = await framesDrawn(canvas)
  let steadyPairs = 0
  await expect
    .poll(
      async () => {
        await canvas.page().waitForTimeout(SETTLE_POLL_MS)
        const next = await framesDrawn(canvas)
        steadyPairs = next === last ? steadyPairs + 1 : 0
        last = next
        return steadyPairs >= STEADY_PAIRS_REQUIRED
      },
      { message: 'waiting for the live canvas to stop drawing', timeout: RESIZE_TIMEOUT_MS },
    )
    .toBe(true)
  return last
}

test('an idle live view in daylight draws no new frames until the pane changes size', async ({
  page,
}) => {
  await page.goto('/?e2e')
  await webFontsSettled(page)
  await guardLiveSceneSupport(page, 'the idle live view spec')

  const canvas = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)

  const before = await framesSettled(canvas)
  await page.waitForTimeout(IDLE_OBSERVATION_MS)
  const after = await framesDrawn(canvas)
  expect(after, 'frames drawn while nothing changed').toBe(before)

  await page.setViewportSize(RESIZED_VIEWPORT)
  await expect
    .poll(() => framesDrawn(canvas), {
      message: 'frames drawn after the pane changed size',
      timeout: RESIZE_TIMEOUT_MS,
    })
    .toBeGreaterThan(after)
})

test('a scene change redraws the live view and then it is idle again', async ({ page }) => {
  await page.goto('/?e2e')
  await webFontsSettled(page)
  await guardLiveSceneSupport(page, 'the idle live view spec')

  const canvas = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)
  await page.getByRole('button', { name: 'Split view' }).click()
  // Split view remounts the live pane, so the canvas locator now points at a new mount.
  await waitForLiveCanvasReady(page)
  await waitForLiveViewReady(page)
  const before = await framesSettled(canvas)

  // The plan is narrow in split view, so the wall stays inside it.
  await drawWall(page, { x: 100, y: 200 }, { x: 320, y: 200 })
  await expectWallCount(page, 1)

  await expect
    .poll(() => framesDrawn(canvas), {
      message: 'frames drawn after the scene changed',
      timeout: RESIZE_TIMEOUT_MS,
    })
    .toBeGreaterThan(before)
  const redrawn = await framesSettled(canvas)
  await page.waitForTimeout(IDLE_OBSERVATION_MS)
  expect(await framesDrawn(canvas), 'frames drawn after the redraw settled').toBe(redrawn)
})
