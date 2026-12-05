import { test, expect, type Page } from '@playwright/test'

import { canvasBox, gotoEditor, selectors } from './journeys/support'

// Committing a length in the furniture inspector must not throw the keyboard user out of the
// inspector: after Enter the focus stays on the field, and after Tab it moves on to the next control.

const inspector = (page: Page) => page.getByLabel('Inspector')

async function placeAndSelectChair(page: Page): Promise<void> {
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
}

test('keeps keyboard focus in the furniture inspector after committing Height or Elevation with Enter or Tab', async ({
  page,
}) => {
  await gotoEditor(page)
  await placeAndSelectChair(page)

  for (const [label, enterValue, tabValue] of [
    ['Height', '3', '2'],
    ['Elevation', '1', '2'],
  ] as const) {
    const field = page.getByLabel(label)

    await field.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(enterValue)
    await page.keyboard.press('Enter')
    await expect(field, `${label} keeps focus after Enter`).toBeFocused()

    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(tabValue)
    await page.keyboard.press('Tab')
    await expect(
      inspector(page).locator(':focus'),
      `focus stays in the inspector after Tab from ${label}`,
    ).toHaveCount(1)
    await expect(field, `focus leaves ${label} for the next control`).not.toBeFocused()
  }
})
