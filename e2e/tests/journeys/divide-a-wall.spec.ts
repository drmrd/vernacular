import { test, expect, type Page } from '@playwright/test'
import { sampleCanvasColor } from '../canvas-patch'
import { frameReader, type Region } from '../frame-pixels'
import { waitForLiveViewReady } from '../live-pane'
import {
  chooseDrafting,
  liveSceneCanvas,
  settledLiveFrame,
  waitForDrawnSceneRevision,
  waitForLiveFrameDifferentFrom,
} from '../live-pane-frames'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { storedAreas, storedFinishes } from './stored-finishes'
import {
  boxOf,
  canvasBox,
  drawClosedRoom,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
} from './support'

// The owner paints the walls of a room, adds a wainscot to them as an area, colors it, and types
// its two heights. The plan cuts the walls above the chair rail of a wainscot, so it draws the color
// of the area only once the area reaches that cut. Undo takes the heights back one at a time, redo
// gives them again, and the area is there after a reload. The second test, in the split view, clicks
// a point of a wall in 3D before and after the wainscot is raised past it.

configureGpuChromiumOnMac()

// The live pane draws slowly on a loaded computer, and the default time limit is too short there.
const LIVE_PANE_TIMEOUT_MS = 120_000
// The other color of the wainscot, so that a change of color shows where it lies in 3D.
const OTHER_COLOR = 'Sage Green'
// How far a drag in the 3D pane goes down to look into the room from above.
const ORBIT_PX = 140

const WALL_COLOR = 'Sage Green'
const AREA_COLOR = 'Oxblood'
const WALLS_ALONE = ['room-walls #9aa583']
const WALLS_AND_AREA = ['finish-region #6e2b2b', 'room-walls #9aa583']

// 900 mm, then 60 in typed as the top, then 12 in typed as the bottom.
const AS_ADDED = ['room Wainscot: bottom 0 to bottom 900, all walls']
const RAISED = ['room Wainscot: bottom 0 to bottom 1524, all walls']
const RAISED_AND_LIFTED = ['room Wainscot: bottom 305 to bottom 1524, all walls']

const WALLS = [1, 2, 3, 4]
// A patch of this side holds a wall with what the plan draws beside both of its faces.
const PATCH_PX = 24
// A point of the plan with nothing drawn on it.
const EMPTY_PLAN = { x: 60, y: 60 }

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const colorChip = (page: Page, name: string) =>
  inspector(page).getByRole('button', { name, exact: true })
const areaRow = (page: Page) =>
  inspector(page)
    .getByRole('list', { name: 'Areas' })
    .getByRole('button', { name: 'Wainscot', exact: true })
const height = (page: Page, name: 'From' | 'To') =>
  inspector(page).getByRole('textbox', { name, exact: true })

async function expectPressed(page: Page, group: string, name: string): Promise<void> {
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function pressByKeyboard(page: Page, name: string, group: string): Promise<void> {
  await choice(page, group, name).focus()
  await page.keyboard.press('Enter')
  await expectPressed(page, group, name)
}

async function selectByKeyboard(page: Page, name: RegExp): Promise<void> {
  const proxy = page.getByRole('option', { name })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

async function pickColor(page: Page, name: string): Promise<void> {
  await colorChip(page, name).focus()
  await page.keyboard.press('Enter')
  await expect(colorChip(page, name)).toHaveAttribute('aria-pressed', 'true')
}

async function typeHeight(page: Page, name: 'From' | 'To', inches: string): Promise<void> {
  await height(page, name).focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(inches)
  await page.keyboard.press('Enter')
  await expect(height(page, name)).toHaveValue(inches)
}

// The mean color of the plan around the middle of each wall, where the proxy of the wall stands. It
// clears the selection first, because the plan marks a selected wall.
async function planColors(page: Page): Promise<number[][]> {
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(inspector(page).getByRole('group', { name: 'Surface' })).toHaveCount(0)
  const canvas = await canvasBox(page)
  const colors: number[][] = []
  for (const wall of WALLS) {
    const proxy = await boxOf(page.getByRole('option', { name: new RegExp(`^Wall ${wall},`) }))
    const patch = {
      x: (proxy.x - canvas.x) / canvas.width,
      y: (proxy.y - canvas.y) / canvas.height,
      sizePx: PATCH_PX,
    }
    const { r, g, b } = await sampleCanvasColor(page, selectors.planCanvas(page), patch)
    colors.push([r, g, b])
  }
  return colors
}

function expectEachWallToDiffer(colors: number[][], from: number[][]): void {
  for (const [index, color] of colors.entries()) {
    expect(color, `wall ${index + 1}`).not.toEqual(from[index])
  }
}

// Selects the room and shows the finish of its walls.
async function showTheWalls(page: Page): Promise<void> {
  await selectByKeyboard(page, /^Room 1,/)
  await pressByKeyboard(page, 'Walls', 'Surface')
}

async function showTheWainscot(page: Page): Promise<void> {
  await showTheWalls(page)
  await pressByKeyboard(page, 'An area', 'Applies to')
  await areaRow(page).focus()
  await page.keyboard.press('Enter')
  await expect(areaRow(page)).toHaveAttribute('aria-pressed', 'true')
}

async function addTheWainscot(page: Page): Promise<void> {
  await pressByKeyboard(page, 'An area', 'Applies to')
  await inspector(page).getByRole('button', { name: 'Add an area' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: /^Wainscot / })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(areaRow(page)).toBeFocused()
  await expect(areaRow(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(inspector(page).getByText('no finish yet')).toBeVisible()
}

test('adds a wainscot to a room by keyboard, raises it, and keeps it after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit fails to store a planted project and to read a stored one back',
  )

  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await drawClosedRoom(page)
  const id = await projectIdOfAddress(page)
  await selectors.selectTool(page).click()

  await showTheWalls(page)
  await pickColor(page, WALL_COLOR)
  await expect.poll(() => storedFinishes(page, id)).toEqual(WALLS_ALONE)
  const painted = await planColors(page)

  await showTheWalls(page)
  await addTheWainscot(page)
  await pickColor(page, AREA_COLOR)
  await expect.poll(() => storedFinishes(page, id)).toEqual(WALLS_AND_AREA)
  await expect.poll(() => storedAreas(page, id)).toEqual(AS_ADDED)
  // A wainscot of 900 mm stays under the cut of the plan.
  expect(await planColors(page)).toEqual(painted)

  await showTheWainscot(page)
  await typeHeight(page, 'To', '60')
  await typeHeight(page, 'From', '12')
  await expect.poll(() => storedAreas(page, id)).toEqual(RAISED_AND_LIFTED)
  expectEachWallToDiffer(await planColors(page), painted)

  await showTheWainscot(page)
  await selectors.undoButton(page).press('Enter')
  await expect(height(page, 'From')).toHaveValue('0')
  await expect.poll(() => storedAreas(page, id)).toEqual(RAISED)
  await selectors.undoButton(page).press('Enter')
  await expect.poll(() => storedAreas(page, id)).toEqual(AS_ADDED)
  expect(await planColors(page)).toEqual(painted)

  await showTheWainscot(page)
  await selectors.redoButton(page).press('Enter')
  await expect(height(page, 'To')).toHaveValue('60')
  await selectors.redoButton(page).press('Enter')
  await expect(height(page, 'From')).toHaveValue('12')
  await expect.poll(() => storedAreas(page, id)).toEqual(RAISED_AND_LIFTED)

  await reloadByScript(page)
  await selectors.selectTool(page).click()
  await showTheWainscot(page)
  await expect(height(page, 'From')).toHaveValue('12')
  await expect(height(page, 'To')).toHaveValue('60')
  await expect(colorChip(page, AREA_COLOR)).toHaveAttribute('aria-pressed', 'true')
  expect(await storedFinishes(page, id)).toEqual(WALLS_AND_AREA)
  expect(await storedAreas(page, id)).toEqual(RAISED_AND_LIFTED)

  // The reloaded plan draws the area too: without it each wall is in another color.
  const reloaded = await planColors(page)
  await showTheWainscot(page)
  await inspector(page).getByRole('button', { name: 'Remove Wainscot' }).press('Enter')
  await expect(inspector(page).getByRole('list', { name: 'Areas' })).toHaveCount(0)
  expectEachWallToDiffer(await planColors(page), reloaded)
})

// Where the 3D view changes with the color of the wainscot, which is where the wainscot is drawn.
async function boxOfTheWainscot(page: Page, color: string): Promise<Region> {
  await waitForDrawnSceneRevision(page)
  const before = await settledLiveFrame(page)
  await pickColor(page, color)
  await waitForLiveFrameDifferentFrom(page, before, 'waiting for the 3D view to recolor')
  const after = await settledLiveFrame(page)
  const box = await frameReader(page).changedBox(before, after)
  if (box === null) throw new Error('the 3D view does not show the wainscot')
  return box
}

// Looks north into the room from above, so that the inner face of the far wall stands at the top.
async function lookIntoTheRoom(page: Page): Promise<void> {
  await selectors.viewModeButton(page, 'Split view').click()
  await waitForLiveViewReady(page)
  await page.getByRole('button', { name: 'South', exact: true }).click()
  await waitForDrawnSceneRevision(page)
  const pane = await boxOf(liveSceneCanvas(page).locator('canvas'))
  const from = { x: pane.x + pane.width / 2, y: pane.y + pane.height / 8 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y + ORBIT_PX, { steps: 10 })
  await page.mouse.up()
}

async function clickInThreeD(page: Page, at: { x: number; y: number }): Promise<void> {
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(inspector(page).getByRole('group', { name: 'Applies to' })).toHaveCount(0)
  const pane = await boxOf(liveSceneCanvas(page).locator('canvas'))
  await page.mouse.click(pane.x + at.x, pane.y + at.y)
}

test('moves the band of a wainscot in the 3D view with its height', async ({ page }) => {
  test.setTimeout(LIVE_PANE_TIMEOUT_MS)
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the divide-a-wall journey')
  await chooseDrafting(page)
  await drawClosedRoom(page)
  await selectors.selectTool(page).click()
  await showTheWalls(page)
  await addTheWainscot(page)
  await pickColor(page, AREA_COLOR)
  await lookIntoTheRoom(page)

  const low = await boxOfTheWainscot(page, OTHER_COLOR)
  await typeHeight(page, 'To', '72')
  const high = await boxOfTheWainscot(page, AREA_COLOR)
  // The far wall of the room is at the top of the view, so a higher band reaches higher up.
  expect(high.y).toBeLessThan(low.y)
  // A point of the far wall above the band of 900 mm and inside the raised one.
  const point = { x: low.x + low.w / 2, y: (high.y + low.y) / 2 }

  // Undo takes back the second color and the height.
  await selectors.undoButton(page).press('Enter')
  await selectors.undoButton(page).press('Enter')
  await clickInThreeD(page, point)
  await expectPressed(page, 'Applies to', 'All walls of the room')

  await selectors.redoButton(page).press('Enter')
  await clickInThreeD(page, point)
  await expectPressed(page, 'Applies to', 'An area')
  await expect(areaRow(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(height(page, 'To')).toHaveValue('72')
})
