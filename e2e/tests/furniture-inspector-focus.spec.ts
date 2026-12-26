import { test, expect, type Page } from '@playwright/test'

import { drawWall, gotoEditor, placeAndSelectChair, selectors } from './journeys/support'

// Committing a length in the furniture inspector must not throw the keyboard user out of the
// inspector: after Enter the focus stays on the field, and after Tab it moves on to the next control.

const inspector = (page: Page) => page.getByLabel('Inspector')

test('keeps keyboard focus in the furniture inspector after committing Width, Depth, Height, or Elevation with Enter or Tab', async ({
  page,
}) => {
  await gotoEditor(page)
  await placeAndSelectChair(page)

  for (const [label, enterValue, tabValue] of [
    ['Width', '3', '2'],
    ['Depth', '3', '2'],
    ['Height', '3', '2'],
    ['Elevation', '1', '2'],
  ] as const) {
    const field = page.getByLabel(label)

    await field.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(enterValue)
    await page.keyboard.press('Enter')
    await expect(field, `${label} holds the value committed with Enter`).toHaveValue(enterValue)
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
    await expect(field, `${label} keeps focus after Enter`).toBeFocused()

    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(tabValue)
    await page.keyboard.press('Tab')
    await expect(field, `${label} holds the value committed with Tab`).toHaveValue(tabValue)
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
    await expect(
      inspector(page).locator(':focus'),
      `focus stays in the inspector after Tab from ${label}`,
    ).toHaveCount(1)
    await expect(field, `focus leaves ${label} for the next control`).not.toBeFocused()
  }
})

// The focus that stays in the field also takes the keys that follow: a Backspace after Enter edits
// the text and never removes the selected element from the plan.

test('takes a Backspace after the name of a piece was applied as an edit of the name', async ({
  page,
}) => {
  await gotoEditor(page)
  await placeAndSelectChair(page)
  const name = inspector(page).getByLabel('Name', { exact: true })

  await name.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Bench')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Bench' })).toBeVisible()
  await expect(name).toBeFocused()
  await page.keyboard.press('Backspace')

  await expect(name).toHaveValue('Benc')
  await expect(page.getByRole('heading', { name: 'Bench' })).toBeVisible()
})

test('takes a Backspace after the width of a window was applied in centimeters as an edit of the width', async ({
  page,
}) => {
  await gotoEditor(page)
  await page.getByRole('button', { name: 'Metric', exact: true }).click()
  const wallY = 260
  await drawWall(page, { x: 120, y: wallY }, { x: 520, y: wallY })
  await page.getByRole('radio', { name: 'Window', exact: true }).click()
  await selectors.planCanvas(page).click({ position: { x: 320, y: wallY } })
  const windows = page.getByRole('option', { name: / wide$/ })
  await expect(windows).toHaveCount(1)
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: { x: 320, y: wallY } })

  const width = inspector(page).getByLabel('Width', { exact: true })
  const centimeters = inspector(page)
    .getByRole('group', { name: 'Width unit' })
    .getByRole('button', { name: 'cm', exact: true })
  await centimeters.click()
  await width.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('100')
  await page.keyboard.press('Enter')
  await expect(windows).toHaveAccessibleName(/1(\.0+)? ?m wide$|1000 mm wide$|100 cm wide$/)
  await expect(width).toBeFocused()
  await expect(centimeters).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Backspace')

  await expect(width).toHaveValue('10')
  await expect(windows).toHaveCount(1)
})
