import { test, expect, type Locator, type Page } from '@playwright/test'
import { addSteps, besideThe, flightsOn, porchNamed } from './porch-steps-support'
import { armTool, editAndWaitForTheSave, gotoEditor, reloadByScript, selectors } from './support'

// A person draws a porch on the front wall of a room, adds steps at the near end of its east edge,
// and puts a bay window on that wall beside it, so that the bay runs into the steps. A message says
// so, and says it again when the bay is undone and placed again. Steps aimed there land at the
// nearest free place, and a position typed into the bay moves the flight there and the inspector
// says so. Undo gives the earlier places back, and a reload keeps the last one. A deep box bay then
// leaves the edge no free place: the inspector names the collision, and a new press on that edge is
// refused with the reason.

// Points on the plan canvas. The porch reaches from the front wall toward the viewer of the plan,
// and the bay window starts where the porch ends.
const ROOM = { left: 100, right: 620, top: 80, bottom: 250 }
const PORCH = { left: 105, right: 300, far: 450 }
// A press lands this far outside the wall's center line, which puts it on the outer face.
const OUTER_FACE_PX = 4
// A press this close to the wall's center line puts a bay window on that wall.
const ON_THE_WALL_PX = 2
const BAY_CENTER_X = 400
// The ground stands this far below the first floor, so the flights have treads.
const GROUND_LEVEL = '-0.9'
// How far toward the wall from the middle of the east edge the pointer aims: beside the bay.
const TOWARD_THE_BAY_PX = 70
// Positions along the east edge in feet, from its end away from the house.
const FREE_POSITION = '3'
const POSITION_BESIDE_THE_BAY = '6'
// A box bay this deep, in feet, leaves the east edge less free length than a flight is wide.
const DEEP_BAY = '5'

const MOVED_SENTENCE = 'Moved to the nearest place clear of a bay window.'
const COLLIDES_SENTENCE = 'These steps run into a bay window. Move or remove them.'
const NO_PLACE_SENTENCE =
  'The steps would run into a bay window, and this edge has no other place for them'
const MET_SENTENCE = 'The porch steps now run into a bay window.'

const porch = (page: Page) => porchNamed(page, 'Porch 1')
const bayWindow = (page: Page) => page.getByRole('option', { name: /^Bay window 1,/ })
const eastSteps = (page: Page) => flightsOn(page, 'East')
const position = (page: Page) => eastSteps(page).getByRole('textbox', { name: 'Position' })
const flightNotice = (page: Page) => eastSteps(page).getByRole('status')

async function selectByKeyboard(page: Page, proxy: Locator): Promise<void> {
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

async function drawTheRoom(page: Page): Promise<void> {
  await armTool(page, 'Wall')
  const { left, right, top, bottom } = ROOM
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
    { x: left, y: top },
  ]
  for (const corner of corners) await selectors.planCanvas(page).click({ position: corner })
}

async function drawAPorch(page: Page): Promise<void> {
  const groundLevel = page
    .getByRole('region', { name: /site/i })
    .getByRole('textbox', { name: 'Ground level' })
  await groundLevel.fill(GROUND_LEVEL)
  await groundLevel.press('Enter')
  await drawTheRoom(page)

  const canvas = selectors.planCanvas(page)
  await armTool(page, 'Porch')
  await canvas.click({ position: { x: PORCH.left, y: ROOM.bottom + OUTER_FACE_PX } })
  await canvas.click({ position: { x: PORCH.right, y: PORCH.far } })
  await expect(porch(page)).toHaveAttribute('aria-selected', 'true')
  await selectors.selectTool(page).click()
}

async function placeABayBesideThePorch(page: Page): Promise<void> {
  await armTool(page, 'Bay window')
  await selectors
    .planCanvas(page)
    .click({ position: { x: BAY_CENTER_X, y: ROOM.bottom + ON_THE_WALL_PX } })
  await expect(bayWindow(page)).toHaveCount(1)
  await selectors.selectTool(page).click()
}

/** Adds a flight with a press at the wall end of the east edge and answers the position it landed at. */
async function addStepsBesideTheWall(page: Page): Promise<string> {
  const middle = await besideThe(page, 'East')
  await addSteps(page).click()
  await page.mouse.move(middle.x, middle.y - TOWARD_THE_BAY_PX)
  await page.mouse.click(middle.x, middle.y - TOWARD_THE_BAY_PX)
  await expect(eastSteps(page)).toHaveCount(1)
  await expect(flightNotice(page)).toHaveCount(0)
  return position(page).inputValue()
}

async function removeTheEastSteps(page: Page): Promise<void> {
  await eastSteps(page).getByRole('button', { name: 'Remove east steps' }).press('Enter')
  await expect(eastSteps(page)).toHaveCount(0)
}

async function typeAPosition(page: Page, feet: string): Promise<void> {
  await position(page).fill(feet)
  await position(page).press('Enter')
}

async function deepenTheBay(page: Page): Promise<void> {
  await selectByKeyboard(page, bayWindow(page))
  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption('Box bay')
  const depth = page.getByRole('textbox', { name: 'Depth', exact: true })
  await depth.fill(DEEP_BAY)
  await depth.press('Enter')
  await expect(depth).toHaveValue(DEEP_BAY)
}

/** Places the bay where steps stand, reads the message, and dismisses it. */
async function placeTheBayInTheStepsAndReadTheMessage(page: Page): Promise<void> {
  const message = page.getByRole('status').filter({ hasText: MET_SENTENCE })
  await expect(message).toHaveCount(0)
  await placeABayBesideThePorch(page)
  await expect(message).toHaveCount(1)
  await message.getByRole('button', { name: /dismiss/i }).click()
  await expect(message).toHaveCount(0)
}

test('moves porch steps clear of a bay window, says so, and refuses an edge with no free place', async ({
  page,
}) => {
  await gotoEditor(page)
  await drawAPorch(page)

  await addStepsBesideTheWall(page)
  await placeTheBayInTheStepsAndReadTheMessage(page)
  await selectors.undoButton(page).click()
  await expect(bayWindow(page)).toHaveCount(0)
  await placeTheBayInTheStepsAndReadTheMessage(page)

  await selectByKeyboard(page, porch(page))
  await removeTheEastSteps(page)

  const clearPlace = await addStepsBesideTheWall(page)
  expect(Number(clearPlace)).toBeGreaterThan(Number(FREE_POSITION))
  expect(Number(clearPlace)).toBeLessThan(Number(POSITION_BESIDE_THE_BAY))

  await typeAPosition(page, FREE_POSITION)
  await expect(position(page)).toHaveValue(FREE_POSITION)
  await expect(flightNotice(page)).toHaveCount(0)
  await typeAPosition(page, POSITION_BESIDE_THE_BAY)
  await expect(position(page)).toHaveValue(clearPlace)
  await expect(flightNotice(page)).toHaveText(MOVED_SENTENCE)

  await selectors.undoButton(page).click()
  await expect(position(page)).toHaveValue(FREE_POSITION)
  await selectors.undoButton(page).click()
  await expect(position(page)).toHaveValue(clearPlace)
  await selectors.undoButton(page).click()
  await expect(eastSteps(page)).toHaveCount(0)
  await selectors.redoButton(page).click()
  await selectors.redoButton(page).click()
  await expect(position(page)).toHaveValue(FREE_POSITION)
  await editAndWaitForTheSave(page, () => selectors.redoButton(page).click())
  await expect(position(page)).toHaveValue(clearPlace)

  await reloadByScript(page)
  await selectByKeyboard(page, porch(page))
  await expect(position(page)).toHaveValue(clearPlace)

  await deepenTheBay(page)
  await selectByKeyboard(page, porch(page))
  await expect(flightNotice(page)).toHaveText(COLLIDES_SENTENCE)
  await removeTheEastSteps(page)

  const middle = await besideThe(page, 'East')
  await addSteps(page).click()
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.click(middle.x, middle.y)
  await expect(selectors.liveRegion(page)).toContainText(NO_PLACE_SENTENCE)
  await expect(eastSteps(page)).toHaveCount(0)
})
