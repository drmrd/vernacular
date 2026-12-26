import { test, expect, type Locator, type Page } from '@playwright/test'
import { webFontsSettled } from './journeys/support'
import {
  enterWalkReady,
  expectSameView,
  frameAfterChange,
  navButton,
} from './journeys/close-openings-support'
import { frameReader, mirroredFrame } from './frame-pixels'
import { dragFromCanvasCentre } from './live-pane-camera-drags'
import { waitForLiveViewReady } from './live-pane'
import { captureLiveFrame, chooseDrafting, waitForDrawnSceneChange } from './live-pane-frames'
import {
  drawnRoomCanvas,
  drawnRoomWithDoorCanvas,
  logReading,
  settledSceneCanvas,
  stableFrame,
} from './scene-helpers'

// Exercises the live three-dimensional pane's named camera presets (the nav toolbar's
// Top down, elevations, and Doorway buttons). Runs only in the GPU `scene-webgl`
// Playwright project (the config routes `scene-*.spec.ts` there) and self-skips without
// WebGPU, because the live pane renders through the WebGPU backend and otherwise shows a
// fallback message.
//
// The assertion is semantic, not a committed pixel baseline: the live view renders through
// the non-deterministic WebGPU backend (ADR-0045 explains why a WebGPU pixel baseline is
// not pinned). Each test settles the canvas to a stable frame, clicks a preset, settles
// again, and requires the frame to change.
//
// The floor journeys compare two frames of one run, never a baseline. Two floors hold the
// same room and door, so the Doorway view of the other floor must equal the one of Ground.
//
// The look journeys pin which room the Doorway view looks into: the room the door serves, in
// every view scope and whatever else stands on the floor. Equal frames show the same view, and
// a flipped swing must show a different one.

interface PlanPoint {
  readonly x: number
  readonly y: number
}

// The five clicks of a closed rectangle: four corners, then back on the first to close the loop.
function rect(from: PlanPoint, to: PlanPoint): PlanPoint[] {
  return [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }, from]
}

// The closed room and its door, in plan pixels.
const ROOM_CORNERS = rect({ x: 100, y: 120 }, { x: 300, y: 260 })
const DOOR_AT = { x: 200, y: 120 }

// A long building, an upper room at its east end with a door on the room's west wall, which
// faces the middle of the building.
const LONG_BUILDING = rect({ x: 40, y: 120 }, { x: 440, y: 260 })
const UPPER_ROOM = rect({ x: 320, y: 120 }, { x: 440, y: 260 })
const INNER_DOOR_AT = { x: 320, y: 190 }

// A house with a door on its east wall. The outbuilding stands east of it and takes the place
// of the upper room above.
const HOUSE = rect({ x: 40, y: 120 }, { x: 200, y: 260 })
const HOUSE_DOOR_AT = { x: 200, y: 190 }
const OUTBUILDING = UPPER_ROOM

// A partition across the long building makes two unequal rooms, with a door between them.
const PARTITION = [
  { x: 180, y: 120 },
  { x: 180, y: 260 },
]
const PARTITION_DOOR_AT = { x: 180, y: 190 }

// Two frames of a view that turned are far apart. The floor is a mean channel difference (0..255)
// well above the noise of two frames of one view, and well below what a turned view reads.
const DIFFERENT_VIEW_MEAN_FLOOR = 10
const READING_DIGITS = 3

// The share of pixels that may differ between a level frame of a symmetric house and its mirror
// image: the drafting light gives the two long walls different tones, and lines move by a pixel.
const LEVEL_CHANGED_FRACTION_LIMIT = 0.03

// The tests that draw several rooms or floors take several settled frames of the live view. A
// software renderer draws each frame slowly, and the default time limit is too short there.
const SLOW_RENDERER_TIMEOUT_MS = 120_000

// The floor buttons of the switcher. `exact` matters: "Ground" also matches "Underground levels".
function floorButton(page: Page, name: string): Locator {
  return page.getByRole('navigation', { name: 'Floors' }).getByRole('button', { name, exact: true })
}

// Opens the editor, waits until the web fonts have settled, so that no late face moves the plan
// canvas under a pointer action, and selects Drafting before the pane first mounts. The cases are
// about the camera and not about a style, and a project opens in daylight, which draws slowly
// under a software renderer.
async function openEditor(page: Page): Promise<void> {
  await page.goto('/')
  await webFontsSettled(page)
  await chooseDrafting(page)
}

// Opens the app on the plan view, where the plan stage has the whole viewport to draw on, and
// skips the test where the live pane has no WebGPU to render with. The plan stage takes the size
// of its pane, so the cases draw here and not in the narrow plan pane of the split view.
async function startOnPlan(page: Page): Promise<void> {
  await openEditor(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
}

// Shows every floor in the live view.
async function showWholeBuilding(page: Page): Promise<void> {
  const wholeBuilding = page.getByRole('button', { name: 'Whole building' })
  await wholeBuilding.click()
  await expect(wholeBuilding).toHaveAttribute('aria-pressed', 'true')
}

// Presses the inspector's Flip swing for the selected door, then waits until the pane has drawn
// the scene that holds the flipped door.
async function flipSelectedSwing(page: Page): Promise<void> {
  const flip = page.getByRole('button', { name: 'Flip swing' })
  await expect(flip).toBeVisible()
  await waitForDrawnSceneChange(page, () => flip.click())
}

// Picks the wall tool, clicks the given points on the plan, and waits until the plan lists the
// given number of rooms.
async function drawWalls(page: Page, points: readonly PlanPoint[], rooms: number): Promise<void> {
  const plan = page.getByLabel('Floor plan')
  await expect(plan).toBeVisible()
  await page.getByRole('radio', { name: 'Wall', exact: true }).click()
  for (const position of points) await plan.click({ position })
  await expect(page.getByRole('option', { name: /^Room \d+,/ })).toHaveCount(rooms)
}

// Picks the door tool, clicks once on a wall, and waits until the plan lists the given number of
// doors on the active floor.
async function placeDoor(page: Page, at: PlanPoint, doors: number): Promise<void> {
  await page.getByRole('radio', { name: 'Door', exact: true }).click()
  await page.getByLabel('Floor plan').click({ position: at })
  await expect(page.getByRole('option', { name: / wide$/ })).toHaveCount(doors)
}

// Picks the Select tool, which leaves the last placed door selected.
async function selectTool(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'Select', exact: true }).click()
}

// Picks the Select tool and clears the selection.
async function leaveTools(page: Page): Promise<void> {
  await selectTool(page)
  await page.keyboard.press('Escape')
}

// Draws the closed room and one door on the active floor, and waits until both are there.
async function drawRoomWithDoor(page: Page): Promise<void> {
  await drawWalls(page, ROOM_CORNERS, 1)
  await placeDoor(page, DOOR_AT, 1)
}

async function showFloor(page: Page, name: string): Promise<void> {
  await floorButton(page, name).click()
  await expect(floorButton(page, name)).toHaveAttribute('aria-pressed', 'true')
}

// The settled Doorway frame of the shown floor. The Top down step comes first so that the wait
// for a changed frame is safe: a Doorway frame may equal the frame before it, but never the
// top-down frame. Every caller reaches it through a helper that waits for the drawn revision.
async function doorwayFrame(page: Page, canvas: Locator): Promise<Buffer> {
  const settled = await stableFrame(canvas)
  await navButton(page, 'Top down').click()
  const topDown = await frameAfterChange(canvas, settled)
  await navButton(page, 'Doorway').click()
  return frameAfterChange(canvas, topDown)
}

// Reads the two frames over the whole canvas, prints the reading, and expects them to differ.
async function expectDifferentView(
  page: Page,
  label: string,
  frames: { first: Buffer; second: Buffer },
): Promise<void> {
  const reader = frameReader(page)
  const { mean, changedFraction } = await reader.difference(
    frames.first,
    frames.second,
    await reader.whole(frames.first),
  )
  logReading(
    label,
    `mean ${mean.toFixed(READING_DIGITS)} (floor ${DIFFERENT_VIEW_MEAN_FLOOR}), changed ${changedFraction.toFixed(READING_DIGITS)}`,
  )
  expect(mean, 'mean channel difference over the whole canvas').toBeGreaterThan(
    DIFFERENT_VIEW_MEAN_FLOOR,
  )
}

// A drag across the whole height of the canvas turns the orbit camera once around, so a quarter of
// the height is a quarter turn. The drag also goes up a little, which brings the camera down from
// straight above, so that the frame has an up and a down.
async function dragAQuarterTurn(page: Page, canvas: Locator): Promise<void> {
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('the 3D canvas has no bounding box')
  await dragFromCanvasCentre(page, 'left', { dx: box.height / 4, dy: -box.height / 8 })
}

// Expects the frame that the pane drew to match its own mirror image, left for right.
async function expectMirrorSymmetry(page: Page, label: string): Promise<void> {
  const frame = await captureLiveFrame(page)
  const reader = frameReader(page)
  const { changedFraction } = await reader.difference(
    frame,
    await mirroredFrame(page, frame),
    await reader.whole(frame),
  )
  logReading(
    `the mirror image of ${label}`,
    `changed ${changedFraction.toFixed(READING_DIGITS)} (limit ${LEVEL_CHANGED_FRACTION_LIMIT})`,
  )
  expect(changedFraction, 'fraction of pixels that differ from the mirror image').toBeLessThan(
    LEVEL_CHANGED_FRACTION_LIMIT,
  )
}

// Builds Ground and a second floor that hold the same room and door, shows Ground in the
// full-width 3D view, then returns the Doorway frame of Ground and the one of the other floor.
async function doorwayFramesOfTwoFloors(
  page: Page,
  other: { addButton: string; name: string },
): Promise<{ ground: Buffer; other: Buffer }> {
  await drawRoomWithDoor(page)
  await page.getByRole('button', { name: other.addButton, exact: true }).click()
  await showFloor(page, other.name)
  await drawRoomWithDoor(page)
  await leaveTools(page)
  await showFloor(page, 'Ground')
  const canvas = await settledSceneCanvas(page)
  await waitForLiveViewReady(page)
  const ground = await doorwayFrame(page, canvas)
  await waitForDrawnSceneChange(page, () => showFloor(page, other.name))
  return { ground, other: await doorwayFrame(page, canvas) }
}

test.describe('Live three-dimensional camera presets', () => {
  test.beforeEach(() => test.setTimeout(SLOW_RENDERER_TIMEOUT_MS))
  test('the top-down preset moves the live camera', async ({ page }) => {
    await openEditor(page)
    const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
    test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

    const canvas = await drawnRoomCanvas(page)
    const before = await stableFrame(canvas)

    await page.getByRole('button', { name: 'Top down' }).click()

    const after = await stableFrame(canvas)
    expect(after.equals(before)).toBe(false)
  })

  test('the doorway preset frames the model from an opening', async ({ page }) => {
    await openEditor(page)
    const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
    test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

    const canvas = await drawnRoomWithDoorCanvas(page)
    await expect(page.getByRole('button', { name: 'Doorway' })).toBeEnabled()
    const before = await stableFrame(canvas)

    await page.getByRole('button', { name: 'Doorway' }).click()

    const after = await stableFrame(canvas)
    expect(after.equals(before)).toBe(false)
  })

  test('the doorway preset looks through the door of an upper floor as it does on the ground floor', async ({
    page,
  }) => {
    await openEditor(page)
    const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
    test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

    const frames = await doorwayFramesOfTwoFloors(page, {
      addButton: 'Add floor',
      name: '2nd Floor',
    })

    await expectSameView(page, 'doorway view of 2nd Floor against Ground', {
      first: frames.ground,
      second: frames.other,
    })
  })

  test('the doorway preset looks through the door of a basement as it does on the ground floor', async ({
    page,
  }) => {
    await openEditor(page)
    const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
    test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')

    const frames = await doorwayFramesOfTwoFloors(page, {
      addButton: 'Add basement',
      name: 'Basement',
    })

    await expectSameView(page, 'doorway view of Basement against Ground', {
      first: frames.ground,
      second: frames.other,
    })
  })

  test('the doorway preset looks into the room from a door that faces the middle of the building in the whole-building view as in the floor view', async ({
    page,
  }) => {
    await startOnPlan(page)

    await drawWalls(page, LONG_BUILDING, 1)
    await page.getByRole('button', { name: 'Add floor', exact: true }).click()
    await showFloor(page, '2nd Floor')
    await drawWalls(page, UPPER_ROOM, 1)
    await placeDoor(page, INNER_DOOR_AT, 1)
    await leaveTools(page)
    const canvas = await settledSceneCanvas(page)
    await waitForLiveViewReady(page)
    const floorView = await doorwayFrame(page, canvas)
    await waitForDrawnSceneChange(page, () => showWholeBuilding(page))
    const buildingView = await doorwayFrame(page, canvas)

    await expectSameView(
      page,
      'doorway view of the inner door, whole building against floor view',
      {
        first: floorView,
        second: buildingView,
      },
    )
  })

  test('the doorway preset looks into the house from a door that faces an outbuilding on the same floor', async ({
    page,
  }) => {
    await startOnPlan(page)

    await drawWalls(page, HOUSE, 1)
    await placeDoor(page, HOUSE_DOOR_AT, 1)
    await leaveTools(page)
    let canvas = await settledSceneCanvas(page)
    await waitForLiveViewReady(page)
    const alone = await doorwayFrame(page, canvas)
    await page.getByRole('button', { name: 'Plan view' }).click()
    await drawWalls(page, OUTBUILDING, 2)
    await leaveTools(page)
    canvas = await settledSceneCanvas(page)
    const withOutbuilding = await doorwayFrame(page, canvas)

    await expectSameView(page, 'doorway view of the house door, with and without the outbuilding', {
      first: alone,
      second: withOutbuilding,
    })
  })

  test('the doorway preset turns into the other room when the swing of a door between two rooms is flipped', async ({
    page,
  }) => {
    await startOnPlan(page)

    await drawWalls(page, LONG_BUILDING, 1)
    await drawWalls(page, PARTITION, 2)
    await placeDoor(page, PARTITION_DOOR_AT, 1)
    await selectTool(page)
    const canvas = await settledSceneCanvas(page)
    await waitForLiveViewReady(page)
    const before = await doorwayFrame(page, canvas)
    await flipSelectedSwing(page)
    const after = await doorwayFrame(page, canvas)

    await expectDifferentView(
      page,
      'doorway view of the partition door, before against after Flip swing',
      {
        first: before,
        second: after,
      },
    )
  })
})

test.describe('The live camera after the top-down preset', () => {
  test.beforeEach(() => test.setTimeout(SLOW_RENDERER_TIMEOUT_MS))
  // After a quarter turn the camera looks along the long axis of a plain rectangular house, so a
  // level view shows the house as its own mirror image. A tilted horizon leans it to one side.
  test('the horizon is level in an orbit and in a walk that follow the top-down preset', async ({
    page,
  }) => {
    await startOnPlan(page)
    await drawWalls(page, ROOM_CORNERS, 1)
    await leaveTools(page)
    const canvas = await settledSceneCanvas(page)
    await waitForLiveViewReady(page)
    const settled = await stableFrame(canvas)
    await navButton(page, 'Top down').click()
    const topDown = await frameAfterChange(canvas, settled)

    await dragAQuarterTurn(page, canvas)
    await frameAfterChange(canvas, topDown)
    await expectMirrorSymmetry(page, 'an orbit after Top down')

    await enterWalkReady(page, canvas)
    await expectMirrorSymmetry(page, 'a walk after Top down')
  })
})
