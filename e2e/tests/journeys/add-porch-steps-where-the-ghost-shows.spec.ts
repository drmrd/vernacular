import { test, expect, type Locator, type Page } from '@playwright/test'
import { armTool, boxOf, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'

// A person adds steps to a porch where a see-through flight shows them. While "Add steps" is armed,
// the flight follows the pointer: it floats away from the porch and snaps beside an open side near
// it, and a click adds exactly that flight, so one side takes two. Undo takes the last one away.
// The same placement works from the keyboard, with Enter and with Space, and Escape ends it with
// nothing added. In the 3D-only view, where the plan is hidden, the keys work the placement and the
// scene pane says so.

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
const ARROW_PRESSES = 3

const porchNamed = (page: Page, name: string) => page.getByRole('option', { name })
const flightsOn = (page: Page, side: string) =>
  page.getByRole('group', { name: new RegExp(`^${side} steps`) })
// Every flight of the porch in the inspector, whichever side it stands on.
const allFlights = (page: Page) => page.getByRole('group', { name: /^\w+ steps( \d+)?$/ })
const selectToolChip = (page: Page) => selectors.selectTool(page)
const ghostTreads = (page: Page) => page.getByTestId('plan-tool-ghost')
const addSteps = (page: Page) => page.getByRole('button', { name: 'Add steps' })

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function selectAPorchAgainstTheFrontWall(page: Page): Promise<void> {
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

// The point just outside a side, where the ghost of a flight snaps to it. The handles of the porch
// give way to the placement, so a spec reads the point before it arms "Add steps".
async function besideThe(page: Page, side: 'East' | 'South'): Promise<{ x: number; y: number }> {
  const handle = await centerOf(
    page.getByRole('button', { name: `${side} edge of Porch 1`, exact: true }),
  )
  return side === 'East'
    ? { x: handle.x + BESIDE_THE_SIDE_PX, y: handle.y }
    : { x: handle.x, y: handle.y + BESIDE_THE_SIDE_PX }
}

async function moveFarFromThePorch(page: Page): Promise<void> {
  const canvas = await boxOf(selectors.planCanvas(page))
  await page.mouse.move(canvas.x + FAR_FROM_THE_PORCH.x, canvas.y + FAR_FROM_THE_PORCH.y)
}

// The focus is on the button only after a click or Tab, and Enter on it presses it.
async function focusAddSteps(page: Page): Promise<void> {
  await addSteps(page).focus()
  await expect(addSteps(page)).toBeFocused()
}

async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}

test.describe('Adding steps where the ghost shows', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  test('floats away from the porch, snaps beside an open side, and adds the flight it shows', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchAgainstTheFrontWall(page)
    await expect(flightsOn(page, 'East')).toHaveCount(0)

    const east = await besideThe(page, 'East')
    await addSteps(page).click()
    await moveFarFromThePorch(page)
    await expect(ghostTreads(page).first()).toHaveAttribute('data-floating', 'true')

    await page.mouse.move(east.x, east.y)
    await expect(ghostTreads(page).first()).not.toHaveAttribute('data-floating', 'true')

    await page.mouse.click(east.x, east.y)
    await expect(selectors.liveRegion(page)).toHaveText('Steps added')
    await expect(flightsOn(page, 'East')).toHaveCount(1)
    await expect(ghostTreads(page)).toHaveCount(0)
  })

  // The south side is the long one and holds the flight the porch started with, so a second flight
  // has room beside it. The east side is shorter than the first flight is wide, so it holds one.
  test('adds a second flight beside the first on one side, and one undo takes it away', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchAgainstTheFrontWall(page)
    await expect(flightsOn(page, 'South')).toHaveCount(1)

    const south = await besideThe(page, 'South')
    await addSteps(page).click()
    await page.mouse.move(south.x, south.y)
    await expect(ghostTreads(page).first()).not.toHaveAttribute('data-floating', 'true')
    await page.mouse.click(south.x, south.y)
    await expect(flightsOn(page, 'South')).toHaveCount(2)
    await expect(page.getByRole('group', { name: 'South steps 2' })).toBeVisible()

    await selectors.undoButton(page).click()
    await expect(flightsOn(page, 'South')).toHaveCount(1)
  })

  // Enter and Space both arm the placement from the focused button and add the flight at the ghost.
  // A press that arms and the release that follows it must not arm the placement a second time.
  for (const key of ['Enter', 'Space']) {
    test(`${key} on "Add steps" arms the placement, the arrow keys move the ghost, and ${key} adds it`, async ({
      page,
    }) => {
      await gotoEditor(page)
      await selectAPorchAgainstTheFrontWall(page)
      await expect(allFlights(page)).toHaveCount(1)

      await focusAddSteps(page)
      await page.keyboard.press(key)
      await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'true')
      await expect(selectors.liveRegion(page)).toContainText('ready. Arrow keys move them')
      await expect(ghostTreads(page).first()).toBeVisible()

      await pressTimes(page, 'ArrowRight', ARROW_PRESSES)
      await page.keyboard.press(key)

      await expect(selectors.liveRegion(page)).toHaveText('Steps added')
      await expect(allFlights(page)).toHaveCount(2)
      await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
      await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'false')
      await expect(ghostTreads(page)).toHaveCount(0)
    })
  }

  test('Escape ends the placement with nothing added', async ({ page }) => {
    await gotoEditor(page)
    await selectAPorchAgainstTheFrontWall(page)

    await focusAddSteps(page)
    await page.keyboard.press('Enter')
    await expect(ghostTreads(page).first()).toBeVisible()
    await page.keyboard.press('Escape')

    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(ghostTreads(page)).toHaveCount(0)
    await expect(allFlights(page)).toHaveCount(1)
  })

  // The plan is hidden in the 3D-only view, so the scene pane shows the notice and speaks it.
  test('arms and adds from the keyboard in the 3D-only view, where the scene pane says so', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchAgainstTheFrontWall(page)
    await selectors.viewModeButton(page, '3D view').click()
    await expect(selectors.planCanvas(page)).toHaveCount(0)

    await focusAddSteps(page)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('scene-tool-notice')).toContainText(
      'Arrow keys move them, Enter adds them. In Walk, the pointer aims them',
    )

    await page.keyboard.press('Enter')
    await expect(page.getByTestId('scene-tool-status')).toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(2)
    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
  })
})
