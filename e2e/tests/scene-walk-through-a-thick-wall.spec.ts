import { test, expect, type Browser, type Page } from '@playwright/test'

import {
  expectSameView,
  holdWalkUntilStopped,
  openWithKey,
  walkToDoor,
} from './journeys/close-openings-support'
import { gotoEditor, selectors } from './journeys/support'
import { inspectorField, makeWallThick } from './journeys/thick-walls'
import { frameReader } from './frame-pixels'
import { waitForLiveViewReady } from './live-pane'
import { chooseDrafting } from './live-pane-frames'
import { logReading, settledSceneCanvas, stableFrame } from './scene-helpers'

// A walker in the live 3D preview opens the door in a wall two feet thick and walks through it. The
// walk ends in front of the south wall of the room, at the same place and with the same view as in
// a house whose walls are thin. A walker who stays in the doorway sees that wall from afar. The
// same holds for a closet door a foot and a half wide, which leaves the walker little room.
//
// Runs only in the `scene-webgl` Playwright project. CI has no graphics adapter for it, so it draws
// there through WebGL 2 on a software renderer.

const ROOM_CORNERS = [
  { x: 200, y: 160 },
  { x: 480, y: 160 },
  { x: 480, y: 400 },
  { x: 200, y: 400 },
  { x: 200, y: 160 },
]
// The door and the window face each other on the middle line of the room, where the walk goes.
const DOOR_AT = { x: 340, y: 160 }
const WINDOW_AT = { x: 340, y: 400 }
const ON_THE_NORTH_WALL = { x: 240, y: 160 }
// A foot and a half (457 mm), a common width for the closet door of an old house.
const NARROW_DOOR_FEET = 1.5

const WALKED_ON_FRACTION = 0.05
const READING_DIGITS = 3
const TWO_WALKS_TIMEOUT_MS = 180_000

async function drawHouse(page: Page): Promise<void> {
  const plan = selectors.planCanvas(page)
  await page.getByRole('radio', { name: 'Wall', exact: true }).click()
  for (const position of ROOM_CORNERS) await plan.click({ position })
  await expect(selectors.roomProxies(page)).toHaveCount(1)
  await page.getByRole('radio', { name: 'Door', exact: true }).click()
  await plan.click({ position: DOOR_AT })
  await page.getByRole('radio', { name: 'Window', exact: true }).click()
  await plan.click({ position: WINDOW_AT })
  await expect(page.getByRole('option', { name: / wide$/ })).toHaveCount(2)
}

async function keepTheHouseAsDrawn(): Promise<void> {}

const thickenTheNorthWall = (page: Page) => makeWallThick(page, ON_THE_NORTH_WALL)

async function narrowTheDoor(page: Page): Promise<void> {
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: DOOR_AT })
  const width = inspectorField(page, 'Width')
  await width.fill(String(NARROW_DOOR_FEET))
  await width.press('Enter')
  await expect(width).toHaveValue(String(NARROW_DOOR_FEET))
}

interface Walk {
  readonly atTheShutDoor: Buffer
  readonly atTheEnd: Buffer
}

// Draws the house, walks south up to the door in the north wall, opens it, and walks on until the
// walker stops. Each walk has a browser profile of its own, because a second walk goes on from
// where the last ended.
async function walkThroughTheDoor(
  browser: Browser,
  prepare: (page: Page) => Promise<void>,
): Promise<Walk> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await gotoEditor(page)
  await chooseDrafting(page)
  await drawHouse(page)
  await prepare(page)
  await selectors.selectTool(page).click()
  await page.keyboard.press('Escape')
  const canvas = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)
  await stableFrame(canvas)
  const atTheShutDoor = await walkToDoor(page, canvas)
  await openWithKey(page, canvas, atTheShutDoor)
  const atTheEnd = await holdWalkUntilStopped(page, canvas)
  await context.close()
  return { atTheShutDoor, atTheEnd }
}

// The walk went on past the door: its last view is not the one at the shut door.
async function expectWalkedOn(page: Page, { atTheShutDoor, atTheEnd }: Walk): Promise<void> {
  const reader = frameReader(page)
  const { changedFraction } = await reader.difference(
    atTheShutDoor,
    atTheEnd,
    await reader.whole(atTheShutDoor),
  )
  logReading(
    'the view at the shut door against the one at the end of the walk',
    `changed ${changedFraction.toFixed(READING_DIGITS)} (floor ${WALKED_ON_FRACTION})`,
  )
  expect(changedFraction).toBeGreaterThan(WALKED_ON_FRACTION)
}

async function skipWithoutWebGpu(page: Page): Promise<void> {
  await page.goto('/')
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
}

test('a walker opens the door in a thick wall and walks through it to the far wall', async ({
  browser,
  page,
}) => {
  test.setTimeout(TWO_WALKS_TIMEOUT_MS)
  await skipWithoutWebGpu(page)
  const thin = await walkThroughTheDoor(browser, keepTheHouseAsDrawn)
  const thick = await walkThroughTheDoor(browser, thickenTheNorthWall)

  await expectSameView(page, 'the end of the walk through a thin and through a thick wall', {
    first: thin.atTheEnd,
    second: thick.atTheEnd,
  })
  await expectWalkedOn(page, thick)
})

test('a walker opens a narrow closet door and walks through it to the far wall', async ({
  browser,
  page,
}) => {
  test.setTimeout(TWO_WALKS_TIMEOUT_MS)
  await skipWithoutWebGpu(page)
  const usual = await walkThroughTheDoor(browser, keepTheHouseAsDrawn)
  const narrow = await walkThroughTheDoor(browser, narrowTheDoor)

  await expectWalkedOn(page, narrow)
  // A walker who sticks in the open doorway has another view than at the shut door as well, so the
  // walk must also end where it does behind a door of the usual width.
  await expectSameView(page, 'the end of the walk through a usual and through a narrow door', {
    first: usual.atTheEnd,
    second: narrow.atTheEnd,
  })
})
