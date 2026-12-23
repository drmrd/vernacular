import { test, expect, type Page } from '@playwright/test'
import { gotoEditor, selectors } from './support'
import {
  ARROW_PRESSES,
  addSteps,
  allFlights,
  besideThe,
  flightsOn,
  focusAddSteps,
  ghostTreads,
  pressTimes,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
  selectToolChip,
} from './porch-steps-support'

// A measure of the porch that a person is still typing changes the plan before Enter. When "Add
// steps" or a press on the plan cuts the typing short, the measure and the flight are both kept, each
// as its own undo step. The see-through flight stays where it stands while the porch changes under
// it, and Escape in the field takes back the measure and leaves the placement armed.

const TYPED_WIDTH = '1.5'
const TYPED_COLUMN_WIDTH = '0.4'

// What the canvas under the ghost and the marks shows.
const drawnPlan = (page: Page): Promise<string> =>
  selectors.planCanvas(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())

test.describe('Adding steps while a measure is typed', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  // The press on "Add steps" ends the edit of the field, however short a time the text has stood.
  test('takes a width still being typed as its own undo step when "Add steps" is pressed', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
    const east = await besideThe(page, 'East')
    const width = flightsOn(page, 'South').getByLabel('Width')
    const firstWidth = await width.inputValue()
    expect(firstWidth).not.toBe(TYPED_WIDTH)

    await width.fill(TYPED_WIDTH)
    await addSteps(page).click()
    await page.mouse.move(east.x, east.y)
    await expect(ghostTreads(page).first()).not.toHaveAttribute('data-floating', 'true')
    await page.mouse.click(east.x, east.y)
    await expect(flightsOn(page, 'East')).toHaveCount(1)
    await expect(width).toHaveValue(TYPED_WIDTH)

    await selectors.undoButton(page).click()
    await expect(flightsOn(page, 'East')).toHaveCount(0)
    await expect(width).toHaveValue(TYPED_WIDTH)
    await selectors.undoButton(page).click()
    await expect(width).toHaveValue(firstWidth)
  })

  // The press on the plan comes before the field loses the focus, and neither edit may drop the other.
  test('keeps both the flight and a width still being typed when the plan is pressed from the field', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
    const east = await besideThe(page, 'East')
    const width = flightsOn(page, 'South').getByLabel('Width')
    await addSteps(page).click()

    await width.fill(TYPED_WIDTH)
    await page.mouse.click(east.x, east.y)

    await expect(flightsOn(page, 'East')).toHaveCount(1)
    await expect(width).toHaveValue(TYPED_WIDTH)
    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
    await selectors.undoButton(page).click()
    await selectors.undoButton(page).click()
    await expect(allFlights(page)).toHaveCount(1)
    await expect(width).not.toHaveValue(TYPED_WIDTH)
  })

  test('Escape in a field takes back its value and leaves the placement and its ghost', async ({
    page,
  }) => {
    await gotoEditor(page)
    await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
    await focusAddSteps(page)
    await page.keyboard.press('Enter')
    await pressTimes(page, 'ArrowRight', ARROW_PRESSES)
    const ghost = await ghostTreads(page).first().getAttribute('points')
    const columnWidth = page.getByLabel('Column width')
    const firstWidth = await columnWidth.inputValue()
    const firstPlan = await drawnPlan(page)

    await columnWidth.fill(TYPED_COLUMN_WIDTH)
    await expect.poll(() => drawnPlan(page)).not.toBe(firstPlan)
    await expect(ghostTreads(page).first()).toHaveAttribute('points', ghost ?? '')
    await columnWidth.press('Escape')

    await expect(columnWidth).toHaveValue(firstWidth)
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(ghostTreads(page).first()).toHaveAttribute('points', ghost ?? '')
    await focusAddSteps(page)
    await page.keyboard.press('Escape')
    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
    await expect(ghostTreads(page)).toHaveCount(0)
  })
})
