import { test, expect, type Page } from '@playwright/test'
import { editAndWaitForTheSave, openPlantedProject, reloadByScript, selectors } from './support'

// The owner gives a chimney stack a finish in the inspector, takes it back with undo, and finds the
// finish still chosen after a reload. Deleting the stack removes it, and one undo brings back the
// stack with its finish. The chosen color shows as the one pressed swatch of the Finish section.

const FINISH_COLOR = 'Oxblood'

const swatch = (page: Page) => page.getByRole('button', { name: FINISH_COLOR, exact: true })
const stack = (page: Page) => page.getByRole('option', { name: 'Chimney 1' })

async function selectTheStack(page: Page): Promise<void> {
  await stack(page).focus()
  await page.keyboard.press('Enter')
  await expect(stack(page)).toHaveAttribute('aria-selected', 'true')
}

// A clicked button keeps focus, and Enter on a focused button presses the button.
async function blurFocusedElement(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

test('chooses the finish of a chimney stack, keeps it across a reload, and restores it with the stack', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await openPlantedProject(page)
  await selectTheStack(page)
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'false')

  await swatch(page).click()
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'true')

  await selectors.undoButton(page).click()
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'false')

  await editAndWaitForTheSave(page, () => swatch(page).click())
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'true')

  await reloadByScript(page)
  await selectTheStack(page)
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'true')

  await blurFocusedElement(page)
  await page.keyboard.press('Delete')
  await expect(stack(page)).toHaveCount(0)

  await selectors.undoButton(page).click()
  await blurFocusedElement(page)
  await selectTheStack(page)
  await expect(swatch(page)).toHaveAttribute('aria-pressed', 'true')
})
