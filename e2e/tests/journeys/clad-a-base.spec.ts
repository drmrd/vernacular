import { test, expect, type Page } from '@playwright/test'
import { storedAreas, storedFinishes } from './stored-finishes'
import {
  drawClosedRoom,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
} from './support'

// The owner clads the outside of a story from the inspector of one wall, adds a base to it as an
// area, and gives the base a brick. The base shows from another wall of the story, the story keeps
// its own cladding above it, and both are there after a reload.

const STORY_CLADDING = 'Clapboard siding'
const BRICK = 'Running bond'
const UNFINISHED = 'no finish yet'

const STORY_ALONE = ['story-exterior clapboard']
const STORY_AND_BASE = ['finish-region brick-running-bond', 'story-exterior clapboard']
const BASE = ['story-exterior Base: bottom 0 to bottom 900, all walls']

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const cladding = (page: Page, name: string) =>
  inspector(page).getByRole('group', { name: 'Cladding' }).getByRole('radio', { name, exact: true })
const areaRow = (page: Page, name: string) =>
  inspector(page).getByRole('list', { name: 'Areas' }).getByRole('button', { name, exact: true })

async function expectPressed(page: Page, group: string, name: string): Promise<void> {
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function choose(page: Page, group: string, name: string): Promise<void> {
  await choice(page, group, name).click()
  await expectPressed(page, group, name)
}

async function selectWall(page: Page, number: number): Promise<void> {
  const proxy = page.getByRole('option', { name: new RegExp(`^Wall ${number},`) })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
  await expectPressed(page, 'Wall face', 'Outside')
}

// Chooses the base in the list of areas, and reads its brick and its heights.
async function expectTheBrickBase(page: Page): Promise<void> {
  await choose(page, 'Applies to', 'An area')
  await areaRow(page, 'Base').click()
  await expect(areaRow(page, 'Base')).toHaveAttribute('aria-pressed', 'true')
  await expect(cladding(page, BRICK)).toBeChecked()
  await expect(inspector(page).getByRole('combobox', { name: 'From', exact: true })).toHaveValue(
    'bottom',
  )
  await expect(inspector(page).getByRole('combobox', { name: 'To', exact: true })).toHaveValue(
    'bottom',
  )
  await expect(inspector(page).getByText(UNFINISHED)).toHaveCount(0)
}

test('adds a base in brick to the outside of a story, and keeps it after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit fails to store a planted project and to read a stored one back',
  )

  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await drawClosedRoom(page)
  const id = await projectIdOfAddress(page)
  await selectors.selectTool(page).click()

  await selectWall(page, 1)
  await expectPressed(page, 'Applies to', 'This story')
  await cladding(page, STORY_CLADDING).click()
  await expect(cladding(page, STORY_CLADDING)).toBeChecked()
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_ALONE)

  await choose(page, 'Applies to', 'An area')
  await inspector(page).getByRole('button', { name: 'Add an area' }).click()
  await page.getByRole('menuitem', { name: /^Base / }).click()
  await expect(areaRow(page, 'Base')).toHaveAttribute('aria-pressed', 'true')
  await expect(inspector(page).getByText(UNFINISHED)).toBeVisible()
  await cladding(page, BRICK).click()
  await expect(cladding(page, BRICK)).toBeChecked()
  await expect(inspector(page).getByText(UNFINISHED)).toHaveCount(0)
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_AND_BASE)
  await expect.poll(() => storedAreas(page, id)).toEqual(BASE)

  // The base belongs to the story, so the wall across from the first one lists it too.
  await selectWall(page, 3)
  await expectTheBrickBase(page)
  await choose(page, 'Applies to', 'This story')
  await expect(cladding(page, STORY_CLADDING)).toBeChecked()

  await reloadByScript(page)
  await selectors.selectTool(page).click()
  await selectWall(page, 1)
  await expectTheBrickBase(page)
  await choose(page, 'Applies to', 'This story')
  await expect(cladding(page, STORY_CLADDING)).toBeChecked()
  expect(await storedFinishes(page, id)).toEqual(STORY_AND_BASE)
  expect(await storedAreas(page, id)).toEqual(BASE)
})
