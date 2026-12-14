import { test, expect, type Page } from '@playwright/test'
import { waitForDrawnSceneRevision, liveSceneCanvas } from '../live-pane-frames'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { waitForLiveViewReady } from '../live-pane'
import { drawWall, selectors, webFontsSettled } from './support'

// The walls are numbered in the building graph, so a wall carries one number in the plan and in
// the list of 3D entities, and the second floor goes on counting after the first. The mesh that
// fills the junction of three walls belongs to no element, so the list of 3D entities gives it
// no option.

configureGpuChromiumOnMac()

const TEST_TIMEOUT_MS = 120_000
const UPPER_FLOOR = '2nd Floor'
const EXPECTED_WALLS = 3
const GEOMETRIES_ATTRIBUTE = 'data-renderer-geometries'

// Three walls that meet at a T-junction, in canvas pixels: two walls end on the point where the
// third begins.
const TEE = {
  left: { x: 120, y: 160 },
  junction: { x: 260, y: 160 },
  right: { x: 400, y: 160 },
  branch: { x: 260, y: 300 },
}
// The same three walls, pulled apart so that none of them touches another.
const APART = [
  { from: { x: 120, y: 120 }, to: { x: 260, y: 120 } },
  { from: { x: 120, y: 200 }, to: { x: 260, y: 200 } },
  { from: { x: 120, y: 280 }, to: { x: 260, y: 280 } },
]

async function drawTee(page: Page): Promise<void> {
  await drawWall(page, TEE.left, TEE.junction)
  await drawWall(page, TEE.junction, TEE.right)
  await drawWall(page, TEE.junction, TEE.branch)
}

async function drawApart(page: Page): Promise<void> {
  for (const { from, to } of APART) {
    await drawWall(page, from, to)
  }
}

// Draws three walls on the ground floor and three on a new upper floor, and leaves the upper floor
// active. Returns the number of geometries the renderer holds once the scene has been drawn.
async function buildTwoFloors(
  page: Page,
  drawUpper: (page: Page) => Promise<void>,
): Promise<number> {
  await page.getByRole('button', { name: 'Split view' }).click()
  await expect(selectors.planCanvas(page)).toBeVisible()
  await drawTee(page)
  await selectors.addFloorButton(page).click()
  await selectors.floorButton(page, UPPER_FLOOR).click()
  await drawUpper(page)
  await expect(selectors.wallProxies(page)).toHaveCount(EXPECTED_WALLS)
  await waitForLiveViewReady(page)
  await waitForDrawnSceneRevision(page)
  const geometries = await liveSceneCanvas(page)
    .locator('canvas')
    .getAttribute(GEOMETRIES_ATTRIBUTE)
  return Number(geometries)
}

async function openEditor(page: Page): Promise<void> {
  await page.goto('/?e2e=1')
  await webFontsSettled(page)
  await guardLiveSceneSupport(page, 'the one-number-in-both-views journey')
}

// The names of the options of the list of 3D entities, in the order that the list holds them.
async function namesOfTheList(page: Page): Promise<(string | null)[]> {
  const options = page.getByRole('listbox', { name: '3D entities' }).getByRole('option')
  return options.evaluateAll((all) => all.map((option) => option.getAttribute('aria-label')))
}

test.describe('A wall has one number in both views', () => {
  test('the second floor keeps its wall numbers in the 3D list, which holds no junction fill', async ({
    page,
    browser,
  }) => {
    test.setTimeout(TEST_TIMEOUT_MS)
    await openEditor(page)
    const withJunction = await buildTwoFloors(page, drawTee)

    // The premise: the walls that meet make a junction fill that the same walls apart do not make.
    // The renderer holds more geometries for the junction, so the fill is in the drawn scene. The
    // probe counts geometries and names no mesh, so this is the most that the page can show.
    // It is built in a second browser context, since two tabs of one context share the stored project.
    const { baseURL } = test.info().project.use
    const otherContext = await browser.newContext({
      ...(baseURL === undefined ? {} : { baseURL }),
    })
    const apart = await otherContext.newPage()
    await openEditor(apart)
    const withoutJunction = await buildTwoFloors(apart, drawApart)
    await otherContext.close()
    expect(
      withJunction,
      'the scene of a T-junction holds more geometries than the same walls apart: it has a junction fill',
    ).toBeGreaterThan(withoutJunction)

    // The plan numbers the walls of the second floor after those of the ground floor.
    for (const number of [4, 5, 6]) {
      await expect(page.getByRole('option', { name: new RegExp(`^Wall ${number},`) })).toHaveCount(
        1,
      )
    }

    // The list of 3D entities shows the same numbers, and gives the junction fill no option.
    const list = page.getByRole('listbox', { name: '3D entities' })
    for (const number of [4, 5, 6]) {
      await expect(list.getByRole('option', { name: `Wall ${number}`, exact: true })).toHaveCount(1)
    }
    await expect(list.getByRole('option')).toHaveCount(EXPECTED_WALLS)
    await expect(list.getByRole('option', { name: 'Wall 1', exact: true })).toHaveCount(0)
    expect((await namesOfTheList(page)).filter((name) => name?.startsWith('floor:'))).toEqual([])
  })
})
