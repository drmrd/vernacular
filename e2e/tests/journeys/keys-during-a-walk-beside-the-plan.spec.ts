import { expect, test } from '@playwright/test'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { chooseDrafting } from '../live-pane-frames'
import {
  closeControl,
  drawRoomWithOpenings,
  liveCanvas,
  settledLiveFrame,
  walkToDoor,
} from './close-openings-support'
import { gotoEditor, selectors } from './support'

// In the split view during a walk, one press of E changes a door once however long the key is
// held, and R turns a chosen piece of furniture without shutting the door (ADR-0330, rules 8
// and 10). Playwright marks a second keyboard.down of a held key as a repeat.

configureGpuChromiumOnMac()

// Three repeats after the press: an even number of changes, which would leave the door shut.
const DOWN_EVENTS = 4
const TURNED_ONE_STEP = '15'
// The middle of the drawn room, in plan pixels.
const ROOM_MIDDLE = { x: 240, y: 190 }

test('keeps a door open while E is held and while R turns a chosen chair', async ({ page }) => {
  test.slow()
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the keys-during-a-walk journey')
  await drawRoomWithOpenings(page)
  await page.getByRole('radio', { name: 'Select', exact: true }).click()
  await page.keyboard.press('Escape')
  await chooseDrafting(page)
  const canvas = liveCanvas(page)
  await settledLiveFrame(page, canvas)
  await walkToDoor(page, canvas)
  await expect(closeControl(page)).toBeDisabled()

  for (let event = 0; event < DOWN_EVENTS; event++) await page.keyboard.down('KeyE')
  await page.keyboard.up('KeyE')
  await expect(closeControl(page)).toBeEnabled()

  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'Example chair' }).click()
  const plan = selectors.planCanvas(page)
  await plan.hover({ position: ROOM_MIDDLE })
  await page.keyboard.press('r')
  await plan.click({ position: ROOM_MIDDLE })

  await expect(page.getByLabel('Angle')).toHaveValue(TURNED_ONE_STEP)
  await expect(closeControl(page)).toBeEnabled()
})
