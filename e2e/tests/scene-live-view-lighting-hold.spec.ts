import { test, expect, type Page } from '@playwright/test'
import { webFontsSettled } from './journeys/support'
import {
  allowDaylightCaptureTimes,
  captureLiveFrame,
  chooseDrafting,
  chooseRealisticLighting,
  liveSceneCanvas,
  liveSceneRevisions,
  settledLiveFrame,
  waitForDrawnSceneRevision,
  waitForLiveCanvasReady,
} from './live-pane-frames'
import { FIRST_ROOM } from './live-pane-camera-drags'
import { waitForLiveViewReady } from './live-pane'

// Issue #1314: the live pane holds its first frame until the lighting has reported ready. The
// sky is its own chunk, and until it loads the daylight provider cannot draw the sky, so a
// frame drawn in that window would show the house on a plain background and then jump to the
// sky. This case holds the sky chunk (the suite blocks service workers, so the route sees every
// request) and reads what the pane advertises and draws while it waits.
//
// On a style switch the scene stays drawn, and the readiness markers go through the hold: the
// ready marker turns false and the drawn revision empties, while the harness marker stays true
// so the pane does not show its building overlay again. When the pane mounts again with the
// chunk still held, nothing counts: the harness marker is false, the revision is empty, and the
// canvas shows no house, so every pixel is the same. Once the chunk loads, the markers return
// and the first counted frame equals the frame the pane settles on, so nothing changes after it.
// That check does not read the sky itself: a pane that never drew the sky would settle on the
// same frame, so it proves the hold gave no later jump and not that the sky is on screen.
//
// The held capture waits until the renderer of the new mount has written its resource counts onto
// the canvas (the test-only probe behind ?e2e), which only happens after it has run a frame. A
// pane that had drawn nothing yet would look one color for that reason alone, so without this
// wait the pixel check could pass for the wrong reason. Those counts show the render loop runs,
// not what it drew, so the pixel check still reads whatever the loop drew.
//
// Like the neighbouring live-view specs it runs in the scene-webgl project and self-skips only
// without navigator.gpu.

const SKY_CHUNK = /\/assets\/SkyMesh-[^/]+\.js$/

interface HeldSkyChunk {
  // Resolves once the page has asked for the sky chunk.
  requested: Promise<void>
  // Lets the held request through.
  release: () => void
}

// Holds every response for the sky chunk until release() is called. Must run before goto.
async function holdSkyChunk(page: Page): Promise<HeldSkyChunk> {
  let release = (): void => {}
  let markRequested = (): void => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  const requested = new Promise<void>((resolve) => (markRequested = resolve))
  await page.route(SKY_CHUNK, async (route) => {
    markRequested()
    await released
    await route.continue()
  })
  return { requested, release }
}

// Serialized into the page: decodes a PNG data URL with the browser and says whether every
// pixel equals the first, so no image-decoding dependency is needed here.
async function decodesToOneColor(url: string): Promise<boolean> {
  const image = new Image()
  image.src = url
  await image.decode()
  const surface = document.createElement('canvas')
  surface.width = image.width
  surface.height = image.height
  const context = surface.getContext('2d')
  if (context === null) throw new Error('no 2d context for the frame surface')
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, image.width, image.height)
  const channels = 4
  for (let at = channels; at < data.length; at += channels) {
    for (let channel = 0; channel < channels; channel++) {
      if (data[at + channel] !== data[channel]) return false
    }
  }
  return true
}

async function isOneColor(page: Page, frame: Buffer): Promise<boolean> {
  return page.evaluate(decodesToOneColor, `data:image/png;base64,${frame.toString('base64')}`)
}

// Opens the split view on the empty floor and draws a closed room, in the drafting look. A project
// opens in daylight, whose first mount waits for the held sky chunk, so the Environment panel in
// the plan view selects Drafting before the live pane first mounts.
async function openSplitViewWithRoom(page: Page): Promise<void> {
  await page.goto('/?e2e=1')
  await webFontsSettled(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

  await chooseDrafting(page)
  await page.getByRole('button', { name: 'Split view' }).click()
  await waitForLiveCanvasReady(page)
  const plan = page.getByLabel('Floor plan')
  await expect(plan).toBeVisible()
  await page.getByRole('radio', { name: 'Wall', exact: true }).click()
  for (const position of FIRST_ROOM) await plan.click({ position })
  await expect(page.getByRole('option', { name: /^Room \d+,/ })).toHaveCount(1)
  await page.getByRole('radio', { name: 'Select', exact: true }).click()
  await page.keyboard.press('Escape')
}

// Leaves the split view for the plan view and comes back, which mounts the live pane again.
async function remountLivePane(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Plan view' }).click()
  await expect(liveSceneCanvas(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Split view' }).click()
}

test.describe('Live three-dimensional pane while the sky chunk loads', () => {
  test('keeps the first counted daylight frame unchanged once the sky chunk has loaded', async ({
    page,
  }) => {
    test.slow()
    allowDaylightCaptureTimes(page)
    const sky = await holdSkyChunk(page)
    await openSplitViewWithRoom(page)
    await waitForDrawnSceneRevision(page)

    await chooseRealisticLighting(page)
    await sky.requested
    await expect(page.locator('[data-live-view-ready="false"]')).toBeAttached()
    expect((await liveSceneRevisions(page)).drawn).toBeNull()
    await expect(liveSceneCanvas(page)).toHaveAttribute('data-harness-ready', 'true')
    await expect(page.getByText('Building the scene...')).toHaveCount(0)

    await remountLivePane(page)
    await expect(liveSceneCanvas(page).locator('canvas')).toHaveCount(1)
    await expect(liveSceneCanvas(page).locator('canvas')).toHaveAttribute(
      'data-renderer-geometries',
      /^\d+$/,
    )
    const held = await captureLiveFrame(page)
    await expect(liveSceneCanvas(page)).toHaveAttribute('data-harness-ready', 'false')
    expect((await liveSceneRevisions(page)).drawn).toBeNull()
    await expect(page.locator('[data-live-view-ready="false"]')).toBeAttached()
    expect(await isOneColor(page, held), 'the held pane drew more than its background').toBe(true)

    sky.release()
    await waitForLiveViewReady(page)
    await waitForDrawnSceneRevision(page)
    await expect(liveSceneCanvas(page)).toHaveAttribute('data-harness-ready', 'true')
    const first = await captureLiveFrame(page)
    expect(await isOneColor(page, first), 'the first counted frame is still blank').toBe(false)
    const settled = await settledLiveFrame(page)
    expect(first.equals(settled), 'the frame changed after the first counted frame').toBe(true)
  })
})
