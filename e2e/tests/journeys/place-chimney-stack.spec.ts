import { test, expect, type Page } from '@playwright/test'
import { armTool, gotoEditor, selectors } from './support'

// The owner places a chimney stack with one press and takes it back in one undo step, then
// places one from the keyboard. The stack shows through its accessibility proxy, on the floor it
// stands on and on the floor it rises through, and the live region says what happened.

const GROUND_FLOOR = 'Ground'
const UPPER_FLOOR = '2nd Floor'
// Whole candidate steps; the candidate starts at the plan origin, where no stack stands.
const ARROW_STEPS = 3

const firstChimney = (page: Page) => page.getByRole('option', { name: 'Chimney 1' })

async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}

// A clicked button keeps focus, and Enter on a focused button presses the button.
async function blurFocusedElement(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

test('places a chimney stack with a press in one undo step, then places one from the keyboard', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await selectors.addFloorButton(page).click()
  await selectors.floorButton(page, GROUND_FLOOR).click()
  await armTool(page, 'Chimney')
  await expect(firstChimney(page)).toHaveCount(0)

  await selectors.planCanvas(page).click()
  await expect(selectors.liveRegion(page)).toHaveText('Chimney placed')
  await expect(firstChimney(page)).toHaveAttribute('aria-selected', 'true')

  await selectors.floorButton(page, UPPER_FLOOR).click()
  await expect(firstChimney(page)).toBeVisible()
  await selectors.floorButton(page, GROUND_FLOOR).click()

  await selectors.undoButton(page).click()
  await blurFocusedElement(page)
  await expect(firstChimney(page)).toHaveCount(0)

  await pressTimes(page, 'ArrowRight', ARROW_STEPS)
  await pressTimes(page, 'ArrowDown', ARROW_STEPS)
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Chimney placed')
  await expect(firstChimney(page)).toBeVisible()
})
