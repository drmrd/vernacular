import { test, expect, type Page } from '@playwright/test'
import { boxOf, canvasPoint, drawWall, expectWallCount, gotoEditor, selectors } from './support'

// Mod+C copies the text that is marked on the page, and the selected wall when none is. How a
// browser marks text, keeps it marked, and copies it is its own work, which jsdom does not do.

const WALL_Y = 200
const ON_THE_WALL = { x: 320, y: WALL_Y }
const EMPTY_PLAN = { x: 320, y: 420 }
const DRAG_STEPS = 10

type CopyRecord = { copiedTexts: string[] }

// Records what the browser copies. It sends the copy event only when the page leaves the key press
// to it, so a wall that the editor copies adds nothing here.
async function recordBrowserCopies(page: Page): Promise<void> {
  await page.evaluate(() => {
    const copiedTexts: string[] = []
    ;(window as unknown as CopyRecord).copiedTexts = copiedTexts
    document.addEventListener('copy', () => {
      copiedTexts.push(window.getSelection()?.toString().trim() ?? '')
    })
  })
}

const browserCopies = (page: Page) =>
  page.evaluate(() => (window as unknown as CopyRecord).copiedTexts)

const markedText = (page: Page) =>
  page.evaluate(() => window.getSelection()?.toString().trim() ?? '')

const inspector = (page: Page) => page.getByLabel('Inspector')
const wallHeading = (page: Page) => inspector(page).getByRole('heading', { name: /^Wall 1/ })

async function selectOneWall(page: Page): Promise<void> {
  await gotoEditor(page)
  await drawWall(page, { x: 120, y: WALL_Y }, { x: 520, y: WALL_Y })
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: ON_THE_WALL })
  await expect(selectors.wallProxy(page)).toHaveAttribute('aria-selected', 'true')
  await recordBrowserCopies(page)
}

// Copies with the keyboard and pastes, which adds a second wall only when the wall was copied.
async function expectCopyTakesTheWall(page: Page): Promise<void> {
  const before = await browserCopies(page)
  await page.keyboard.press('ControlOrMeta+c')
  await page.keyboard.press('ControlOrMeta+v')
  await expectWallCount(page, 2)
  expect(await browserCopies(page)).toEqual(before)
}

test('copies text marked with the mouse, and the wall after a press on the plan', async ({
  page,
}) => {
  await selectOneWall(page)
  await wallHeading(page).dblclick({ position: { x: 5, y: 5 } })
  expect(await markedText(page)).toBe('Wall')

  await page.keyboard.press('ControlOrMeta+c')
  await expect.poll(() => browserCopies(page)).toEqual(['Wall'])

  await selectors.planCanvas(page).click({ position: ON_THE_WALL })
  expect(await markedText(page)).toBe('')
  await expect(selectors.wallProxy(page)).toHaveAttribute('aria-selected', 'true')
  await expectCopyTakesTheWall(page)
})

type At = { x: number; y: number }

// Drags with the mouse and gives the text that is marked before the button is released and after.
async function markedByDrag(page: Page, from: At, to: At): Promise<string[]> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: DRAG_STEPS })
  const onTheWay = await markedText(page)
  await page.mouse.up()
  return [onTheWay, await markedText(page)]
}

test('marks no text on a drag from the plan over the inspector', async ({ page }) => {
  await selectOneWall(page)
  const heading = await boxOf(wallHeading(page))
  const middle = heading.y + heading.height / 2
  const end = { x: heading.x + heading.width, y: middle }

  // A drag that starts on the heading does mark its text, so the end of the drag is a good one.
  const [onTheWay, afterRelease] = await markedByDrag(page, { x: heading.x + 1, y: middle }, end)
  expect(onTheWay).toMatch(/^Wall 1/)
  expect(afterRelease).toBe(onTheWay)
  await selectors.planCanvas(page).click({ position: ON_THE_WALL })
  await expect(wallHeading(page)).toBeVisible()

  const fromThePlan = await markedByDrag(page, await canvasPoint(page, EMPTY_PLAN), end)
  expect(fromThePlan).toEqual(['', ''])
})

test('copies the wall after Tab has left a field with marked text', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Tab does not reach a button in WebKit on macOS')
  await selectOneWall(page)
  const thickness = inspector(page).getByRole('textbox', { name: /thickness/i })
  await thickness.dblclick()
  expect(await markedText(page)).not.toBe('')

  await page.keyboard.press('Tab')
  await expect(inspector(page).locator('button:focus')).toHaveCount(1)
  await expectCopyTakesTheWall(page)
})
