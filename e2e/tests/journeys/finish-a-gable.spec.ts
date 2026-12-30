import { test, expect, type Page } from '@playwright/test'
import { frameReader } from '../frame-pixels'
import {
  chooseDrafting,
  liveSceneCanvas,
  settledLiveFrame,
  waitForDrawnSceneRevision,
  waitForLiveFrameDifferentFrom,
} from '../live-pane-frames'
import { waitForLiveViewReady } from '../live-pane'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import { storedFinishes } from './stored-finishes'
import {
  boxOf,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
  webFontsSettled,
} from './support'

// The owner makes a roof gabled, gives one of its gables shingles and the trim a color of its own,
// takes both back with Undo and Redo, and finds them again after a reload. The second test reaches
// a gable by a click in the 3D view.

configureGpuChromiumOnMac()

// The live pane draws slowly on a loaded computer, and the default time limit is too short there.
const LIVE_PANE_TIMEOUT_MS = 120_000

const GABLE = 'East gable'
// The gable that the West view of the 3D pane looks straight at.
const FACING_GABLE = 'West gable'
const FACING_VIEW = 'West'
const CLADDING = 'Shingle siding'
const TRIM_COLOR = 'Sage Green'
const GABLE_ONLY = ['gable-wall shingle-siding']
const GABLE_AND_TRIM = ['gable-wall shingle-siding', 'roof-trim #9aa583']
// A point of the plan with nothing drawn on it.
const EMPTY_PLAN = { x: 20, y: 20 }

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const cladding = (page: Page) =>
  inspector(page).getByRole('group', { name: 'Cladding' }).getByRole('radio', { name: CLADDING })
const colorChip = (page: Page, name: string) =>
  inspector(page).getByRole('button', { name, exact: true })

async function expectPressed(page: Page, group: string, name: string): Promise<void> {
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function choose(page: Page, group: string, name: string): Promise<void> {
  await choice(page, group, name).click()
  await expectPressed(page, group, name)
}

// The planted room under a hip roof, opened where the journey can read the stored project.
async function openTheRoofedRoom(page: Page): Promise<void> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
  await page.goto('/?e2e-storage')
  await webFontsSettled(page)
}

async function makeTheRoofGabled(page: Page): Promise<void> {
  const proxy = page.getByRole('option', { name: 'Roof 1' })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
  await choose(page, 'Form', 'Gable')
}

async function expectTheGableClad(page: Page): Promise<void> {
  await choose(page, 'Applies to', GABLE)
  await expectPressed(page, 'Gable side', 'Outside')
  await expect(cladding(page)).toBeChecked()
}

async function expectTheTrimColored(page: Page): Promise<void> {
  await choose(page, 'Applies to', 'Trim')
  await expect(colorChip(page, TRIM_COLOR)).toHaveAttribute('aria-pressed', 'true')
}

test('gives a gable its own finish and the trim a color, and keeps both', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit fails to store a planted project and to read a stored one back',
  )

  await openTheRoofedRoom(page)
  const id = await projectIdOfAddress(page)
  await makeTheRoofGabled(page)

  await choose(page, 'Applies to', GABLE)
  await expectPressed(page, 'Gable side', 'Outside')
  await expect(cladding(page)).not.toBeChecked()
  await cladding(page).click()
  await expect(cladding(page)).toBeChecked()
  await expect.poll(() => storedFinishes(page, id)).toEqual(GABLE_ONLY)

  await choose(page, 'Applies to', 'Trim')
  await expect(colorChip(page, TRIM_COLOR)).toHaveAttribute('aria-pressed', 'false')
  await colorChip(page, TRIM_COLOR).focus()
  await page.keyboard.press('Enter')
  await expect(colorChip(page, TRIM_COLOR)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => storedFinishes(page, id)).toEqual(GABLE_AND_TRIM)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(colorChip(page, TRIM_COLOR)).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => storedFinishes(page, id)).toEqual(GABLE_ONLY)
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(() => storedFinishes(page, id)).toEqual([])
  await choose(page, 'Applies to', GABLE)
  await expect(cladding(page)).not.toBeChecked()

  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(cladding(page)).toBeChecked()
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect.poll(() => storedFinishes(page, id)).toEqual(GABLE_AND_TRIM)
  await expectTheTrimColored(page)

  await reloadByScript(page)
  await makeTheRoofGabled(page)
  await expectTheGableClad(page)
  await expectTheTrimColored(page)
  await expect.poll(() => storedFinishes(page, id)).toEqual(GABLE_AND_TRIM)
})

test('shows a gable as chosen after a first click on it in the 3D view', async ({ page }) => {
  test.setTimeout(LIVE_PANE_TIMEOUT_MS)
  // Asked before the room is planted: headless WebKit has no adapter, and cannot store it either.
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the finish-a-gable journey')
  await openTheRoofedRoom(page)
  await chooseDrafting(page)
  await makeTheRoofGabled(page)

  // The gable is where the 3D view changes with the color of that gable.
  await choose(page, 'Applies to', FACING_GABLE)
  await colorChip(page, 'Oxblood').click()
  await selectors.viewModeButton(page, 'Split view').click()
  await waitForLiveViewReady(page)
  // The view of one floor draws no roof.
  const wholeBuilding = page.getByRole('button', { name: 'Whole building' })
  await wholeBuilding.click()
  await expect(wholeBuilding).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: FACING_VIEW, exact: true }).click()
  await waitForDrawnSceneRevision(page)
  const dark = await settledLiveFrame(page)
  await colorChip(page, 'Warm White').click()
  await waitForLiveFrameDifferentFrom(page, dark, 'waiting for the 3D view to show the new color')
  const light = await settledLiveFrame(page)
  const gable = await frameReader(page).changedBox(dark, light)
  if (gable === null) throw new Error('the 3D view does not show the gable')

  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(inspector(page).getByRole('group', { name: 'Applies to' })).toHaveCount(0)
  const pane = await boxOf(liveSceneCanvas(page).locator('canvas'))
  await page.mouse.click(pane.x + gable.x + gable.w / 2, pane.y + gable.y + gable.h / 2)

  await expectPressed(page, 'Applies to', FACING_GABLE)
  await expectPressed(page, 'Gable side', 'Outside')
  await expect(colorChip(page, 'Warm White')).toHaveAttribute('aria-pressed', 'true')
})
