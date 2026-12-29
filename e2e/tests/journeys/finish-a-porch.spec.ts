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
import {
  addSteps,
  besideThe,
  flightsOn,
  porchNamed,
  selectAPorchAgainstTheFrontWall,
  selectAPorchWithSouthStepsAgainstTheFrontWall,
} from './porch-steps-support'
import { boxOf, editAndWaitForTheSave, gotoEditor, reloadByScript, selectors } from './support'

// A person draws a porch with steps and gives its columns a color and its roof a roofing, lets one
// roof plane differ, and takes that back and again with Undo and Redo. A second flight of steps gets
// a color of its own. Everything is still chosen after a reload, and then the plane goes back to the
// roof and the flight to the other steps. The second test reaches the base of the porch by a click
// on the side of the deck in the 3D view.

configureGpuChromiumOnMac()

// The live pane draws slowly on a loaded computer, and the default time limit is too short there.
const LIVE_PANE_TIMEOUT_MS = 120_000

const COLUMN_COLOR = 'Oxblood'
const ALL_STEPS_COLOR = 'Putty'
const FLIGHT_COLOR = 'Sage Green'
const BASE_COLOR = 'Slate Blue'
// The two colors that the base takes to show where it is in the 3D view.
const DARK_COLOR = 'Oxblood'
const LIGHT_COLOR = 'Warm White'
const ROOF_ROOFING = 'Wood shingles'
const PLANE_ROOFING = 'Slate'
// The side of the deck that the South view of the 3D pane looks straight at.
const FACING_VIEW = 'South'
// A point of the plan with nothing drawn on it.
const EMPTY_PLAN = { x: 20, y: 20 }

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const roofing = (page: Page, name: string) =>
  inspector(page).getByRole('radio', { name, exact: true })
// The first chip of a name is the palette color; a color in use appears again under "Recent colors".
const colorChip = (page: Page, name: string) =>
  inspector(page).getByRole('button', { name, exact: true }).first()
const sameAsTheRoof = (page: Page) => page.getByRole('button', { name: 'Same as the roof' })
const sameAsTheSteps = (page: Page) => page.getByRole('button', { name: 'Same as the steps' })

async function choose(page: Page, group: string, name: string): Promise<void> {
  await choice(page, group, name).click()
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function color(page: Page, name: string): Promise<void> {
  await colorChip(page, name).click()
  await expect(colorChip(page, name)).toHaveAttribute('aria-pressed', 'true')
}

async function selectThePorch(page: Page): Promise<void> {
  const porch = porchNamed(page, 'Porch 1')
  await porch.focus()
  await page.keyboard.press('Enter')
  await expect(porch).toHaveAttribute('aria-selected', 'true')
}

async function finishTheColumnsAndTheRoof(page: Page): Promise<void> {
  await choose(page, 'Applies to', 'Columns')
  await color(page, COLUMN_COLOR)
  await choose(page, 'Applies to', 'Roof')
  await roofing(page, ROOF_ROOFING).click()
  await expect(roofing(page, ROOF_ROOFING)).toBeChecked()
  await choose(page, 'Roof plane', 'South plane')
  await expect(roofing(page, ROOF_ROOFING)).toBeChecked()
  await expect(sameAsTheRoof(page)).toHaveCount(0)
  await roofing(page, PLANE_ROOFING).click()
  await expect(roofing(page, PLANE_ROOFING)).toBeChecked()
  await expect(sameAsTheRoof(page)).toBeVisible()
}

async function addASecondFlight(page: Page): Promise<void> {
  const east = await besideThe(page, 'East')
  await addSteps(page).click()
  await page.mouse.move(east.x, east.y)
  await page.mouse.click(east.x, east.y)
  await expect(flightsOn(page, 'East')).toHaveCount(1)
}

async function colorTheSecondFlight(page: Page): Promise<void> {
  await choose(page, 'Applies to', 'Steps')
  await color(page, ALL_STEPS_COLOR)
  await choose(page, 'Flight', 'East steps')
  await expect(sameAsTheSteps(page)).toHaveCount(0)
  await editAndWaitForTheSave(page, () => colorChip(page, FLIGHT_COLOR).click())
  await expect(colorChip(page, FLIGHT_COLOR)).toHaveAttribute('aria-pressed', 'true')
}

async function expectEveryFinishKept(page: Page): Promise<void> {
  await choose(page, 'Applies to', 'Columns')
  await expect(colorChip(page, COLUMN_COLOR)).toHaveAttribute('aria-pressed', 'true')
  await choose(page, 'Applies to', 'Roof')
  await expect(roofing(page, ROOF_ROOFING)).toBeChecked()
  await choose(page, 'Roof plane', 'South plane')
  await expect(roofing(page, PLANE_ROOFING)).toBeChecked()
  await choose(page, 'Applies to', 'Steps')
  await choose(page, 'Flight', 'East steps')
  await expect(colorChip(page, FLIGHT_COLOR)).toHaveAttribute('aria-pressed', 'true')
}

async function handTheFlightAndThePlaneBack(page: Page): Promise<void> {
  await sameAsTheSteps(page).press('Enter')
  await expect(colorChip(page, ALL_STEPS_COLOR)).toHaveAttribute('aria-pressed', 'true')
  await expect(sameAsTheSteps(page)).toHaveCount(0)
  await choose(page, 'Applies to', 'Roof')
  await choose(page, 'Roof plane', 'South plane')
  await sameAsTheRoof(page).click()
  await expect(roofing(page, ROOF_ROOFING)).toBeChecked()
  await expect(sameAsTheRoof(page)).toHaveCount(0)
}

test('gives the columns and the roof of a porch their own finishes and keeps them after a reload', async ({
  page,
}) => {
  await gotoEditor(page)
  await selectAPorchWithSouthStepsAgainstTheFrontWall(page)
  await finishTheColumnsAndTheRoof(page)

  await selectors.undoButton(page).click()
  await expect(roofing(page, ROOF_ROOFING)).toBeChecked()
  await expect(sameAsTheRoof(page)).toHaveCount(0)
  await selectors.redoButton(page).click()
  await expect(roofing(page, PLANE_ROOFING)).toBeChecked()

  await addASecondFlight(page)
  await colorTheSecondFlight(page)

  await reloadByScript(page)
  await selectThePorch(page)
  await expectEveryFinishKept(page)
  await handTheFlightAndThePlaneBack(page)
})

// Shows the side of the deck in the 3D view and answers where it is in the pane: the part of the
// view that changes with the color of the base. Both frames are taken after the first change of
// color, because the camera can still be on its way to the view when the first frame comes to rest.
async function findTheSideOfTheDeck(page: Page) {
  await choose(page, 'Applies to', 'Base')
  await color(page, DARK_COLOR)
  await selectors.viewModeButton(page, 'Split view').click()
  await waitForLiveViewReady(page)
  await page.getByRole('button', { name: FACING_VIEW, exact: true }).click()
  await waitForDrawnSceneRevision(page)
  const first = await settledLiveFrame(page)
  await color(page, LIGHT_COLOR)
  await waitForLiveFrameDifferentFrom(
    page,
    first,
    'waiting for the 3D view to show the light color',
  )
  const light = await settledLiveFrame(page)
  await color(page, DARK_COLOR)
  await waitForLiveFrameDifferentFrom(page, light, 'waiting for the 3D view to show the dark color')
  const dark = await settledLiveFrame(page)
  const side = await frameReader(page).changedBox(dark, light)
  if (side === null) throw new Error('the 3D view does not show the side of the deck')
  return side
}

test('chooses the base of a porch by a click on the side of its deck in the 3D view', async ({
  page,
}) => {
  test.setTimeout(LIVE_PANE_TIMEOUT_MS)
  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the finish-a-porch journey')
  await chooseDrafting(page)
  // With no steps, nothing stands before the side of the deck.
  await selectAPorchAgainstTheFrontWall(page)
  const side = await findTheSideOfTheDeck(page)

  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expect(inspector(page).getByRole('group', { name: 'Applies to' })).toHaveCount(0)
  const pane = await boxOf(liveSceneCanvas(page).locator('canvas'))
  await page.mouse.click(pane.x + side.x + side.w / 2, pane.y + side.y + side.h / 2)

  await expect(choice(page, 'Applies to', 'Base')).toHaveAttribute('aria-pressed', 'true')
  await editAndWaitForTheSave(page, () => colorChip(page, BASE_COLOR).click())
  await expect(colorChip(page, BASE_COLOR)).toHaveAttribute('aria-pressed', 'true')

  await reloadByScript(page)
  await selectThePorch(page)
  await choose(page, 'Applies to', 'Base')
  await expect(colorChip(page, BASE_COLOR)).toHaveAttribute('aria-pressed', 'true')
})
