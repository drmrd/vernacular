import { test, expect, type Locator, type Page } from '@playwright/test'
import { armTool, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'

// The owner places a bay window on the outside of a wall with one press, reads a larger room, and
// takes the bay back with one undo step, which gives the room its first size again.

// Beside the south wall, in canvas pixels; the press lands outside the room.
const OUTSIDE_THE_SOUTH_WALL_PX = 2

const firstBay = (page: Page) => page.getByRole('option', { name: /^Bay window 1,/ })

// The area in the name of the room, a number followed by square meters or square feet.
async function roomArea(room: Locator): Promise<number> {
  const name = await room.evaluate((el) => el.getAttribute('aria-label') ?? el.textContent ?? '')
  const match = /([\d.,]+)\s*(?:m²|ft²)/.exec(name)
  if (match === null) throw new Error(`the room names no area: ${name}`)
  return Number.parseFloat(match[1]!.replace(',', ''))
}

test('places a bay window on a wall with a press, reads a larger room, and undoes it in one step', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  const room = selectors.roomProxies(page).first()
  const before = await roomArea(room)
  await armTool(page, 'Bay window')
  await expect(firstBay(page)).toHaveCount(0)

  const { left, right, bottom } = CLOSED_ROOM
  await selectors.planCanvas(page).click({
    position: { x: (left + right) / 2, y: bottom + OUTSIDE_THE_SOUTH_WALL_PX },
  })
  await expect(selectors.liveRegion(page)).toHaveText('Bay window placed')
  await expect(firstBay(page)).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => roomArea(room)).toBeGreaterThan(before)

  await selectors.undoButton(page).click()
  await expect(firstBay(page)).toHaveCount(0)
  await expect.poll(() => roomArea(room)).toBe(before)
})
