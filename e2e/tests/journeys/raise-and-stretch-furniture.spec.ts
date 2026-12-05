import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

import { canvasBox, editAndWaitForTheSave, gotoEditor, selectors } from './support'

// The owner raises a placed piece off the floor and sets it to fill its footprint, and both
// edits are stored with the project. New projects are imperial, so a bare number is feet.

const elevationField = (page: Page) => page.getByLabel('Elevation')
const stretchButton = (page: Page) => page.getByRole('button', { name: 'Stretch' })
const keepProportionsButton = (page: Page) => page.getByRole('button', { name: 'Keep proportions' })

// Drops the starter-pack chair at the plan center and leaves it selected.
async function placeAndSelectChair(page: Page): Promise<{ x: number; y: number }> {
  await page.getByRole('button', { name: 'Furniture' }).click()
  const chair = page.getByRole('button', { name: 'Example chair' })
  await expect(chair).toBeVisible()
  await chair.click()
  const box = await canvasBox(page)
  const drop = { x: box.width * 0.5, y: box.height * 0.5 }
  await selectors.planCanvas(page).click({ position: drop })
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: drop })
  await expect(page.getByRole('heading', { name: 'Furniture' })).toBeVisible()
  return drop
}

test('raises a placed piece, undoes it, stretches it from the keyboard, and keeps both across a reload', async ({
  page,
}) => {
  await gotoEditor(page)
  const drop = await placeAndSelectChair(page)

  await expect(elevationField(page)).toHaveValue('0')
  await expect(keepProportionsButton(page)).toHaveAttribute('aria-pressed', 'true')

  await elevationField(page).fill('9')
  await elevationField(page).press('Enter')
  await expect(elevationField(page)).toHaveValue('9')

  await page.keyboard.press('ControlOrMeta+z')
  await expect(elevationField(page)).toHaveValue('0')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(elevationField(page)).toHaveValue('9')

  await stretchButton(page).focus()
  await editAndWaitForTheSave(page, () => page.keyboard.press('Enter'))
  await expect(stretchButton(page)).toHaveAttribute('aria-pressed', 'true')

  await page.reload()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: drop })
  await expect(elevationField(page)).toHaveValue('9')
  await expect(stretchButton(page)).toHaveAttribute('aria-pressed', 'true')

  const audit = await new AxeBuilder({ page }).include('[aria-label="Inspector"]').analyze()
  expect(audit.violations).toEqual([])
})
