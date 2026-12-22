import { test, expect, type Locator, type Page } from '@playwright/test'
import { boxOf, gotoEditor, selectors } from './journeys/support'
import {
  addSteps,
  allFlights,
  besideThe,
  ghostTreads,
  selectAPorchAgainstTheFrontWall,
} from './journeys/porch-steps-support'
import { chooseDrafting, waitForLiveCanvasReady } from './live-pane-frames'
import { stableFrame } from './scene-helpers'

// Exercises placing porch steps with the live three-dimensional pane beside the plan. Runs only in
// the GPU scene-webgl Playwright project and self-skips without WebGPU, as the other live pane
// specs do.
//
// The assertions are semantic, not a committed pixel baseline: the live view renders through the
// non-deterministic WebGPU backend, so the orbit leg asks whether the settled frame changes, and
// the walk leg reads the aim of the pointer from the plan, which mirrors it.
//
// The cases are about placement and not about a style, so each selects Drafting before the pane
// first draws.

// The grid of points the pointer visits on the 3D canvas, as fractions of its width and height.
const GRID_COLUMNS = 6
const GRID_ROWS = 6
// The ground in front of the porch in the orbit view, and the longest the plan takes to show an aim.
const ORBIT_GROUND = { x: 0.9, y: 0.95 }
const AIM_SETTLE_MS = 400

// Headless browsers do not always grant the lock a click asks for, so the spec counts the requests,
// each passed on to the browser, besides reading which element holds the lock.
const LOCK_REQUESTS_KEY = '__pointerLockRequests'

async function countPointerLockRequests(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    const counts = window as unknown as Record<string, number>
    counts[key] = 0
    const request = Element.prototype.requestPointerLock
    Element.prototype.requestPointerLock = function (...args) {
      counts[key] = (counts[key] ?? 0) + 1
      return request.apply(this, args)
    }
  }, LOCK_REQUESTS_KEY)
}

const pointerLockRequests = (page: Page) =>
  page.evaluate((key) => (window as unknown as Record<string, number>)[key], LOCK_REQUESTS_KEY)

async function aPorchBesideThePlanAndThe3DPane(page: Page): Promise<Locator> {
  await countPointerLockRequests(page)
  await gotoEditor(page)
  const hasWebGpu = await page.evaluate(() => 'gpu' in navigator)
  test.skip(!hasWebGpu, 'The live 3D preview requires WebGPU; self-skips without navigator.gpu.')
  await chooseDrafting(page)
  // The plan is drawn full width, where the whole porch shows, and the split view comes after.
  await selectAPorchAgainstTheFrontWall(page)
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

// Moves the pointer over the points until the plan shows the ghost snapped to the porch, and
// returns the point. The plan mirrors the aim of the pointer on the 3D canvas in Walk.
async function aimAtThePorch(page: Page, canvas: Locator): Promise<{ x: number; y: number }> {
  for (const point of gridPoints(await boxOf(canvas))) {
    await page.mouse.move(point.x, point.y)
    const snapped = await expect(ghostTreads(page).first())
      .not.toHaveAttribute('data-floating', 'true', { timeout: AIM_SETTLE_MS })
      .then(
        () => true,
        () => false,
      )
    if (snapped) return point
  }
  throw new Error('No point of the 3D canvas aims the ghost at an open side of the porch')
}

const pointerIsLocked = (page: Page) => page.evaluate(() => document.pointerLockElement !== null)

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

  test('in Walk the pointer on the 3D canvas aims the ghost, a click adds the flight and releases the pointer, and a click takes it again', async ({
    page,
  }) => {
    const canvas = await aPorchBesideThePlanAndThe3DPane(page)
    await page.getByRole('button', { name: 'Walk' }).click()
    await expect(page.getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true')
    await expect(allFlights(page)).toHaveCount(1)

    await addSteps(page).click()
    const aim = await aimAtThePorch(page, canvas)
    await page.mouse.click(aim.x, aim.y)

    await expect(selectors.liveRegion(page)).toHaveText('Steps added')
    await expect(allFlights(page)).toHaveCount(2)
    expect(await pointerIsLocked(page)).toBe(false)

    expect(await pointerLockRequests(page)).toBe(0)

    await page.mouse.click(aim.x, aim.y)
    await expect.poll(() => pointerLockRequests(page)).toBe(1)
  })
})
