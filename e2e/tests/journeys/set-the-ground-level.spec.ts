import { test, expect, type Page } from '@playwright/test'
import { editAndWaitForTheSave, gotoEditor } from './support'

// The ground level of the site is measured from the level of floor zero, and below it is negative.
// The journey types a level below floor zero in the Site panel, reloads, and reads it back, then
// empties the field to clear the level, reloads again, and reads zero.

function groundLevelField(page: Page) {
  return page.getByRole('region', { name: /site/i }).getByRole('textbox', { name: 'Ground level' })
}

// Commits the text in the field with Enter and waits until the edit is stored.
async function commitGroundLevelAndWaitForTheSave(page: Page, text: string): Promise<void> {
  const field = groundLevelField(page)
  await editAndWaitForTheSave(page, async () => {
    await field.fill(text)
    await field.press('Enter')
  })
}

test('sets the ground level of the site and reads it back after a reload', async ({ page }) => {
  await gotoEditor(page)

  await commitGroundLevelAndWaitForTheSave(page, '-0.9')
  await page.reload()
  await expect(groundLevelField(page)).toHaveValue('-0.9')

  await commitGroundLevelAndWaitForTheSave(page, '')
  await page.reload()
  await expect(groundLevelField(page)).toHaveValue('0')
})
