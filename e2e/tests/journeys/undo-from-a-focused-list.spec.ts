import { test, expect } from '@playwright/test'
import { drawWall, gotoEditor, selectors } from './support'

// A list that is closed passes the chords of the editor on. Each browser has its own list control,
// so each one has to show that the chord gets out of it.

test('undoes and redoes an opening type with the focus still on its list', async ({ page }) => {
  await gotoEditor(page)
  const at = { x: 320, y: 200 }
  await drawWall(page, { x: 120, y: at.y }, { x: 520, y: at.y })
  await page.getByRole('radio', { name: 'Door', exact: true }).click()
  await selectors.planCanvas(page).click({ position: at })
  await expect(page.getByRole('option', { name: / wide$/ })).toHaveCount(1)
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: at })

  const type = page.getByLabel('Opening type')
  const first = await type.inputValue()
  await type.focus()
  await type.selectOption('pocket-door')
  await expect(type).toHaveValue('pocket-door')
  await expect(type).toBeFocused()

  await page.keyboard.press('ControlOrMeta+z')
  await expect(type).toHaveValue(first)
  await expect(type).toBeFocused()

  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(type).toHaveValue('pocket-door')
})
