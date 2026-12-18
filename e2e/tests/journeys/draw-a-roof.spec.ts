import { test, expect, type Page } from '@playwright/test'
import { armTool, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'

// The owner roofs a drawn room in one step and takes it back, then draws a roof the way the
// other tools draw: two presses at opposite outer corners of the room, and the same two presses
// from the keyboard. The roofs show through their accessibility proxies, and the live region
// says what happened.

// A press lands this far outside the wall's center line, which puts it on the outer face.
const OUTER_FACE_PX = 4
// Whole candidate steps; the candidate starts at the plan origin and the plan is empty there.
const ARROW_STEPS_PER_SIDE = 20

const firstRoof = (page: Page) => page.getByRole('option', { name: 'Roof 1' })

async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}

// The clicked Undo button keeps focus, and Enter on a focused button presses the button.
async function undoAndLeaveFocusOffTheButton(page: Page): Promise<void> {
  await selectors.undoButton(page).click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

test('covers a story with a roof in one undo step, then draws a roof with the pointer and from the keyboard', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await armTool(page, 'Roof')
  await expect(firstRoof(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Cover this story' }).click()
  await expect(firstRoof(page)).toBeVisible()
  await expect(selectors.liveRegion(page)).toHaveText('Story covered with 1 roof')
  await undoAndLeaveFocusOffTheButton(page)
  await expect(firstRoof(page)).toHaveCount(0)

  const canvas = selectors.planCanvas(page)
  const { left, right, top, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left - OUTER_FACE_PX, y: top - OUTER_FACE_PX } })
  await canvas.click({ position: { x: right + OUTER_FACE_PX, y: bottom + OUTER_FACE_PX } })
  await expect(selectors.liveRegion(page)).toHaveText('Roof placed')
  await expect(firstRoof(page)).toHaveAttribute('aria-selected', 'true')
  await undoAndLeaveFocusOffTheButton(page)
  await expect(firstRoof(page)).toHaveCount(0)

  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Roof placed')
  await expect(firstRoof(page)).toBeVisible()
})
