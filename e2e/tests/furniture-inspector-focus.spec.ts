import { test, expect, type Page } from '@playwright/test'

import { gotoEditor, placeAndSelectChair } from './journeys/support'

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
