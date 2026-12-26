import { test, expect, type Page } from '@playwright/test'
import { boxOf, canvasBox, editAndWaitForTheSave, gotoEditor, selectors } from './support'

// A value that was typed and not yet applied is not lost to the next press. The browser sends the
// press on the plan before the field loses its focus, so only a real browser shows the order. A
// press between the unit buttons of a length keeps the entry too, also where a button takes no
// focus from a click.

const PIECE = 'Example chair'
const TYPED_NAME = 'Reading chair'
// The middle of the plan, where a reload also shows a lone piece, since it frames what is drawn.
const FIRST_AT = { x: 0.5, y: 0.5 }
const SECOND_AT = { x: 0.75, y: 0.5 }
const EMPTY_PLAN_AT = { x: 0.85, y: 0.15 }

const inspectorOf = (page: Page) => page.getByLabel('Inspector')
const nameField = (page: Page) => inspectorOf(page).getByLabel('Name', { exact: true })
const widthField = (page: Page) => inspectorOf(page).getByLabel('Width', { exact: true })

async function clickPlanAt(page: Page, at: { x: number; y: number }): Promise<void> {
  const box = await canvasBox(page)
  await selectors
    .planCanvas(page)
    .click({ position: { x: box.width * at.x, y: box.height * at.y } })
}

// Arms the chair of the starter pack and places it, which selects the piece and keeps the tool.
async function placeFirstChair(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: PIECE }).click()
  await clickPlanAt(page, FIRST_AT)
  await expect(nameField(page)).toHaveValue(PIECE)
}

// A point of the unit picker of "Width" that no button covers, in page coordinates.
async function pointBesideTheUnits(page: Page): Promise<{ x: number; y: number }> {
  const units = inspectorOf(page).getByRole('group', { name: 'Width unit' })
  const group = await boxOf(units)
  const firstButton = await boxOf(units.getByRole('button').first())
  expect(firstButton.x, 'the picker has a margin beside its buttons').toBeGreaterThan(group.x)
  return { x: (group.x + firstButton.x) / 2, y: group.y + group.height / 2 }
}

test('keeps a name that was typed when the next piece is placed', async ({ page }) => {
  await gotoEditor(page)
  await placeFirstChair(page)

  await nameField(page).fill(TYPED_NAME)
  await clickPlanAt(page, SECOND_AT)
  await expect(nameField(page)).toHaveValue(PIECE)

  await selectors.selectTool(page).click()
  await clickPlanAt(page, FIRST_AT)
  await expect(nameField(page)).toHaveValue(TYPED_NAME)
})

test('stores a typed length after a press beside its unit buttons and a click on the plan', async ({
  page,
}) => {
  await gotoEditor(page)
  await placeFirstChair(page)
  await selectors.selectTool(page).click()
  await clickPlanAt(page, FIRST_AT)

  await widthField(page).fill('3')
  const beside = await pointBesideTheUnits(page)
  await page.mouse.click(beside.x, beside.y)
  await expect(widthField(page)).toHaveValue('3')
  await editAndWaitForTheSave(page, () => clickPlanAt(page, EMPTY_PLAN_AT))
  await expect(widthField(page)).toHaveCount(0)

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await selectors.selectTool(page).click()
  await clickPlanAt(page, FIRST_AT)
  await expect(widthField(page)).toHaveValue('3')
})
