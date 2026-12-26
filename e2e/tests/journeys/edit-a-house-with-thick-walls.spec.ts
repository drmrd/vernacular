import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  boxOf,
  canvasPoint,
  CLOSED_ROOM,
  drawClosedRoom,
  drawWall,
  expectWallCount,
  gotoEditor,
  selectors,
} from './support'
import { inspectorField, makeWallThick, PX_PER_FOOT, THICK_WALL_FEET } from './thick-walls'

// The outside walls of an old house are two feet thick and its partitions a few inches. The owner
// drags a corner of such a house past its door, picks a wall by the band near its outer face, and
// hangs a door there. A wall that gets too short for what it holds draws its window at the nearest
// place that fits, and that place is taken for a door. A door taller than its wall says so. A wall
// whose bay window had to give way can be cut and pasted.

// Near the outer face of a thick wall, far from its centerline, and still on the wall.
const OUTER_BAND_PX = (THICK_WALL_FEET * PX_PER_FOOT) / 2 - 4
const NORTH_WALL_Y = CLOSED_ROOM.top
const ON_THE_NORTH_WALL_X = 300
const PARTITION_X = 420
// How far the north-west corner of the house goes out, along the north wall.
const CORNER_MOVE_PX = 80

const LONE_WALL = { left: 160, right: 640, y: 260 }
const WINDOW_X = 260
// Where the right end of the lone wall goes. A window that stood past it is then drawn just inside
// it. A bay window still fits on the wall, but only where the window at the left stands.
const SHORTER_RIGHT = 460
const WINDOW_PAST_THE_NEW_END_X = 560
const JUST_INSIDE_THE_NEW_END_X = 425
const BAY_PAST_THE_NEW_END = { x: 520, y: 290 }
const BESIDE_THE_LEFT_END_PX = 10

const DRAG_STEPS = 10
const TALLER_THAN_THE_WALL = '10'
const LOWER_THAN_THE_WALL = '7'
const HEAD_NOTICE = 'The head is above the top of the wall, so the opening is cut off there.'

const openings = (page: Page) => page.getByRole('option', { name: / wide$/ })
const bays = (page: Page) => page.getByRole('option', { name: /^Bay window \d+,/ })
const firstWall = (page: Page) => page.getByRole('option', { name: /^Wall 1,/ })

// The middle of the one opening on the plan, in whole pixels of the page.
async function openingAt(page: Page): Promise<{ x: number; y: number }> {
  const proxy: Locator = openings(page)
  await expect(proxy).toHaveCount(1)
  const box = await boxOf(proxy)
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
}

async function clickPlan(page: Page, position: { x: number; y: number }): Promise<void> {
  await selectors.planCanvas(page).click({ position })
}

async function place(page: Page, tool: string, position: { x: number; y: number }): Promise<void> {
  await page.getByRole('radio', { name: tool, exact: true }).click()
  await clickPlan(page, position)
}

async function dragOnPlan(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  const start = await canvasPoint(page, from)
  const end = await canvasPoint(page, to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: DRAG_STEPS })
  await page.mouse.up()
}

// A house of four thick walls with a thin partition across it.
async function drawThickHouse(page: Page): Promise<void> {
  await drawClosedRoom(page)
  const { left, right, top, bottom } = CLOSED_ROOM
  const middle = (top + bottom) / 2
  await makeWallThick(page, { x: ON_THE_NORTH_WALL_X, y: top })
  await makeWallThick(page, { x: right, y: middle })
  await makeWallThick(page, { x: ON_THE_NORTH_WALL_X, y: bottom })
  await makeWallThick(page, { x: left, y: middle })
  await drawWall(page, { x: PARTITION_X, y: top }, { x: PARTITION_X, y: bottom })
  await expect(selectors.roomProxies(page)).toHaveCount(2)
}

async function drawLoneThickWall(page: Page): Promise<void> {
  const { left, right, y } = LONE_WALL
  await drawWall(page, { x: left, y }, { x: right, y })
  await expectWallCount(page, 1)
  await makeWallThick(page, { x: (left + right) / 2, y })
}

// Drags the right end of the lone wall in, which leaves the wall selected.
async function shortenLoneWall(page: Page): Promise<void> {
  const { left, right, y } = LONE_WALL
  await selectors.selectTool(page).click()
  await clickPlan(page, { x: left + BESIDE_THE_LEFT_END_PX, y })
  await expect(firstWall(page)).toHaveAttribute('aria-selected', 'true')
  const long = await firstWall(page).getAttribute('aria-label')
  await dragOnPlan(page, { x: right, y }, { x: SHORTER_RIGHT, y })
  await expect(firstWall(page)).not.toHaveAttribute('aria-label', long ?? '')
}

test.beforeEach(async ({ page }) => {
  await gotoEditor(page)
})

test('keeps a door in place while its thick wall is dragged by the start, and undoes the drag as one step', async ({
  page,
}) => {
  await drawThickHouse(page)
  await place(page, 'Door', { x: ON_THE_NORTH_WALL_X, y: NORTH_WALL_Y })
  const doorBefore = await openingAt(page)
  await selectors.selectTool(page).click()
  await clickPlan(page, { x: CLOSED_ROOM.right - PX_PER_FOOT, y: NORTH_WALL_Y })
  await expect(firstWall(page)).toHaveAttribute('aria-selected', 'true')
  const lengthBefore = (await firstWall(page).getAttribute('aria-label')) ?? ''

  await dragOnPlan(
    page,
    { x: CLOSED_ROOM.left, y: NORTH_WALL_Y },
    { x: CLOSED_ROOM.left - CORNER_MOVE_PX, y: NORTH_WALL_Y },
  )
  await expect(firstWall(page)).not.toHaveAttribute('aria-label', lengthBefore)
  expect(await openingAt(page)).toEqual(doorBefore)

  await selectors.undoButton(page).click()
  await expect(firstWall(page)).toHaveAttribute('aria-label', lengthBefore)
  expect(await openingAt(page)).toEqual(doorBefore)
})

test('selects a thick wall by the band near its outer face and hangs a door there', async ({
  page,
}) => {
  await drawThickHouse(page)
  const nearTheOuterFace = { x: ON_THE_NORTH_WALL_X, y: NORTH_WALL_Y - OUTER_BAND_PX }
  await selectors.selectTool(page).click()
  await page.keyboard.press('Escape')
  await expect(firstWall(page)).toHaveAttribute('aria-selected', 'false')

  await clickPlan(page, nearTheOuterFace)
  await expect(firstWall(page)).toHaveAttribute('aria-selected', 'true')

  await place(page, 'Door', nearTheOuterFace)
  await expect(openings(page)).toHaveCount(1)
})

test('refuses a door on a window that a shortened wall draws in another place', async ({
  page,
}) => {
  await drawLoneThickWall(page)
  await place(page, 'Window', { x: WINDOW_PAST_THE_NEW_END_X, y: LONE_WALL.y })
  await expect(openings(page)).toHaveCount(1)
  await shortenLoneWall(page)

  await place(page, 'Door', { x: JUST_INSIDE_THE_NEW_END_X, y: LONE_WALL.y })
  await expect(selectors.liveRegion(page)).toHaveText(
    'That would overlap an opening already in this wall',
  )
  await expect(openings(page)).toHaveCount(1)
})

test('notes a door that is taller than its wall and takes the note away with the height', async ({
  page,
}) => {
  await drawLoneThickWall(page)
  const at = { x: WINDOW_X, y: LONE_WALL.y }
  await place(page, 'Door', at)
  await selectors.selectTool(page).click()
  await clickPlan(page, at)
  const height = inspectorField(page, 'Height')
  await expect(page.getByText(HEAD_NOTICE)).toHaveCount(0)

  await height.fill(TALLER_THAN_THE_WALL)
  await height.press('Enter')
  await expect(page.getByText(HEAD_NOTICE)).toBeVisible()
  await expect(height).toHaveValue(TALLER_THAN_THE_WALL)

  await height.fill(LOWER_THAN_THE_WALL)
  await height.press('Enter')
  await expect(page.getByText(HEAD_NOTICE)).toHaveCount(0)
})

test('cuts and pastes a shortened wall whose bay window had to give way to its window', async ({
  page,
}) => {
  await drawLoneThickWall(page)
  await place(page, 'Window', { x: WINDOW_X, y: LONE_WALL.y })
  await place(page, 'Bay window', BAY_PAST_THE_NEW_END)
  await expect(bays(page)).toHaveCount(1)
  await shortenLoneWall(page)
  await expect(openings(page)).toHaveCount(1)

  await page.keyboard.press('ControlOrMeta+x')
  await expectWallCount(page, 0)
  await expect(openings(page)).toHaveCount(0)
  await expect(bays(page)).toHaveCount(0)

  await page.keyboard.press('ControlOrMeta+v')
  await expectWallCount(page, 1)
  await expect(openings(page)).toHaveCount(1)
  await expect(bays(page)).toHaveCount(1)
})
