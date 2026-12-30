import { test, expect, type Page } from '@playwright/test'
import { sampleCanvasColor } from '../canvas-patch'
import { frameReader } from '../frame-pixels'
import {
  chooseDrafting,
  liveSceneCanvas,
  settledLiveFrame,
  waitForDrawnSceneRevision,
  waitForLiveFrameDifferentFrom,
} from '../live-pane-frames'
import { chooseRevealInterior, waitForLiveViewReady } from '../live-pane'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import {
  boxOf,
  canvasBox,
  CLOSED_ROOM,
  drawClosedRoom,
  drawWall,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectors,
} from './support'

// The owner gives one of two rooms a floor color of its own. The other room follows the finish of
// all rooms on the floor, and each keeps its color when a wall is added outside and after a reload.
// The second test reaches the floor of a room by a click in the 3D view.

configureGpuChromiumOnMac()

// The live pane draws slowly on a loaded computer, and the default time limit is too short there.
const LIVE_PANE_TIMEOUT_MS = 120_000

const PARTITION_X = 350
const ROOM_MIDDLE_Y = (CLOSED_ROOM.top + CLOSED_ROOM.bottom) / 2
// The middles of the two rooms are this far apart as they are drawn.
const ROOM_SPACING_PX = 150
// From the middle of a room to a point of its floor that is clear of the label of the room.
const FLOOR_FROM_MIDDLE = { x: -40, y: 90 }
const PATCH_PX = 8
// A point of the plan with nothing drawn on it.
const EMPTY_PLAN = { x: 60, y: 60 }

const ROOM_FOLLOWS = 'This room uses the finish of all rooms on this floor.'
const OWN_FLOOR = 'This room has its own floor finish.'
const OWN_CEILING = 'This room has its own ceiling finish.'

const CODE_RANGE = 255

type PlanPoint = Readonly<{ x: number; y: number }>
type RoomSide = 'left' | 'right'

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const sameAsAllRooms = (page: Page) =>
  inspector(page).getByRole('button', { name: 'Same as all rooms' })
const pickColor = (page: Page, name: string) =>
  inspector(page).getByRole('button', { name, exact: true }).click()

async function choose(page: Page, group: string, name: string): Promise<void> {
  await choice(page, group, name).click()
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function drawTwoRooms(page: Page): Promise<void> {
  await drawClosedRoom(page)
  const { top, bottom } = CLOSED_ROOM
  await drawWall(page, { x: PARTITION_X, y: top }, { x: PARTITION_X, y: bottom })
  await expect(selectors.roomProxies(page)).toHaveCount(2)
}

// A point of the floor of each room on the canvas. The proxy of a room stands at its middle. A
// project that loads is fitted to the pane, so the points move and the scale changes then.
async function floorPoints(page: Page): Promise<Record<RoomSide, PlanPoint>> {
  const canvas = await canvasBox(page)
  const boxes = await Promise.all((await selectors.roomProxies(page).all()).map(boxOf))
  const [left, right] = boxes.sort((first, second) => first.x - second.x)
  if (left === undefined || right === undefined) throw new Error('the plan does not hold two rooms')
  const scale = (right.x - left.x) / ROOM_SPACING_PX
  const floorOf = (middle: PlanPoint) => ({
    x: middle.x - canvas.x + FLOOR_FROM_MIDDLE.x * scale,
    y: middle.y - canvas.y + FLOOR_FROM_MIDDLE.y * scale,
  })
  return { left: floorOf(left), right: floorOf(right) }
}

async function selectRoom(page: Page, side: RoomSide): Promise<void> {
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: (await floorPoints(page))[side] })
  await expect(choice(page, 'Applies to', 'This room')).toHaveAttribute('aria-pressed', 'true')
}

async function clearTheSelection(page: Page): Promise<void> {
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(choice(page, 'Applies to', 'This room')).toHaveCount(0)
}

// The red, green, and blue codes of the plan at the point.
async function planColorAt(page: Page, point: PlanPoint): Promise<number[]> {
  const { width, height } = await canvasBox(page)
  const patch = { x: point.x / width, y: point.y / height, sizePx: PATCH_PX }
  const { r, g, b } = await sampleCanvasColor(page, selectors.planCanvas(page), patch)
  return [r, g, b].map((channel) => Math.round(channel * CODE_RANGE))
}

// The floor color of both rooms in the plan. It clears the selection first, because a selected room
// has a color of its own on top.
async function floorColors(page: Page): Promise<Record<RoomSide, number[]>> {
  await clearTheSelection(page)
  const { left, right } = await floorPoints(page)
  return { left: await planColorAt(page, left), right: await planColorAt(page, right) }
}

test('finishes one room and leaves its neighbor alone', async ({ page, browserName }) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )
  await gotoEditor(page)
  await drawTwoRooms(page)
  const bare = await floorColors(page)
  expect(bare.right).toEqual(bare.left)

  await selectRoom(page, 'left')
  await expect(inspector(page).getByText(ROOM_FOLLOWS)).toBeVisible()
  await pickColor(page, 'Oxblood')
  await expect(inspector(page).getByText(OWN_FLOOR)).toBeVisible()
  const leftFinished = await floorColors(page)
  expect(leftFinished.left).not.toEqual(bare.left)
  expect(leftFinished.right).toEqual(bare.right)

  // A ceiling does not show in the plan. The finish of all rooms shows in the right room alone.
  await selectRoom(page, 'left')
  await choose(page, 'Surface', 'Ceiling')
  await pickColor(page, 'Putty')
  await expect(inspector(page).getByText(OWN_CEILING)).toBeVisible()
  await choose(page, 'Applies to', 'All rooms on this floor')
  await choose(page, 'Surface', 'Floor')
  await pickColor(page, 'Slate Blue')
  await expect(choice(page, 'Applies to', 'All rooms on this floor')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const bothFinished = await floorColors(page)
  expect(bothFinished.left).toEqual(leftFinished.left)
  expect(bothFinished.right).not.toEqual(bare.right)
  expect(bothFinished.right).not.toEqual(bothFinished.left)

  await editAndWaitForTheSave(page, () =>
    drawWall(page, { x: 120, y: ROOM_MIDDLE_Y }, { x: CLOSED_ROOM.left, y: ROOM_MIDDLE_Y }),
  )
  await expect(selectors.roomProxies(page)).toHaveCount(2)
  expect(await floorColors(page)).toEqual(bothFinished)

  await reloadByScript(page)
  await expect(selectors.roomProxies(page)).toHaveCount(2)
  expect(await floorColors(page)).toEqual(bothFinished)
  await selectRoom(page, 'left')
  await expect(inspector(page).getByText(OWN_FLOOR)).toBeVisible()

  await sameAsAllRooms(page).click()
  await expect(inspector(page).getByText(ROOM_FOLLOWS)).toBeVisible()
  await expect(sameAsAllRooms(page)).toHaveCount(0)
  const following = await floorColors(page)
  expect(following).toEqual({ left: bothFinished.right, right: bothFinished.right })

  await selectors.undoButton(page).click()
  expect(await floorColors(page)).toEqual(bothFinished)
})

test('picks the floor of one room in the 3D view and targets that room alone', async ({ page }) => {
  test.setTimeout(LIVE_PANE_TIMEOUT_MS)
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the finish-one-room journey')
  await chooseDrafting(page)
  await drawTwoRooms(page)

  // The floor of the right room is where the 3D view changes with the color of that floor.
  await selectRoom(page, 'right')
  await pickColor(page, 'Oxblood')
  await selectors.viewModeButton(page, 'Split view').click()
  await waitForLiveViewReady(page)
  // The outside walls stand before the floor in this view, and a faded wall takes no click.
  await chooseRevealInterior(page, 'Always')
  await waitForDrawnSceneRevision(page)
  const dark = await settledLiveFrame(page)
  await pickColor(page, 'Warm White')
  await waitForLiveFrameDifferentFrom(page, dark, 'waiting for the 3D view to show the new color')
  const light = await settledLiveFrame(page)
  const slab = await frameReader(page).changedBox(dark, light)
  if (slab === null) throw new Error('the 3D view does not show the floor of the right room')

  await clearTheSelection(page)
  const pane = await boxOf(liveSceneCanvas(page).locator('canvas'))
  await page.mouse.click(pane.x + slab.x + slab.w / 2, pane.y + slab.y + slab.h / 2)

  await expect(choice(page, 'Applies to', 'This room')).toHaveAttribute('aria-pressed', 'true')
  await expect(choice(page, 'Surface', 'Floor')).toHaveAttribute('aria-pressed', 'true')
  // Only the right room has a finish of its own, so this is the room that the click found.
  await expect(inspector(page).getByText(OWN_FLOOR)).toBeVisible()
})
