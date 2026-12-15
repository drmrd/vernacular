import { test, expect, type Locator } from '@playwright/test'
import { webFontsSettled } from './journeys/support'
import { waitForLiveViewReady } from './live-pane'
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

const IDLE_OBSERVATION_MS = 1_500
const RESIZE_TIMEOUT_MS = 10_000
const RESIZED_VIEWPORT = { width: 900, height: 700 }

async function framesDrawn(canvas: Locator): Promise<number> {
  const count = await canvas.getAttribute('data-renderer-frames')
  if (count === null) throw new Error('the live canvas carries no frame count')
  return Number(count)
}

test('an idle live view in daylight draws no new frames until the pane changes size', async ({
  page,
}) => {
  await page.goto('/?e2e')
  await webFontsSettled(page)
  await guardLiveSceneSupport(page, 'the idle live view spec')

  const canvas = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)

  const before = await framesDrawn(canvas)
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
