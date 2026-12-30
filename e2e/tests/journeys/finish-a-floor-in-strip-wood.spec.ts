import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectors,
} from './support'

// The owner draws a room, opens the finish of its floor, and sees a small picture of each floor
// pattern. A click on the picture of the strip wood chooses it, and it is still chosen after a
// reload.

const FLOOR_PATTERNS = ['Wood plank', 'Wood strip', 'Tile grid', 'Parquet']
const STRIP_WOOD = 'Wood strip'

const floorPatterns = (page: Page) => page.getByRole('group', { name: 'Floor pattern' })
const patternChoice = (page: Page, name: string) =>
  floorPatterns(page).getByRole('radio', { name, exact: true })
// The picture is decoration without a role, so it is found through the label that holds it.
const patternPicture = (page: Page, name: string) =>
  floorPatterns(page).locator('label').filter({ hasText: name }).locator('canvas')

// A pattern has the color of its field and the color of its lines. A canvas that nothing was
// painted on has one color only.
async function colorCount(picture: Locator): Promise<number> {
  return picture.evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const image = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
    return new Set(new Uint32Array(image?.data.buffer ?? new ArrayBuffer(0))).size
  })
}

async function openTheFloorPatterns(page: Page): Promise<void> {
  await selectors.selectTool(page).click()
  const room = selectors.roomProxies(page).first()
  await room.focus()
  await page.keyboard.press('Enter')
  await expect(room).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Floor', exact: true }).click()
  await expect(floorPatterns(page)).toBeVisible()
}

test('chooses the strip wood floor by its picture and keeps it after a reload', async ({
  page,
}) => {
  await gotoEditor(page)
  await drawClosedRoom(page)
  await openTheFloorPatterns(page)
  // "Plain color" stands before the patterns.
  await expect(floorPatterns(page).getByRole('radio')).toHaveCount(FLOOR_PATTERNS.length + 1)
  for (const name of FLOOR_PATTERNS) {
    await expect.poll(() => colorCount(patternPicture(page, name)), { message: name }).toBe(2)
  }
  await expect(patternChoice(page, STRIP_WOOD)).not.toBeChecked()

  await editAndWaitForTheSave(page, () => patternPicture(page, STRIP_WOOD).click())
  await expect(patternChoice(page, STRIP_WOOD)).toBeChecked()

  await reloadByScript(page)
  await openTheFloorPatterns(page)
  await expect(patternChoice(page, STRIP_WOOD)).toBeChecked()
})
