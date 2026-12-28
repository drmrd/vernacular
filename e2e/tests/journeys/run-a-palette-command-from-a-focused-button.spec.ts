import { test, expect } from '@playwright/test'
import { drawWall, expectWallCount, gotoEditor } from './support'

// Enter in the command palette runs the command and gives the focus back to the button that had it.
// The browser presses the button that has the focus when the key press ends, which jsdom does not
// do, so only a real browser shows that the same Enter does not press it.

test('Enter in the palette runs the command and does not press the button behind it', async ({
  page,
}) => {
  await gotoEditor(page)
  await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
  await expectWallCount(page, 1)
  const button = page.getByRole('button', { name: 'Library', exact: true })
  const library = page.getByRole('region', { name: 'Furniture library' })
  await button.focus()

  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await expect(palette.getByRole('textbox', { name: 'Search commands' })).toBeFocused()
  await page.keyboard.type('undo')
  await page.keyboard.press('Enter')

  await expect(palette).toHaveCount(0)
  await expectWallCount(page, 0)
  await expect(button).toBeFocused()
  await expect(library).toHaveCount(0)

  // The button does open the library when an Enter is meant for it.
  await page.keyboard.press('Enter')
  await expect(library).toBeVisible()
})
