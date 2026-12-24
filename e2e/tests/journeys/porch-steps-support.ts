import { expect, type Locator, type Page } from '@playwright/test'
import { armTool, boxOf, CLOSED_ROOM, drawClosedRoom, selectors } from './support'

// What the specs of adding porch steps share: a porch against the front wall of a room, the
// places the pointer goes, and the names of what the inspector and the plan show of the steps.

// A press lands this far outside the wall's center line, which puts it on the outer face, so the
// first corner snaps to the face and the porch stands against the wall.
const OUTER_FACE_PX = 4
// The porch reaches this far out from the wall. It starts just inside the room's west corner and
// runs this far past its east corner, so the south side is long enough for two flights.
const PORCH_DEPTH_PX = 70
const PORCH_INSET_PX = 5
const PORCH_OVERHANG_PX = 40
// The ground stands this far below the first floor, so the flights have treads and the ghost shows them.
const GROUND_LEVEL_M = '-0.9'
// The pointer stands this far outside the east side, which is within reach of its flight.
const BESIDE_THE_SIDE_PX = 5
// The pointer stands here on the canvas, far from the porch and from every side of it.
const FAR_FROM_THE_PORCH = { x: 60, y: 60 }
export const ARROW_PRESSES = 3

export const porchNamed = (page: Page, name: string) => page.getByRole('option', { name })
export const flightsOn = (page: Page, side: string) =>
  page.getByRole('group', { name: new RegExp(`^${side} steps`) })
// Every flight of the porch in the inspector, whichever side it stands on.
export const allFlights = (page: Page) => page.getByRole('group', { name: /^\w+ steps( \d+)?$/ })
export const selectToolChip = (page: Page) => selectors.selectTool(page)
export const ghostTreads = (page: Page) => page.getByTestId('plan-tool-ghost')
export const addSteps = (page: Page) => page.getByRole('button', { name: 'Add steps' })

export async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export async function selectAPorchAgainstTheFrontWall(page: Page): Promise<void> {
  const groundLevel = page
    .getByRole('region', { name: /site/i })
    .getByRole('textbox', { name: 'Ground level' })
  await groundLevel.fill(GROUND_LEVEL_M)
  await groundLevel.press('Enter')
  await drawClosedRoom(page)
  await armTool(page, 'Porch')
  const canvas = selectors.planCanvas(page)
  const { left, right, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left + PORCH_INSET_PX, y: bottom + OUTER_FACE_PX } })
  await canvas.click({
    position: { x: right + PORCH_OVERHANG_PX, y: bottom + OUTER_FACE_PX + PORCH_DEPTH_PX },
  })
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')
  await selectors.selectTool(page).click()
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')
}

// The same porch with one flight on its south side, added as a person adds it: "Add steps", then
// a click beside the side. The pointer leaves the plan afterwards.
export async function selectAPorchWithSouthStepsAgainstTheFrontWall(page: Page): Promise<void> {
  await selectAPorchAgainstTheFrontWall(page)
  const south = await besideThe(page, 'South')
  await addSteps(page).click()
  await page.mouse.move(south.x, south.y)
  await page.mouse.click(south.x, south.y)
  await expect(flightsOn(page, 'South')).toHaveCount(1)
  await page.mouse.move(0, 0)
}

// The point just outside a side, where the ghost of a flight snaps to it. The handles of the porch
// give way to the placement, so a spec reads the point before it arms "Add steps".
export async function besideThe(
  page: Page,
  side: 'East' | 'South',
): Promise<{ x: number; y: number }> {
  const handle = await centerOf(
    page.getByRole('button', { name: `${side} edge of Porch 1`, exact: true }),
  )
  return side === 'East'
    ? { x: handle.x + BESIDE_THE_SIDE_PX, y: handle.y }
    : { x: handle.x, y: handle.y + BESIDE_THE_SIDE_PX }
}

export async function moveFarFromThePorch(page: Page): Promise<void> {
  const canvas = await boxOf(selectors.planCanvas(page))
  await page.mouse.move(canvas.x + FAR_FROM_THE_PORCH.x, canvas.y + FAR_FROM_THE_PORCH.y)
}

// The focus is on the button only after a click or Tab, and Enter on it presses it.
export async function focusAddSteps(page: Page): Promise<void> {
  await addSteps(page).focus()
  await expect(addSteps(page)).toBeFocused()
}

export async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}
