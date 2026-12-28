import { expect, test, type Locator, type Page } from '@playwright/test'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { settledFrameAfterChange } from '../live-pane-camera-drags'
import {
  chooseDrafting,
  liveSceneCanvas,
  settledLiveFrame,
  waitForLiveCanvasReady,
} from '../live-pane-frames'
import {
  enterOrbit,
  enterWalkReady,
  expectSameView,
  navButton,
  openRoomIn3d,
  strafe,
} from './close-openings-support'
import { gotoEditor } from './support'

// The first orbit step after a walk starts from the view that the walk ended on, and does not turn
// back to the pivot of before the walk (ADR-0330, rule 6). One wheel step in and one out must give
// the walker's view again. A swing to the old pivot would not come back. Frames of one run are
// compared with each other, so the journey commits no baseline.

configureGpuChromiumOnMac()

const WHEEL_STEP = 100
// A sideways walk this long leaves the old pivot well away from the line of sight.
const STRAFE_MS = 600

async function turnWheel(page: Page, deltaY: number): Promise<void> {
  await liveSceneCanvas(page).locator('canvas').hover()
  await page.mouse.wheel(0, deltaY)
  await page.mouse.move(0, 0)
}

async function walkAside(page: Page): Promise<void> {
  await openRoomIn3d(page)
  await chooseDrafting(page)
  const canvas: Locator = liveSceneCanvas(page).locator('canvas')
  await enterWalkReady(page, canvas)
  await strafe(page, 'KeyA', STRAFE_MS)
}

// Changes to orbit, turns the wheel one step in and one step out, and expects the walker's view
// after the change and after the two steps.
async function expectNoSwing(page: Page, walked: Buffer): Promise<void> {
  await enterOrbit(page)
  const orbit = { name: 'the view in orbit', frame: await settledLiveFrame(page) }
  await expectSameView(page, 'the view when the walk changes to orbit', {
    first: walked,
    second: orbit.frame,
  })

  await turnWheel(page, -WHEEL_STEP)
  const stepped = {
    name: 'the view one wheel step on',
    frame: await settledFrameAfterChange(page, orbit, 'one wheel step in'),
  }
  await turnWheel(page, WHEEL_STEP)
  const back = await settledFrameAfterChange(page, stepped, 'one wheel step out')
  await expectSameView(page, 'the view after a wheel step in and out', {
    first: orbit.frame,
    second: back,
  })
}

test.beforeEach(async ({ page }) => {
  test.slow()
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the orbit-after-a-walk journey')
  await walkAside(page)
})

test('does not swing the view at the first orbit step after a walk', async ({ page }) => {
  await expectNoSwing(page, await settledLiveFrame(page))
})

test('does not swing the view after a walk, the plan, and back', async ({ page }) => {
  await page.getByRole('button', { name: 'Plan view', exact: true }).click()
  await expect(liveSceneCanvas(page)).toHaveCount(0)
  await page.getByRole('button', { name: '3D view' }).click()
  await waitForLiveCanvasReady(page)
  await expect(navButton(page, 'Walk')).toHaveAttribute('aria-pressed', 'true')

  await expectNoSwing(page, await settledLiveFrame(page))
})
