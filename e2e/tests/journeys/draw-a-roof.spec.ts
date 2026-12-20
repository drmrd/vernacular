import { test, expect, type Page } from '@playwright/test'
import {
  armTool,
  CLOSED_ROOM,
  drawClosedRoom,
  gotoEditor,
  selectors,
  selectWallTool,
} from './support'

// The owner roofs a drawn room in one step and takes it back, then draws a roof the way the
// other tools draw: two presses at opposite outer corners of the room, and the same two presses
// from the keyboard. The roofs show through their accessibility proxies, and the live region
// says what happened. A second journey roofs a canted bay under an upper story by its corners.

// A press lands this far outside the wall's center line, which puts it on the outer face.
const OUTER_FACE_PX = 4
// Whole candidate steps. After the two presses the candidate rests on the room's outer corner that
// the second one set, on the right at the bottom, so the keyboard roof stands in the open ground to
// the right of the room.
const ARROW_STEPS_PER_SIDE = 20

const firstRoof = (page: Page) => page.getByRole('option', { name: 'Roof 1' })

async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}

// The clicked Undo button keeps focus, and Enter on a focused button presses the button.
async function undoAndLeaveFocusOffTheButton(page: Page): Promise<void> {
  await selectors.undoButton(page).click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

test('covers a story with a roof in one undo step, then draws a roof with the pointer and from the keyboard', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await armTool(page, 'Roof')
  await expect(firstRoof(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Cover this story' }).click()
  await expect(firstRoof(page)).toBeVisible()
  await expect(selectors.liveRegion(page)).toHaveText('Story covered with 1 roof')
  await undoAndLeaveFocusOffTheButton(page)
  await expect(firstRoof(page)).toHaveCount(0)

  const canvas = selectors.planCanvas(page)
  const { left, right, top, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left - OUTER_FACE_PX, y: top - OUTER_FACE_PX } })
  await canvas.click({ position: { x: right + OUTER_FACE_PX, y: bottom + OUTER_FACE_PX } })
  await expect(selectors.liveRegion(page)).toHaveText('Roof placed')
  await expect(firstRoof(page)).toHaveAttribute('aria-selected', 'true')
  await undoAndLeaveFocusOffTheButton(page)
  await expect(firstRoof(page)).toHaveCount(0)

  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Roof placed')
  await expect(firstRoof(page)).toBeVisible()
})

// The canted bay of the second journey sticks out of the front wall of the room, which is its top
// wall on the plan. Its back corners lie on the front wall's outer face and its front corners
// 60 pixels farther out. All values are canvas pixels.
const BAY_BACK_WEST_X = CLOSED_ROOM.left + 60
const BAY_BACK_EAST_X = CLOSED_ROOM.left + 200
const BAY_FRONT_WEST_X = CLOSED_ROOM.left + 90
const BAY_FRONT_EAST_X = CLOSED_ROOM.left + 170
const BAY_FRONT_Y = CLOSED_ROOM.top - 60

async function drawBayWalls(page: Page): Promise<void> {
  await selectWallTool(page)
  const canvas = selectors.planCanvas(page)
  await canvas.click({ position: { x: BAY_BACK_WEST_X, y: CLOSED_ROOM.top } })
  await canvas.click({ position: { x: BAY_FRONT_WEST_X, y: BAY_FRONT_Y } })
  await canvas.click({ position: { x: BAY_FRONT_EAST_X, y: BAY_FRONT_Y } })
  await canvas.click({ position: { x: BAY_BACK_EAST_X, y: CLOSED_ROOM.top } })
  await page.keyboard.press('Enter')
}

test('draws a hip roof over a canted bay by its corners, against the wall that rises above it', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await drawBayWalls(page)
  await expect(selectors.roomProxies(page)).toHaveCount(2)
  await selectors.addFloorButton(page).click()
  await selectors.floorButton(page, '2nd Floor').click()
  await drawClosedRoom(page)
  await selectors.floorButton(page, 'Ground').click()
  await expect(selectors.roomProxies(page)).toHaveCount(2)

  await armTool(page, 'Roof')
  await page.getByRole('radio', { name: 'Corners', exact: true }).click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  const canvas = selectors.planCanvas(page)
  const backFace = CLOSED_ROOM.top - OUTER_FACE_PX
  await canvas.click({ position: { x: BAY_BACK_WEST_X, y: backFace } })
  await canvas.click({ position: { x: BAY_FRONT_WEST_X, y: BAY_FRONT_Y } })
  await canvas.click({ position: { x: BAY_FRONT_EAST_X, y: BAY_FRONT_Y } })
  await canvas.click({ position: { x: BAY_BACK_EAST_X, y: backFace } })
  await canvas.click({ position: { x: BAY_BACK_WEST_X, y: backFace } })
  await expect(selectors.liveRegion(page)).toHaveText('Roof placed with 1 side against a wall')
  await expect(firstRoof(page)).toHaveAttribute('aria-selected', 'true')

  const sides = page.getByRole('group', { name: 'Against a wall' })
  await expect(sides.getByRole('checkbox')).toHaveCount(4)
  const backSide = sides.getByRole('checkbox', { name: 'South side' })
  await expect(backSide).toBeChecked()
  await expect(sides.getByRole('checkbox', { checked: true })).toHaveCount(1)

  await backSide.uncheck()
  await expect(backSide).not.toBeChecked()
  await undoAndLeaveFocusOffTheButton(page)
  await expect(backSide).toBeChecked()
})
