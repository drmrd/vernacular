import { test, expect, type Page } from '@playwright/test'
import { editAndWaitForTheSave, gotoEditor, reloadByScript, selectors } from './support'
import {
  flightsOn,
  porchNamed,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
} from './porch-steps-support'

// A person draws a porch with a flight of steps, makes the flight stone, turns its cheek walls on,
// and gives them a level top. Undo takes back the top alone, and redo brings it back. The material,
// the walls, and their top stay as they were chosen across a reload.

const material = (page: Page) =>
  flightsOn(page, 'South').getByRole('combobox', { name: 'Material' })
const cheekWalls = (page: Page) =>
  flightsOn(page, 'South').getByRole('checkbox', { name: 'Cheek walls' })
const cheekWallTop = (page: Page, name: 'Sloped' | 'Level') =>
  flightsOn(page, 'South').getByRole('button', { name, exact: true })

async function expectStoneStepsWithWalls(page: Page, top: 'Sloped' | 'Level'): Promise<void> {
  await expect(material(page)).toHaveValue('stone')
  await expect(cheekWalls(page)).toBeChecked()
  await expect(cheekWallTop(page, top)).toHaveAttribute('aria-pressed', 'true')
}

test('makes a flight of porch steps stone with level cheek walls, and keeps them after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
  await expect(material(page)).toHaveValue('wood')
  await expect(cheekWalls(page)).toHaveCount(0)

  await material(page).selectOption('Stone')
  await expect(cheekWalls(page)).not.toBeChecked()
  await cheekWalls(page).click()
  await expectStoneStepsWithWalls(page, 'Sloped')
  await cheekWallTop(page, 'Level').click()
  await expectStoneStepsWithWalls(page, 'Level')

  await selectors.undoButton(page).click()
  await expectStoneStepsWithWalls(page, 'Sloped')
  await editAndWaitForTheSave(page, () => selectors.redoButton(page).click())
  await expectStoneStepsWithWalls(page, 'Level')

  await reloadByScript(page)
  const porch = porchNamed(page, 'Porch 1')
  await porch.focus()
  await page.keyboard.press('Enter')
  await expect(porch).toHaveAttribute('aria-selected', 'true')
  await expectStoneStepsWithWalls(page, 'Level')
})
