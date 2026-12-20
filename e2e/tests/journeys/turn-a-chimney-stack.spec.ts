import { test, expect, type Page } from '@playwright/test'
import { armTool, boxOf, gotoEditor, selectors } from './support'

// The owner turns a new chimney stack with R before placing it, places it, and then turns the
// placed stack back with Shift+R. An empty project has no wall to square the stack to, so each
// press is a quarter turn. One Escape leaves the Chimney tool and clears the selection (ADR-0155),
// so the owner clicks the stack on the plan to select it again. The two turns after that are one
// undo step.

const GROUND_FLOOR = 'Ground'
const HALF = 0.5
const TURNED_ONCE_ANGLE = '90'
const TURNED_ONCE_SENTENCE = 'Angle 90 degrees'
const TURNED_BACK_TWICE_ANGLE = '270'

const placementAngle = (page: Page) => page.getByLabel('Placement angle (deg)', { exact: true })
const stackAngle = (page: Page) => page.getByLabel('Angle (deg)', { exact: true })
const firstChimney = (page: Page) => page.getByRole('option', { name: 'Chimney 1' })

// The accessibility proxy of the stack stands where the stack is drawn, so its middle is a point
// on the stack. The box is read now, so that it cannot be stale.
async function clickTheStackOnThePlan(page: Page): Promise<void> {
  const box = await boxOf(firstChimney(page))
  await page.mouse.click(box.x + box.width * HALF, box.y + box.height * HALF)
}

// A clicked button keeps focus, and Enter on a focused button presses the button.
async function blurFocusedElement(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

test('turns a new chimney stack with R, places it, and turns it back with Shift+R in one undo step', async ({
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

  await page.keyboard.press('r')
  await expect(selectors.liveRegion(page)).toHaveText(TURNED_ONCE_SENTENCE)
  await expect(placementAngle(page)).toHaveValue(TURNED_ONCE_ANGLE)

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Chimney placed')
  await expect(firstChimney(page)).toHaveAttribute('aria-selected', 'true')
  await expect(stackAngle(page)).toHaveValue(TURNED_ONCE_ANGLE)

  await page.keyboard.press('Escape')
  await expect(selectors.selectTool(page)).toBeChecked()
  await expect(firstChimney(page)).toHaveAttribute('aria-selected', 'false')

  await clickTheStackOnThePlan(page)
  await expect(firstChimney(page)).toHaveAttribute('aria-selected', 'true')

  await page.keyboard.press('Shift+R')
  await page.keyboard.press('Shift+R')
  await expect(stackAngle(page)).toHaveValue(TURNED_BACK_TWICE_ANGLE)

  await selectors.undoButton(page).click()
  await blurFocusedElement(page)
  await expect(stackAngle(page)).toHaveValue(TURNED_ONCE_ANGLE)
})
