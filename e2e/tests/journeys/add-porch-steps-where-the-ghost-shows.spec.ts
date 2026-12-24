import { test, expect } from '@playwright/test'
import { gotoEditor, selectors } from './support'
import {
  ARROW_PRESSES,
  addSteps,
  allFlights,
  besideThe,
  flightsOn,
  focusAddSteps,
  ghostTreads,
  moveFarFromThePorch,
  pressTimes,
  selectAPorchAgainstTheFrontWall,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
  selectToolChip,
} from './porch-steps-support'

// A person adds steps to a porch where a see-through flight shows them. While "Add steps" is armed,
// the flight follows the pointer: it floats away from the porch and snaps beside an open side near
// it, and a click adds exactly that flight, so one side takes two. Undo takes the last one away.
// The same placement works from the keyboard, with Enter and with Space, and Escape ends it with
// nothing added. In the 3D-only view, where the plan is hidden, the keys work the placement and the
// scene pane speaks of them without a notice.

test.describe('Adding steps where the ghost shows', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  test('floats away from the porch, snaps beside an open edge, and adds the flight it shows', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchAgainstTheFrontWall(page)
    await expect(allFlights(page)).toHaveCount(0)

    const east = await besideThe(page, 'East')
    await addSteps(page).click()
    await moveFarFromThePorch(page)
    await expect(ghostTreads(page).first()).toHaveAttribute('data-floating', 'true')

    await page.mouse.move(east.x, east.y)
    await expect(ghostTreads(page).first()).not.toHaveAttribute('data-floating', 'true')

    await page.mouse.click(east.x, east.y)
    await expect(selectors.liveRegion(page)).toHaveText('Steps added')
    await expect(page.getByRole('group', { name: 'East steps', exact: true })).toBeVisible()
    await expect(allFlights(page)).toHaveCount(1)
    await expect(ghostTreads(page)).toHaveCount(0)
  })

  // The south side is the long one, so a second flight has room beside the first. The east side is
  // shorter than the first flight is wide, so it holds one.
  test('adds a second flight beside the first on one side, and one undo takes it away', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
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
      await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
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
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)

    await focusAddSteps(page)
    await page.keyboard.press('Enter')
    await expect(ghostTreads(page).first()).toBeVisible()
    await page.keyboard.press('Escape')

    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(ghostTreads(page)).toHaveCount(0)
    await expect(allFlights(page)).toHaveCount(1)
  })

  // The plan is hidden in the 3D-only view, so the scene pane speaks the sentence of the keys.
  test('arms and adds from the keyboard in the 3D-only view, where the scene pane says so', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
    await selectors.viewModeButton(page, '3D view').click()
    await expect(selectors.planCanvas(page)).toHaveCount(0)

    await focusAddSteps(page)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('scene-tool-status')).toContainText(
      'Arrow keys move them, Enter adds them. In Walk, the center dot aims them and a click adds them',
    )
    await expect(page.getByTestId('scene-tool-notice')).toHaveCount(0)

    await page.keyboard.press('Enter')
    await expect(page.getByTestId('scene-tool-status')).toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(2)
    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
  })
})
