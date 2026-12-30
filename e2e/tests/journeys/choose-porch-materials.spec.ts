import { test, expect, type Page } from '@playwright/test'
import { editAndWaitForTheSave, gotoEditor, reloadByScript, selectors } from './support'
import {
  addSteps,
  allFlights,
  besideThe,
  flightsOn,
  porchNamed,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
} from './porch-steps-support'

// A person draws a porch with a flight of steps on two sides, makes the deck and the south flight
// masonry, and leaves the east flight wood. Each choice is one undo step and changes one part only.
// The three materials stay as they were chosen across a reload.

const deckMaterial = (page: Page) => page.getByRole('combobox', { name: 'Deck material' })
const flightMaterial = (page: Page, side: string) =>
  flightsOn(page, side).getByRole('combobox', { name: 'Material' })

async function expectMaterials(
  page: Page,
  { deck, south, east }: { deck: string; south: string; east: string },
): Promise<void> {
  await expect(deckMaterial(page)).toHaveValue(deck)
  await expect(flightMaterial(page, 'South')).toHaveValue(south)
  await expect(flightMaterial(page, 'East')).toHaveValue(east)
}

async function addEastSteps(page: Page): Promise<void> {
  const east = await besideThe(page, 'East')
  await addSteps(page).click()
  await page.mouse.move(east.x, east.y)
  await page.mouse.click(east.x, east.y)
  await expect(flightsOn(page, 'East')).toHaveCount(1)
  await expect(allFlights(page)).toHaveCount(2)
}

test('chooses masonry for a porch deck and for one flight, and keeps both after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
  await addEastSteps(page)
  await expectMaterials(page, { deck: 'wood', south: 'wood', east: 'wood' })

  await deckMaterial(page).selectOption('Masonry')
  await expectMaterials(page, { deck: 'masonry', south: 'wood', east: 'wood' })
  await flightMaterial(page, 'South').selectOption('Masonry')
  await expectMaterials(page, { deck: 'masonry', south: 'masonry', east: 'wood' })

  await selectors.undoButton(page).click()
  await expectMaterials(page, { deck: 'masonry', south: 'wood', east: 'wood' })
  await editAndWaitForTheSave(page, () => selectors.redoButton(page).click())
  await expectMaterials(page, { deck: 'masonry', south: 'masonry', east: 'wood' })

  await reloadByScript(page)
  const porch = porchNamed(page, 'Porch 1')
  await porch.focus()
  await page.keyboard.press('Enter')
  await expect(porch).toHaveAttribute('aria-selected', 'true')
  await expectMaterials(page, { deck: 'masonry', south: 'masonry', east: 'wood' })
})
