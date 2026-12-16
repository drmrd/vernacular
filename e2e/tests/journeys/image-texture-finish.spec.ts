import { test, expect, type Page } from '@playwright/test'
import {
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  SAVING_STATUS_TEXT,
  selectors,
} from './support'

// The owner gives a floor an image texture in the finish controls and sees the 3D view draw it,
// takes the edit back and forward with undo and redo, and finds the texture still chosen after a
// reload. A production build ships one texture, the lawn tile ("Mown grass"), so the journey
// proves the flow and not the look. The journey runs in the daylight look a project opens in.

const TEXTURE_NAME = 'Mown grass'

const textureChoice = (page: Page, name: string) => page.getByRole('radio', { name })

// Daylight draws are slow, so the save after undo or redo can take longer than the default wait.
// This repeats the steps of editAndWaitForTheSave with a longer wait for the saved text.
async function editAndWaitForTheSlowSave(page: Page, edit: () => Promise<void>): Promise<void> {
  const saveStarted = page.getByText(SAVING_STATUS_TEXT).waitFor()
  await edit()
  await saveStarted
  await expect(selectors.savedStatus(page)).toBeVisible({ timeout: 15_000 })
}

async function selectTheRoom(page: Page): Promise<void> {
  await selectors.selectTool(page).click()
  const proxy = selectors.roomProxies(page).first()
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

async function openFloorTextureChoices(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Floor', exact: true }).click()
  await expect(textureChoice(page, 'No image')).toBeVisible()
}

test('apply, undo, and keep an image texture on a floor', async ({ page }) => {
  await gotoEditor(page)
  await drawClosedRoom(page)
  await selectTheRoom(page)
  await openFloorTextureChoices(page)
  await expect(textureChoice(page, 'No image')).toBeChecked()

  await editAndWaitForTheSave(page, () => textureChoice(page, TEXTURE_NAME).click())
  await expect(textureChoice(page, TEXTURE_NAME)).toBeChecked()

  await selectors.viewModeButton(page, 'Split view').click()
  await expect(page.locator('[data-surface-textures]')).toHaveAttribute(
    'data-surface-textures',
    'ready',
  )

  await editAndWaitForTheSlowSave(page, () => page.keyboard.press('ControlOrMeta+z'))
  await expect(textureChoice(page, 'No image')).toBeChecked()

  await editAndWaitForTheSlowSave(page, () => page.keyboard.press('ControlOrMeta+Shift+z'))
  await expect(textureChoice(page, TEXTURE_NAME)).toBeChecked()

  await reloadByScript(page)
  await selectTheRoom(page)
  await openFloorTextureChoices(page)
  await expect(textureChoice(page, TEXTURE_NAME)).toBeChecked()
})
