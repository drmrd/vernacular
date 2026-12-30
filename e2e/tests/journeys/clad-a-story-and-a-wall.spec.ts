import { test, expect, type Page } from '@playwright/test'
import { storedFinishes } from './stored-finishes'
import {
  drawClosedRoom,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
} from './support'

// The owner clads a whole story from the inspector of one wall, gives a second wall a cladding of
// its own, and finds the other walls still in the cladding of the story. The first wall counts the
// wall that differs and resets it, one undo gives that wall its own cladding again, and both
// claddings are there after a reload.

const STORY_LINE = 'This side shows the cladding of its story.'
const ONE_WALL_DIFFERS = '1 wall has its own cladding.'
const RESET_THE_WALLS = "Reset the walls to the story's cladding"

const STORY_ALONE = ['story-exterior board-and-batten']
const STORY_AND_ONE_WALL = ['story-exterior board-and-batten', 'wall-face stucco']

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const choice = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true })
const cladding = (page: Page, name: string) =>
  inspector(page).getByRole('group', { name: 'Cladding' }).getByRole('radio', { name, exact: true })

async function expectPressed(page: Page, group: string, name: string): Promise<void> {
  await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', 'true')
}

async function selectWall(page: Page, number: number): Promise<void> {
  const proxy = page.getByRole('option', { name: new RegExp(`^Wall ${number},`) })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

// A wall without a cladding of its own says so, and shows that of the story.
async function expectTheCladdingOfTheStory(page: Page): Promise<void> {
  await expectPressed(page, 'Applies to', 'This wall')
  await expect(inspector(page).getByText(STORY_LINE)).toBeVisible()
  await expect(cladding(page, 'Board and batten')).toBeChecked()
}

test('clads a story, gives one wall its own cladding, and keeps both after a reload', async ({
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
  await expectPressed(page, 'Wall face', 'Outside')
  await expectPressed(page, 'Applies to', 'This story')
  await cladding(page, 'Clapboard siding').click()
  await expect(cladding(page, 'Clapboard siding')).toBeChecked()
  await cladding(page, 'Board and batten').focus()
  await page.keyboard.press('Space')
  await expect(cladding(page, 'Board and batten')).toBeChecked()
  await expectPressed(page, 'Applies to', 'This story')
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_ALONE)

  await selectWall(page, 2)
  await expectTheCladdingOfTheStory(page)
  await cladding(page, 'Stucco').click()
  await expect(cladding(page, 'Stucco')).toBeChecked()
  await expect(inspector(page).getByText(STORY_LINE)).toHaveCount(0)
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_AND_ONE_WALL)

  for (const other of [3, 4, 1]) {
    await selectWall(page, other)
    await expectTheCladdingOfTheStory(page)
  }

  await choice(page, 'Applies to', 'This story').click()
  await expect(inspector(page).getByText(ONE_WALL_DIFFERS)).toBeVisible()
  await inspector(page).getByRole('button', { name: RESET_THE_WALLS }).click()
  await expect(inspector(page).getByText(ONE_WALL_DIFFERS)).toHaveCount(0)
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_ALONE)

  await selectWall(page, 2)
  await expectTheCladdingOfTheStory(page)
  await selectors.undoButton(page).click()
  await expect(cladding(page, 'Stucco')).toBeChecked()
  await expect.poll(() => storedFinishes(page, id)).toEqual(STORY_AND_ONE_WALL)

  await reloadByScript(page)
  await selectors.selectTool(page).click()
  await selectWall(page, 2)
  await expectPressed(page, 'Applies to', 'This wall')
  await expect(cladding(page, 'Stucco')).toBeChecked()
  await selectWall(page, 1)
  await expectTheCladdingOfTheStory(page)
  await choice(page, 'Applies to', 'This story').click()
  await expect(cladding(page, 'Board and batten')).toBeChecked()
  await expect(inspector(page).getByText(ONE_WALL_DIFFERS)).toBeVisible()
})
