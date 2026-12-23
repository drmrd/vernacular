import { test, expect, type Locator, type Page } from '@playwright/test'
import { boxOf, gotoEditor, selectors } from './journeys/support'
import {
  addSteps,
  allFlights,
  besideThe,
  ghostTreads,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
  selectToolChip,
} from './journeys/porch-steps-support'
import { chooseDrafting, waitForLiveCanvasReady } from './live-pane-frames'
import { stableFrame } from './scene-helpers'

// Exercises placing porch steps with the live three-dimensional pane beside the plan. Runs only in
// the GPU scene-webgl Playwright project and self-skips without WebGPU, as the other live pane
// specs do.
//
// The assertions are semantic, not a committed pixel baseline: the live view renders through the
// non-deterministic WebGPU backend, so the orbit leg asks whether the settled frame changes, and
// the walk legs read the aim at the center of the view from the plan, which mirrors it.
//
// The cases are about placement and not about a style, so each selects Drafting before the pane
// first draws.

// The grid of points the pointer visits on the 3D canvas, as fractions of its width and height.
const GRID_COLUMNS = 6
const GRID_ROWS = 6
// The ground in front of the porch in the orbit view.
const ORBIT_GROUND = { x: 0.9, y: 0.95 }

// The turns of the head, as pointer movement in pixels. More than the first turns the eye straight
// up, and the second brings it from there to just below level. A row of yaw turns goes all the way
// round, and each row looks a step further down.
const LOOK_STRAIGHT_UP_PX = -2000
const LOOK_DOWN_TO_LEVEL_PX = 664
const YAW_STEP_PX = 80
const YAW_STEPS = 32
const PITCH_STEP_PX = 60
const PITCH_ROWS = 6
// The frames a turn takes to step the eye, aim from it, and draw the plan again.
const FRAMES_PER_TURN = 4

// Headless browsers do not always grant the pointer lock a click asks for, and a placement in Walk
// takes the pointer only while the lock is held. This stand-in grants every request and reports the
// change as a browser does, after the event that asked. Its exit stands for the browser's Escape.
async function standInForPointerLock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let holder: Element | null = null
    const hold = (element: Element | null) => {
      holder = element
      setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')))
    }
    Object.defineProperty(Document.prototype, 'pointerLockElement', {
      configurable: true,
      get: () => holder,
    })
    Element.prototype.requestPointerLock = function (this: Element) {
      hold(this)
      return Promise.resolve()
    }
    Document.prototype.exitPointerLock = () => hold(null)
  })
}

async function aPorchBesideThePlanAndThe3DPane(page: Page): Promise<Locator> {
  await standInForPointerLock(page)
  await gotoEditor(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
  await chooseDrafting(page)
  // The plan is drawn full width, where the whole porch shows, and the split view comes after.
  await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
  await page.getByRole('button', { name: 'Split view' }).click()
  return waitForLiveCanvasReady(page)
}

function gridPoints(box: { x: number; y: number; width: number; height: number }) {
  const points: { x: number; y: number }[] = []
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let column = 0; column < GRID_COLUMNS; column += 1) {
      points.push({
        x: box.x + ((column + 0.5) * box.width) / GRID_COLUMNS,
        y: box.y + ((row + 0.5) * box.height) / GRID_ROWS,
      })
    }
  }
  return points
}

const pointerIsLocked = (page: Page) => page.evaluate(() => document.pointerLockElement !== null)

const snappedTreads = (page: Page) =>
  page.locator('[data-testid="plan-tool-ghost"]:not([data-floating])')

// The walk look listens on the window. Under a held lock a browser reports movement and no position.
async function turnHead(page: Page, movementX: number, movementY: number): Promise<void> {
  await page.evaluate(
    async ({ movementX, movementY, frames }) => {
      window.dispatchEvent(new PointerEvent('pointermove', { movementX, movementY, bubbles: true }))
      for (let frame = 0; frame < frames; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
    },
    { movementX, movementY, frames: FRAMES_PER_TURN },
  )
}

// Looks around until the plan shows the ghost snapped to the porch, which it does when the center
// of the view rests near an open side.
async function lookAtThePorch(page: Page): Promise<void> {
  await turnHead(page, 0, LOOK_STRAIGHT_UP_PX)
  await turnHead(page, 0, LOOK_DOWN_TO_LEVEL_PX)
  for (let row = 0; row < PITCH_ROWS; row += 1) {
    for (let step = 0; step < YAW_STEPS; step += 1) {
      if ((await snappedTreads(page).count()) > 0) return
      await turnHead(page, YAW_STEP_PX, 0)
    }
    await turnHead(page, 0, PITCH_STEP_PX)
  }
  throw new Error('No turn of the head aims the ghost at an open side of the porch')
}

// Walks with "Add steps" armed and clicks the canvas, which captures the pointer and shows the
// ghost where the center of the view aims.
async function walkWithStepsAndTheCapturedPointer(page: Page): Promise<Locator> {
  const canvas = await aPorchBesideThePlanAndThe3DPane(page)
  await page.getByRole('button', { name: 'Walk' }).click()
  await expect(page.getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true')
  await expect(allFlights(page)).toHaveCount(1)
  await addSteps(page).click()
  expect(await pointerIsLocked(page)).toBe(false)

  await canvas.click()
  await expect.poll(() => pointerIsLocked(page)).toBe(true)
  await expect(ghostTreads(page).first()).toBeVisible()
  return canvas
}

test.describe('Live three-dimensional placement of porch steps', () => {
  test('in Orbit the ghost shows in 3D from the plan, and a click on the 3D ground adds nothing', async ({
    page,
  }) => {
    const canvas = await aPorchBesideThePlanAndThe3DPane(page)
    const south = await besideThe(page, 'South')
    await expect(allFlights(page)).toHaveCount(1)

    // A click on the 3D canvas selects what it strikes, which would hide the flights of the porch
    // from the inspector, so Select goes off and the count of flights stays readable.
    const selectToggle = page
      .getByRole('region', { name: /3d preview/i })
      .getByRole('button', { name: /select/i })
    await selectToggle.click()
    await expect(selectToggle).toHaveAttribute('aria-pressed', 'false')

    await addSteps(page).click()
    const unaimed = await stableFrame(canvas)
    await page.mouse.move(south.x, south.y)
    await expect(ghostTreads(page).first()).not.toHaveAttribute('data-floating', 'true')
    await expect
      .poll(async () => (await stableFrame(canvas)).equals(unaimed), {
        message: 'waiting for the 3D ghost to show in the settled frame',
      })
      .toBe(false)

    // The pointer leaves the plan, and nothing on the 3D canvas aims in Orbit.
    for (const point of gridPoints(await boxOf(canvas))) {
      await page.mouse.move(point.x, point.y)
      await expect(ghostTreads(page)).toHaveCount(0)
    }

    const box = await boxOf(canvas)
    await page.mouse.click(box.x + box.width * ORBIT_GROUND.x, box.y + box.height * ORBIT_GROUND.y)
    await expect(selectors.liveRegion(page)).not.toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(1)
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'true')
  })

  test('in Walk a click captures the pointer, the center of the view aims the ghost, and a click adds the flight and keeps the pointer', async ({
    page,
  }) => {
    const canvas = await walkWithStepsAndTheCapturedPointer(page)

    // The click that captures the pointer places nothing.
    await expect(allFlights(page)).toHaveCount(1)
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'true')

    await lookAtThePorch(page)
    await canvas.click()

    await expect(selectors.liveRegion(page)).toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(2)
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'false')
    expect(await pointerIsLocked(page)).toBe(true)
  })

  test('in Walk the arrow keys and Enter still work after the click that captures the pointer', async ({
    page,
  }) => {
    await walkWithStepsAndTheCapturedPointer(page)
    const firstTread = ghostTreads(page).first()

    // Looking at the sky floats the ghost, so no side holds it against an arrow key.
    await turnHead(page, 0, LOOK_STRAIGHT_UP_PX)
    await expect(firstTread).toHaveAttribute('data-floating', 'true')
    const floating = await firstTread.getAttribute('points')
    await page.keyboard.press('ArrowRight')
    await expect(firstTread).not.toHaveAttribute('points', floating ?? '')

    await lookAtThePorch(page)
    await page.keyboard.press('Enter')

    await expect(selectors.liveRegion(page)).toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(2)
  })

  test('in Walk a freed pointer keeps the placement armed, and Escape then ends it', async ({
    page,
  }) => {
    await walkWithStepsAndTheCapturedPointer(page)
    await lookAtThePorch(page)

    await page.evaluate(() => document.exitPointerLock())
    await expect.poll(() => pointerIsLocked(page)).toBe(false)
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(snappedTreads(page).first()).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(selectToolChip(page)).toHaveAttribute('aria-checked', 'true')
    await expect(addSteps(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(ghostTreads(page)).toHaveCount(0)
    await expect(allFlights(page)).toHaveCount(1)
  })
})
