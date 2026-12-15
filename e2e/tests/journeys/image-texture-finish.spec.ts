import { test, expect, type Page } from '@playwright/test'
import {
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectors,
} from './support'
import { chooseDrafting } from '../live-pane-frames'

// The owner gives a floor an image texture in the finish controls and sees the 3D view draw it,
// takes the edit back and forward with undo and redo, and finds the texture still chosen after a
// reload. A production build ships one texture, the lawn tile ("Mown grass"), so the journey
// proves the flow and not the look. A project opens in daylight, and the daylight pane keeps the
// page so busy that the save after the undo outlasts the wait for it, so the journey selects
// Drafting before the pane first mounts.

const TEXTURE_NAME = 'Mown grass'

const textureChoice = (page: Page, name: string) => page.getByRole('radio', { name })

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
  await chooseDrafting(page)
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

  await editAndWaitForTheSave(page, () => page.keyboard.press('ControlOrMeta+z'))
  await expect(textureChoice(page, 'No image')).toBeChecked()

  await editAndWaitForTheSave(page, () => page.keyboard.press('ControlOrMeta+Shift+z'))
  await expect(textureChoice(page, TEXTURE_NAME)).toBeChecked()

  await reloadByScript(page)
  await selectTheRoom(page)
  await openFloorTextureChoices(page)
  await expect(textureChoice(page, TEXTURE_NAME)).toBeChecked()
})
