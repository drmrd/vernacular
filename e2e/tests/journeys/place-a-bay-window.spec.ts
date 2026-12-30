import { test, expect, type Locator, type Page } from '@playwright/test'
import { armTool, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'
import { inspectorField } from './thick-walls'

// The owner places a bay window on the outside of a wall with one press, reads a larger room, and
// takes the bay back with one undo step, which gives the room its first size again. The owner of an
// old house then measures a box bay whose two sides are not equally long, and types both.

// Beside the south wall, in canvas pixels; the press lands outside the room.
const OUTSIDE_THE_SOUTH_WALL_PX = 2

// The two sides of the box bay, in feet, the unit of a new project.
const LEFT_SIDE_FEET = '2.5'
const RIGHT_SIDE_FEET = '2'

const firstBay = (page: Page) => page.getByRole('option', { name: /^Bay window 1,/ })

// The area in the name of the room, a number followed by square meters or square feet.
async function roomArea(room: Locator): Promise<number> {
  const name = await room.evaluate((el) => el.getAttribute('aria-label') ?? el.textContent ?? '')
  const match = /([\d.,]+)\s*(?:m²|ft²)/.exec(name)
  if (match === null) throw new Error(`the room names no area: ${name}`)
  return Number.parseFloat(match[1]!.replace(',', ''))
}

// Presses beside the middle of the south wall, where the armed tool places its bay.
async function placeOnTheSouthWall(page: Page): Promise<void> {
  const { left, right, bottom } = CLOSED_ROOM
  await selectors.planCanvas(page).click({
    position: { x: (left + right) / 2, y: bottom + OUTSIDE_THE_SOUTH_WALL_PX },
  })
  await expect(selectors.liveRegion(page)).toHaveText('Bay window placed')
  await expect(firstBay(page)).toHaveAttribute('aria-selected', 'true')
}

async function typeLength(field: Locator, length: string): Promise<void> {
  await field.fill(length)
  await field.press('Enter')
  await expect(field).toHaveValue(length)
}

test.skip(
  ({ browserName }) => browserName === 'webkit',
  'Headless WebKit does not render the editor shell, so the plan is unreachable',
)

test('places a bay window on a wall with a press, reads a larger room, and undoes it in one step', async ({
  page,
}) => {
  await gotoEditor(page)
  await drawClosedRoom(page)
  const room = selectors.roomProxies(page).first()
  const before = await roomArea(room)
  await armTool(page, 'Bay window')
  await expect(firstBay(page)).toHaveCount(0)

  await placeOnTheSouthWall(page)
  await expect.poll(() => roomArea(room)).toBeGreaterThan(before)

  await selectors.undoButton(page).click()
  await expect(firstBay(page)).toHaveCount(0)
  await expect.poll(() => roomArea(room)).toBe(before)
})

test('types a length for each side of a box bay, reads the room at each step, and undoes the last one', async ({
  page,
}) => {
  await gotoEditor(page)
  await drawClosedRoom(page)
  const room = selectors.roomProxies(page).first()
  await armTool(page, 'Bay window')
  await page.getByLabel('Bay type').selectOption({ label: 'Box bay' })
  await placeOnTheSouthWall(page)

  const lock = page.getByRole('button', { name: 'Keep both sides equal' })
  const leftSide = inspectorField(page, 'Left side')
  const rightSide = inspectorField(page, 'Right side')
  await expect(lock).toHaveAttribute('aria-pressed', 'true')
  await expect(rightSide).not.toBeEditable()
  await lock.click()
  await expect(lock).toHaveAttribute('aria-pressed', 'false')

  const placed = await roomArea(room)
  await typeLength(leftSide, LEFT_SIDE_FEET)
  await expect.poll(() => roomArea(room)).toBeGreaterThan(placed)
  const withTheLeftSide = await roomArea(room)
  await typeLength(rightSide, RIGHT_SIDE_FEET)
  await expect.poll(() => roomArea(room)).toBeGreaterThan(withTheLeftSide)
  await expect(leftSide).toHaveValue(LEFT_SIDE_FEET)

  await selectors.undoButton(page).click()
  await expect.poll(() => roomArea(room)).toBe(withTheLeftSide)
  await expect(leftSide).toHaveValue(LEFT_SIDE_FEET)
  await expect(rightSide).not.toHaveValue(RIGHT_SIDE_FEET)
})
