import { test, expect, type Browser, type Locator, type Page } from '@playwright/test'

import {
  expectSameView,
  frameAfterChange,
  holdWalkUntilStopped,
  enterWalkReady,
  navButton,
  standingWalker,
} from './journeys/close-openings-support'
import { armTool, gotoEditor, selectors } from './journeys/support'
import { frameReader } from './frame-pixels'
import { waitForLiveViewReady } from './live-pane'
import { chooseDrafting } from './live-pane-frames'
import { logReading, settledSceneCanvas, stableFrame } from './scene-helpers'

// A walker in the live 3D preview steps over a flat piece, such as a rug, and stops at a chimney
// stack. The walk goes straight at the north wall of a room from outside. A flat piece in the way
// leaves the end of the walk as it is, at the wall; a stack ends it earlier, with another view.
//
// Runs only in the GPU `scene-webgl` Playwright project and self-skips without WebGPU.

const ROOM_CORNERS = [
  { x: 200, y: 260 },
  { x: 400, y: 260 },
  { x: 400, y: 380 },
  { x: 200, y: 380 },
  { x: 200, y: 260 },
]
// On the middle line of the room, outside its north wall.
const IN_THE_WAY = { x: 300, y: 180 }
// Feet, the unit of a new project. The walker steps over what is at most 200 mm high.
const FLAT_HEIGHT = '0.1'
const STOPPED_EARLY_FRACTION = 0.02
const READING_DIGITS = 3
const THREE_WALKS_TIMEOUT_MS = 180_000

async function drawRoom(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'Wall', exact: true }).click()
  for (const position of ROOM_CORNERS) await selectors.planCanvas(page).click({ position })
  await expect(selectors.roomProxies(page)).toHaveCount(1)
}

// Walks south from the North view until the walker stops, and gives the frame it stops in.
async function endOfTheWalk(page: Page): Promise<Buffer> {
  await selectors.selectTool(page).click()
  await page.keyboard.press('Escape')
  const canvas: Locator = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)
  const settled = await stableFrame(canvas)
  await navButton(page, 'North').click()
  await frameAfterChange(canvas, settled)
  await enterWalkReady(page, canvas)
  await standingWalker(page, canvas)
  return holdWalkUntilStopped(page, canvas)
}

async function placeNothing(): Promise<void> {}

async function placeFlatPiece(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'Example chair' }).click()
  await selectors.planCanvas(page).click({ position: IN_THE_WAY })
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: IN_THE_WAY })
  const height = page.getByLabel('Height')
  await height.fill(FLAT_HEIGHT)
  await height.press('Enter')
  await expect(height).toHaveValue(FLAT_HEIGHT)
}

async function placeStack(page: Page): Promise<void> {
  await armTool(page, 'Chimney')
  await selectors.planCanvas(page).click({ position: IN_THE_WAY })
  await expect(page.getByRole('option', { name: 'Chimney 1' })).toHaveCount(1)
}

// Draws the room with one thing in the way of the walk, and gives the frame the walk ends in. Each
// walk has a browser profile of its own, because a second walk goes on from where the last ended.
async function endOfTheWalkPast(
  browser: Browser,
  place: (page: Page) => Promise<void>,
): Promise<Buffer> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await gotoEditor(page)
  await chooseDrafting(page)
  await drawRoom(page)
  await place(page)
  const end = await endOfTheWalk(page)
  await context.close()
  return end
}

test('a walker steps over a flat piece and stops at a chimney stack', async ({ browser, page }) => {
  test.setTimeout(THREE_WALKS_TIMEOUT_MS)
  await page.goto('/')
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
  const atTheWall = await endOfTheWalkPast(browser, placeNothing)

  await expectSameView(page, 'the end of the walk with and without a flat piece in the way', {
    first: atTheWall,
    second: await endOfTheWalkPast(browser, placeFlatPiece),
  })

  const reader = frameReader(page)
  const { changedFraction } = await reader.difference(
    atTheWall,
    await endOfTheWalkPast(browser, placeStack),
    await reader.whole(atTheWall),
  )
  logReading(
    'the end of the walk at the wall against the one at the stack',
    `changed ${changedFraction.toFixed(READING_DIGITS)} (floor ${STOPPED_EARLY_FRACTION})`,
  )
  expect(changedFraction).toBeGreaterThan(STOPPED_EARLY_FRACTION)
})
