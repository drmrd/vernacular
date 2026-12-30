import { test, expect, type Page } from '@playwright/test'
import { sampleCanvasColor } from '../canvas-patch'
import { storedFinishes } from './stored-finishes'
import {
  boxOf,
  canvasBox,
  CLOSED_ROOM,
  drawClosedRoom,
  drawWall,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
} from './support'

// The owner papers all walls of one of two rooms from the inner side of an outer wall, and the plan
// draws the paper along the walls of that room alone. The side of the partition toward that room
// then gets a color of its own, which is still there after a reload, and goes back to the finish of
// the room.

const PARTITION_X = 350
// The middles of the two rooms are this far apart as they are drawn.
const ROOM_SPACING_PX = 150
const HALF_A_ROOM = { width: 75, height: (CLOSED_ROOM.bottom - CLOSED_ROOM.top) / 2 }
// The middle of each wall of the two rooms, from the middle of the left room, as they are drawn.
const WALL_MIDDLES = {
  leftOuter: { x: -HALF_A_ROOM.width, y: 0 },
  leftTop: { x: 0, y: -HALF_A_ROOM.height },
  leftBottom: { x: 0, y: HALF_A_ROOM.height },
  partition: { x: HALF_A_ROOM.width, y: 0 },
  rightTop: { x: ROOM_SPACING_PX, y: -HALF_A_ROOM.height },
  rightBottom: { x: ROOM_SPACING_PX, y: HALF_A_ROOM.height },
  rightOuter: { x: ROOM_SPACING_PX + HALF_A_ROOM.width, y: 0 },
}
// From the middle of a room to a point of its floor that is clear of the label of the room.
const FLOOR_FROM_MIDDLE = { x: -40, y: 90 }
// A patch of this side holds a wall with what the plan draws beside both of its faces.
const PATCH_PX = 24
// A point of the plan with nothing drawn on it.
const EMPTY_PLAN = { x: 60, y: 60 }

// The walls in the order they are drawn: the top, right, bottom, and left of the outline, then the
// partition.
const LEFT_OUTER_WALL = 4
const PARTITION_WALL = 5
// The side of the partition toward the left room, and the side toward the right room.
const TOWARD_THE_LEFT_ROOM = 'B'
const TOWARD_THE_RIGHT_ROOM = 'A'

const PAPER = 'Striped wallpaper'
const OWN_COLOR = 'Oxblood'
const PAPERED = ['room-walls striped-wallpaper']
const PAPERED_BUT_ONE_SIDE = ['room-walls striped-wallpaper', 'wall-face #6e2b2b']

const OWN_SIDE = 'This wall keeps its own finish.'
const OWN_WALLS = 'This room has its own wall finish.'
const ONE_SIDE_DIFFERS = '1 wall face keeps its own finish.'

type Point = Readonly<{ x: number; y: number }>
type PlanColors = Record<keyof typeof WALL_MIDDLES, number[]>

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const covering = (page: Page, name: string) =>
  inspector(page).getByRole('group', { name: 'Wall covering' }).getByRole('radio', { name })
const colorChip = (page: Page, name: string) =>
  inspector(page).getByRole('button', { name, exact: true })

async function expectPressed(page: Page, group: string, name: string): Promise<void> {
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function choose(page: Page, group: string, name: string): Promise<void> {
  await choice(page, group, name).click()
  await expectPressed(page, group, name)
}

async function drawTwoRooms(page: Page): Promise<void> {
  await drawClosedRoom(page)
  const { top, bottom } = CLOSED_ROOM
  await drawWall(page, { x: PARTITION_X, y: top }, { x: PARTITION_X, y: bottom })
  await expect(selectors.roomProxies(page)).toHaveCount(2)
  await selectors.selectTool(page).click()
}

async function selectWall(page: Page, number: number): Promise<void> {
  const proxy = page.getByRole('option', { name: new RegExp(`^Wall ${number},`) })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

// Where a point stands on the canvas, given from the middle of the left room as the rooms are
// drawn. A project that loads is fitted to the pane, so the points move and the scale changes then.
async function canvasPointsFrom(page: Page): Promise<(offset: Point) => Point> {
  const canvas = await canvasBox(page)
  const boxes = await Promise.all((await selectors.roomProxies(page).all()).map(boxOf))
  const [left, right] = boxes.sort((first, second) => first.x - second.x)
  if (left === undefined || right === undefined) throw new Error('the plan does not hold two rooms')
  const scale = (right.x - left.x) / ROOM_SPACING_PX
  return (offset) => ({
    x: left.x - canvas.x + offset.x * scale,
    y: left.y - canvas.y + offset.y * scale,
  })
}

// The mean color of the plan around the middle of each wall. It clears the selection first,
// because the plan marks a selected wall.
async function planColors(page: Page): Promise<PlanColors> {
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(inspector(page).getByRole('group', { name: 'Applies to' })).toHaveCount(0)
  const pointFrom = await canvasPointsFrom(page)
  const { width, height } = await canvasBox(page)
  const colors: Partial<PlanColors> = {}
  for (const [wall, offset] of Object.entries(WALL_MIDDLES)) {
    const { x, y } = pointFrom(offset)
    const patch = { x: x / width, y: y / height, sizePx: PATCH_PX }
    const { r, g, b } = await sampleCanvasColor(page, selectors.planCanvas(page), patch)
    colors[wall as keyof PlanColors] = [r, g, b]
  }
  return colors as PlanColors
}

// Selects the left room by a click on its floor, and shows the finish of its walls.
async function showTheWallsOfTheLeftRoom(page: Page): Promise<void> {
  const pointFrom = await canvasPointsFrom(page)
  await selectors.planCanvas(page).click({ position: pointFrom(FLOOR_FROM_MIDDLE) })
  await expectPressed(page, 'Applies to', 'This room')
  await choose(page, 'Surface', 'Walls')
  await expect(covering(page, PAPER)).toBeChecked()
  await expect(inspector(page).getByText(OWN_WALLS)).toBeVisible()
}

test('papers the walls of one room, gives one wall another finish, and takes it back', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit fails to store a planted project and to read a stored one back',
  )

  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await drawTwoRooms(page)
  const id = await projectIdOfAddress(page)
  const bare = await planColors(page)

  await selectWall(page, LEFT_OUTER_WALL)
  // The outer wall has one letter, that of its inner side.
  const innerSide = inspector(page)
    .getByRole('group', { name: 'Wall face' })
    .getByRole('button', { name: /^[AB]$/ })
  await innerSide.click()
  await expect(innerSide).toHaveAttribute('aria-pressed', 'true')
  await expectPressed(page, 'Applies to', 'All walls of the room')
  await covering(page, PAPER).click()
  await expect(covering(page, PAPER)).toBeChecked()
  await expect.poll(() => storedFinishes(page, id)).toEqual(PAPERED)

  const papered = await planColors(page)
  for (const wall of ['leftOuter', 'leftTop', 'leftBottom', 'partition'] as const) {
    expect(papered[wall], wall).not.toEqual(bare[wall])
  }
  for (const wall of ['rightTop', 'rightBottom', 'rightOuter'] as const) {
    expect(papered[wall], wall).toEqual(bare[wall])
  }

  await selectWall(page, PARTITION_WALL)
  await choose(page, 'Wall face', TOWARD_THE_RIGHT_ROOM)
  await expect(covering(page, PAPER)).not.toBeChecked()
  await choose(page, 'Wall face', TOWARD_THE_LEFT_ROOM)
  await expect(covering(page, PAPER)).toBeChecked()
  await choose(page, 'Applies to', 'This wall')
  await covering(page, 'Plain color').click()
  await colorChip(page, OWN_COLOR).click()
  await expect(colorChip(page, OWN_COLOR)).toHaveAttribute('aria-pressed', 'true')
  // The option for all walls still shows the paper, and says that this wall differs.
  await choose(page, 'Applies to', 'All walls of the room')
  await expect(covering(page, PAPER)).toBeChecked()
  await expect(inspector(page).getByText(OWN_SIDE)).toBeVisible()
  await expect.poll(() => storedFinishes(page, id)).toEqual(PAPERED_BUT_ONE_SIDE)
  const oneSideDiffers = await planColors(page)
  expect(oneSideDiffers).toEqual({ ...papered, partition: oneSideDiffers.partition })
  expect(oneSideDiffers.partition).not.toEqual(papered.partition)

  await reloadByScript(page)
  await selectors.selectTool(page).click()
  await showTheWallsOfTheLeftRoom(page)
  await expect(inspector(page).getByText(ONE_SIDE_DIFFERS)).toBeVisible()
  const reloaded = await planColors(page)

  await selectWall(page, PARTITION_WALL)
  await choose(page, 'Wall face', TOWARD_THE_LEFT_ROOM)
  await expectPressed(page, 'Applies to', 'This wall')
  await expect(colorChip(page, OWN_COLOR)).toHaveAttribute('aria-pressed', 'true')
  await inspector(page).getByRole('button', { name: 'Same as the room' }).focus()
  await page.keyboard.press('Enter')
  await expect(choice(page, 'Applies to', 'All walls of the room')).toBeFocused()
  await expectPressed(page, 'Applies to', 'All walls of the room')
  await expect(covering(page, PAPER)).toBeChecked()
  await expect(inspector(page).getByText(OWN_SIDE)).toHaveCount(0)
  await expect.poll(() => storedFinishes(page, id)).toEqual(PAPERED)
  const takenBack = await planColors(page)
  expect(takenBack).toEqual({ ...reloaded, partition: takenBack.partition })
  expect(takenBack.partition).not.toEqual(reloaded.partition)

  await reloadByScript(page)
  await selectors.selectTool(page).click()
  await showTheWallsOfTheLeftRoom(page)
  await expect(inspector(page).getByText(ONE_SIDE_DIFFERS)).toHaveCount(0)
  await expect.poll(() => storedFinishes(page, id)).toEqual(PAPERED)
})
