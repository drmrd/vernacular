import { expect, test, type Page } from '@playwright/test'
import { frameReader } from '../frame-pixels'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { dragFromCanvasCentre, settledFrameAfterChange } from '../live-pane-camera-drags'
import { chooseDrafting, liveSceneCanvas, settledLiveFrame } from '../live-pane-frames'
import { expectSameView, navButton, openRoomIn3d } from './close-openings-support'
import { gotoEditor } from './support'

// The Doorway preset puts the pivot of the orbit camera just in front of the camera, so that a drag
// looks around. A wheel step must still move the view by a visible amount there (ADR-0330, rules 4
// and 5). Frames of one run are compared with each other, so the journey commits no baseline. It
// does not read where the pivot is, which the unit tests of the orbit controls hold.

configureGpuChromiumOnMac()

const WHEEL_STEP = 100
const LOOK_DRAG = { dx: 120, dy: 0 }
// The share of pixels that must change for a step to count as visible.
const VISIBLE_SHARE = 0.005

async function changedShare(page: Page, first: Buffer, second: Buffer): Promise<number> {
  const reader = frameReader(page)
  return (await reader.difference(first, second, await reader.whole(first))).changedFraction
}

async function turnWheelIn(page: Page): Promise<void> {
  await liveSceneCanvas(page).locator('canvas').hover()
  await page.mouse.wheel(0, -WHEEL_STEP)
  await page.mouse.move(0, 0)
}

test('moves and looks around by a visible amount from the doorway', async ({ page }) => {
  test.slow()
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the doorway journey')
  await openRoomIn3d(page)
  await chooseDrafting(page)
  const room = { name: 'the framed room', frame: await settledLiveFrame(page) }

  await navButton(page, 'Doorway').click()
  const doorway = {
    name: 'the view from the doorway',
    frame: await settledFrameAfterChange(page, room, 'the Doorway preset'),
  }

  await turnWheelIn(page)
  const stepped = {
    name: 'the view one wheel step on',
    frame: await settledFrameAfterChange(page, doorway, 'one wheel step'),
  }
  expect(await changedShare(page, doorway.frame, stepped.frame)).toBeGreaterThan(VISIBLE_SHARE)

  await dragFromCanvasCentre(page, 'left', LOOK_DRAG)
  const turned = {
    name: 'the turned view',
    frame: await settledFrameAfterChange(page, stepped, 'the drag'),
  }
  expect(await changedShare(page, stepped.frame, turned.frame)).toBeGreaterThan(VISIBLE_SHARE)

  await dragFromCanvasCentre(page, 'left', { dx: -LOOK_DRAG.dx, dy: 0 })
  const back = await settledFrameAfterChange(page, turned, 'the drag back')
  await expectSameView(page, 'the view after a drag and the drag back', {
    first: stepped.frame,
    second: back,
  })
})
