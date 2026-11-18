import { test, expect, type Locator, type Page } from '@playwright/test'
import { join } from 'node:path'
import { frameReader, type Region } from '../frame-pixels'
import { LIVE_VIEW_READY } from '../live-pane'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { logReading, settledSceneCanvas, stableFrame } from '../scene-helpers'
import { gotoEditor } from './support'

// The fade-by-distance try-out (issue #744) is a local spike that is never merged. This
// check proves on the live WebGPU view that its controls respond: the panel is there only
// with `?fade-try-out=1`, the sample house is built, a far camera leaves the front walls
// solid and a close one fades them under "distance only", a slider changes the result
// without a reload, and the readout follows the camera. The opacity is read off the wall
// materials through the panel's readout (the per-frame hook reads the materials back after
// it writes them); one pixel comparison shows that the renderer draws the difference.
//
// Set FADE_TRY_OUT_SHOTS_DIR to save three screenshots of the live view for the reader.

configureGpuChromiumOnMac()
test.describe.configure({ mode: 'default' })
// A desktop window rather than the default 1280 x 720, so the panel leaves room for the view.
test.use({ viewport: { width: 1600, height: 1000 } })

const TEST_TIMEOUT_MS = 180_000
test.beforeEach(() => {
  test.setTimeout(TEST_TIMEOUT_MS)
})

const SUBJECT = 'the fade try-out check'
const SETTLED_CANVAS_MIN_HEIGHT = 200
const SLIDER_STEP_M = 0.5
const MM_PER_METRE = 1000
const WHEEL_STEP = -240
const MAX_WHEEL_STEPS = 80
const WHEEL_SETTLE_MS = 250
const DRAG_PX = 40
const DRAG_STEPS = 5
const FADED = 0.1
const PANEL_GAP_PX = 8

interface Reading {
  distanceMm: number
  opacity: number
  runs: number
  faded: number
  clickThrough: number
  engaged: boolean
}

function readoutOf(page: Page): Locator {
  return page.getByTestId('fade-try-out-readout')
}

async function reading(page: Page): Promise<Reading> {
  return readoutOf(page).evaluate((node: HTMLElement) => ({
    distanceMm: Number(node.dataset.distanceMm),
    opacity: Number(node.dataset.nearestRunOpacity),
    runs: Number(node.dataset.runCount),
    faded: Number(node.dataset.fadedRuns),
    clickThrough: Number(node.dataset.clickThroughRuns),
    engaged: node.dataset.engaged === 'true',
  }))
}

function log(label: string, value: Reading): void {
  logReading(label, JSON.stringify(value))
}

async function saveShot(target: Locator, name: string): Promise<void> {
  const dir = process.env.FADE_TRY_OUT_SHOTS_DIR
  if (dir === undefined || dir === '') return
  await target.screenshot({ path: join(dir, name) })
}

function pane(page: Page): Locator {
  return page.getByRole('region', { name: /3d preview/i })
}

// Sets a slider with the keyboard: Home takes it to 0, each arrow press adds one step.
async function setSlider(page: Page, name: RegExp, metres: number): Promise<void> {
  const slider = page.getByRole('slider', { name })
  await slider.focus()
  await page.keyboard.press('Home')
  for (let step = 0; step < Math.round(metres / SLIDER_STEP_M); step++) {
    await page.keyboard.press('ArrowRight')
  }
  await expect(slider).toHaveAttribute('aria-valuetext', `${metres.toFixed(1)} m`)
}

// The part of the canvas left of the panel, in canvas pixels, where frames are compared.
async function regionLeftOfPanel(page: Page, canvas: Locator): Promise<Region> {
  const canvasBox = await canvas.boundingBox()
  const panelBox = await page.getByRole('group', { name: 'Fade try-out' }).boundingBox()
  if (canvasBox === null || panelBox === null) throw new Error('no canvas or panel box')
  const w = Math.floor(panelBox.x - canvasBox.x - PANEL_GAP_PX)
  return { x: 0, y: 0, w, h: Math.floor(canvasBox.height) }
}

// Turns the wheel over the canvas, left of the panel, until the readout distance is at most
// `mm`. The orbit controls dolly toward the orbit target.
async function zoomUntilWithin(page: Page, canvas: Locator, mm: number): Promise<Reading> {
  const region = await regionLeftOfPanel(page, canvas)
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('no canvas box')
  await page.mouse.move(box.x + region.w / 2, box.y + region.h / 2)
  const seen: number[] = []
  for (let step = 0; step < MAX_WHEEL_STEPS; step++) {
    const now = await reading(page)
    seen.push(now.distanceMm)
    if (now.distanceMm <= mm) return now
    await page.mouse.wheel(0, WHEEL_STEP)
    await page.waitForTimeout(WHEEL_SETTLE_MS)
  }
  throw new Error(`the wheel did not bring the camera within ${mm} mm: ${seen.join(', ')}`)
}

// A short drag over the canvas, left of the panel. Measured on the live view: the wheel
// moves the camera only after a first drag has handed the camera to the user.
async function takeCamera(page: Page, canvas: Locator): Promise<void> {
  const region = await regionLeftOfPanel(page, canvas)
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('no canvas box')
  const x = box.x + region.w / 2
  const y = box.y + region.h / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + DRAG_PX, y, { steps: DRAG_STEPS })
  await page.mouse.up()
  await stableFrame(canvas)
}

async function openTryOut(page: Page): Promise<Locator> {
  await page.goto('/?fade-try-out=1')
  await guardLiveSceneSupport(page, SUBJECT)
  const canvas = pane(page).locator('canvas')
  await expect(canvas).toBeVisible()
  await expect
    .poll(async () => (await canvas.boundingBox())?.height ?? 0)
    .toBeGreaterThan(SETTLED_CANVAS_MIN_HEIGHT)
  await expect(page.locator(LIVE_VIEW_READY)).toBeAttached()
  await stableFrame(canvas)
  return canvas
}

test('opens the panel over the sample house and fades the front walls by distance', async ({
  page,
}) => {
  const canvas = await openTryOut(page)
  const panel = page.getByRole('group', { name: 'Fade try-out' })
  await expect(panel).toBeVisible()

  // The sample house is built in the live scene: its exterior runs are enrolled and its
  // entities have accessibility proxies.
  await expect.poll(async () => (await reading(page)).runs).toBeGreaterThan(5)
  await expect
    .poll(async () =>
      page.getByRole('listbox', { name: '3D entities' }).getByRole('option').count(),
    )
    .toBeGreaterThan(10)
  const today = await reading(page)
  log('direction only, as today, at the start', today)
  expect(today.engaged).toBe(true)
  expect(today.faded, 'today the walls that face the camera fade at any distance').toBeGreaterThan(
    0,
  )

  // Distance only with a 4 m threshold: from the starting camera every run is farther, so
  // every run is solid, the front walls included.
  await takeCamera(page, canvas)
  await page.getByRole('radio', { name: /^Distance only/ }).check()
  await setSlider(page, /^Fades at or closer than/, 4)
  await expect.poll(async () => (await reading(page)).faded).toBe(0)
  const far = await reading(page)
  log('distance only, threshold 4 m, far', far)
  expect(far.distanceMm).toBeGreaterThan(4 * MM_PER_METRE)
  expect(far.opacity).toBe(1)
  await expect(page.getByTestId('fade-try-out-settings')).toHaveText(
    /measure=run absolute, shape=threshold 4 m, combine=distance/,
  )
  await stableFrame(canvas)
  await saveShot(pane(page), 'fade-try-out-far-solid.png')

  // The wheel brings the camera within 3 m of the nearest run: the readout follows the
  // camera, and that run is drawn at the faded opacity, so a click passes through it.
  await zoomUntilWithin(page, canvas, 3 * MM_PER_METRE)
  await expect.poll(async () => (await reading(page)).opacity).toBe(FADED)
  const close = await reading(page)
  log('distance only, threshold 4 m, close', close)
  expect(close.distanceMm).toBeLessThan(far.distanceMm)
  expect(close.faded).toBeGreaterThan(0)
  expect(close.clickThrough).toBe(close.faded)
  const fadedFrame = await stableFrame(canvas)
  await saveShot(pane(page), 'fade-try-out-close-faded.png')

  // The same camera, with the threshold moved below the distance: solid again, no reload.
  await setSlider(page, /^Fades at or closer than/, 1)
  await expect.poll(async () => (await reading(page)).faded).toBe(0)
  const solidAgain = await reading(page)
  log('distance only, threshold 1 m, close', solidAgain)
  expect(solidAgain.opacity).toBe(1)
  const solidFrame = await stableFrame(canvas)
  const region = await regionLeftOfPanel(page, canvas)
  const difference = await frameReader(page).difference(fadedFrame, solidFrame, region)
  logReading('pixels, faded against solid, left of the panel', JSON.stringify(difference))
  expect(difference.changedFraction, 'the renderer draws the faded wall').toBeGreaterThan(0.01)

  await checkSmoothRangeAndMeasures(page, solidAgain)
})

// A smooth range around the present distance draws the nearest run part way, and a change of
// measure changes the distance the readout shows.
async function checkSmoothRangeAndMeasures(page: Page, at: Reading): Promise<void> {
  const metres = at.distanceMm / MM_PER_METRE
  await page.getByRole('radio', { name: /^Smooth range/ }).check()
  await setSlider(page, /^Fully faded at or closer than/, 0)
  await setSlider(page, /^Solid at or farther than/, Math.ceil(metres) + 2)
  await expect.poll(async () => (await reading(page)).opacity).toBeLessThan(1)
  const partway = await reading(page)
  log('distance only, smooth range, close', partway)
  expect(partway.opacity).toBeGreaterThan(FADED)

  await page.getByRole('radio', { name: /^To the orbit target/ }).check()
  await expect.poll(async () => (await reading(page)).distanceMm).not.toBe(partway.distanceMm)
  const toTarget = await reading(page)
  log('measure to the orbit target', toTarget)
  await page.getByRole('radio', { name: /^To the building/ }).check()
  await expect.poll(async () => (await reading(page)).distanceMm).not.toBe(toTarget.distanceMm)
  log('measure to the building', await reading(page))

  // The panel in focus, for the reader: the chosen measure has the keyboard focus.
  await page.getByRole('radio', { name: /^To the building/ }).focus()
  await saveShot(pane(page), 'fade-try-out-panel-focus.png')
}

test('shows no panel without the parameter', async ({ page }) => {
  await gotoEditor(page)
  await guardLiveSceneSupport(page, SUBJECT)
  await settledSceneCanvas(page)
  await expect(page.locator(LIVE_VIEW_READY)).toBeAttached()
  await expect(page.getByRole('group', { name: 'Fade try-out' })).toHaveCount(0)
  await expect(readoutOf(page)).toHaveCount(0)
})
